import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { analyzeWithGemini, testGeminiKey } from './services/geminiAnalyzer.js';
import {
  synthesizeSegment,
  checkConfiguredProviders,
  testElevenLabsKey,
  getElevenVoices,
  DEFAULT_ELEVEN_VOICES,
  DEFAULT_FEMALE_VOICE_ID,
  DEFAULT_MALE_VOICE_ID
} from './services/ttsService.js';
import { mergeAudioSegments } from './services/audioMerger.js';
import { SAMPLE_STORIES } from './data/samples.js';
import multer from 'multer';
import { probeMedia, detectAudioSilences, transcodeToMp4 } from './services/videoService.js';

// Load environment variables from .env
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Ensure required directories exist
const OUTPUT_DIR = path.resolve('server/output');
const CACHE_DIR = path.resolve('server/cache');
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

// Static route for serving audio outputs
app.use('/output', express.static(OUTPUT_DIR));

// In-memory history of generated stories (also saved to disk)
const HISTORY_FILE = path.resolve('server/output/history.json');
function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error loading history:', e);
  }
  return [];
}
function saveHistoryItem(item) {
  try {
    const list = loadHistory();
    list.unshift(item);
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(list.slice(0, 50), null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving history item:', e);
  }
}
function deleteHistoryItem(id) {
  try {
    const list = loadHistory();
    const itemIndex = list.findIndex(item => item.id === id);
    if (itemIndex !== -1) {
      const item = list[itemIndex];
      if (item.fileName) {
        const filePath = path.join(OUTPUT_DIR, item.fileName);
        if (fs.existsSync(filePath)) {
          try { fs.unlinkSync(filePath); } catch (err) { console.warn('Could not delete file:', err); }
        }
      }
      list.splice(itemIndex, 1);
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(list, null, 2), 'utf8');
      return true;
    }
  } catch (e) {
    console.error('Error deleting history item:', e);
  }
  return false;
}
function clearAllHistory() {
  try {
    const list = loadHistory();
    for (const item of list) {
      if (item.fileName) {
        const filePath = path.join(OUTPUT_DIR, item.fileName);
        if (fs.existsSync(filePath)) {
          try { fs.unlinkSync(filePath); } catch (e) {}
        }
      }
    }
    fs.writeFileSync(HISTORY_FILE, JSON.stringify([], null, 2), 'utf8');
    return true;
  } catch (e) {
    console.error('Error clearing history:', e);
  }
  return false;
}

// Helper to extract client-supplied API key overrides (for hosted web app mode)
function extractClientKeys(req) {
  const headers = req.headers || {};
  const bodyKeys = req.body?.keys || req.body?.options?.keys || {};

  return {
    geminiKey: headers['x-gemini-key'] || bodyKeys.geminiKey || null,
    elevenKey: headers['x-elevenlabs-key'] || bodyKeys.elevenKey || null
  };
}

/**
 * 1. Health & Config status
 */
app.get('/api/health', (req, res) => {
  const clientKeys = extractClientKeys(req);
  const providers = checkConfiguredProviders(clientKeys);
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    providers,
    engine: 'ElevenLabs + Gemini AI'
  });
});

/**
 * 2. Get ElevenLabs Voices List
 */
app.get('/api/voices', async (req, res) => {
  const clientKeys = extractClientKeys(req);
  try {
    const voices = await getElevenVoices(clientKeys.elevenKey);
    res.json({ voices });
  } catch (err) {
    res.json({ voices: DEFAULT_ELEVEN_VOICES });
  }
});

/**
 * 3. Key Validation Endpoint
 */
app.post('/api/test-key', async (req, res) => {
  const { service, key } = req.body;
  try {
    if (service === 'gemini') {
      const result = await testGeminiKey(key);
      return res.json(result);
    }
    if (service === 'elevenlabs') {
      const result = await testElevenLabsKey(key);
      return res.json(result);
    }
    return res.status(400).json({ valid: false, error: 'Unknown service' });
  } catch (err) {
    return res.status(500).json({ valid: false, error: err.message });
  }
});

/**
 * 4. Settings: Get & Save API keys (for persistent local / host configuration)
 */
app.get('/api/settings', (req, res) => {
  const mask = (str) => (!str || str.includes('your_') ? '' : str.slice(0, 4) + '••••••••' + str.slice(-4));
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes('your_')),
    geminiMasked: mask(process.env.GEMINI_API_KEY),
    elevenConfigured: Boolean(process.env.ELEVENLABS_API_KEY && !process.env.ELEVENLABS_API_KEY.includes('your_')),
    elevenMasked: mask(process.env.ELEVENLABS_API_KEY)
  });
});

app.post('/api/settings', (req, res) => {
  try {
    const { geminiKey, elevenKey } = req.body;
    const envPath = path.resolve('.env');
    let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';

    if (geminiKey && !geminiKey.includes('••')) {
      process.env.GEMINI_API_KEY = geminiKey;
      envContent = envContent.replace(/^GEMINI_API_KEY=.*$/m, `GEMINI_API_KEY=${geminiKey}`);
      if (!envContent.includes('GEMINI_API_KEY=')) envContent += `\nGEMINI_API_KEY=${geminiKey}`;
    }

    if (elevenKey && !elevenKey.includes('••')) {
      process.env.ELEVENLABS_API_KEY = elevenKey;
      envContent = envContent.replace(/^ELEVENLABS_API_KEY=.*$/m, `ELEVENLABS_API_KEY=${elevenKey}`);
      if (!envContent.includes('ELEVENLABS_API_KEY=')) envContent += `\nELEVENLABS_API_KEY=${elevenKey}`;
    }

    fs.writeFileSync(envPath, envContent.trim() + '\n', 'utf8');

    res.json({
      success: true,
      message: 'Settings saved successfully'
    });
  } catch (err) {
    console.error('Error saving settings:', err);
    res.status(500).json({ error: 'Failed to save settings: ' + err.message });
  }
});

/**
 * 5. Get sample Sinhala stories
 */
app.get('/api/samples', (req, res) => {
  res.json({ samples: SAMPLE_STORIES });
});

/**
 * 6. Analyze Sinhala Story (Gemini AI Story Director)
 */
app.post('/api/analyze', async (req, res) => {
  try {
    const { text, storyType } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Sinhala text is required' });
    }

    const clientKeys = extractClientKeys(req);
    const customKey = clientKeys.geminiKey || null;

    const segments = await analyzeWithGemini(text, storyType, customKey);
    res.json({
      success: true,
      segmentCount: segments.length,
      segments
    });
  } catch (err) {
    console.error('[API /analyze error]:', err);
    res.status(500).json({ error: err.message || 'Failed to analyze story' });
  }
});

/**
 * 7. Synthesize a single segment (Preview or regenerate)
 */
app.post('/api/synthesize-segment', async (req, res) => {
  try {
    const { segment, options = {} } = req.body;
    if (!segment || !segment.text) {
      return res.status(400).json({ error: 'Segment object with text is required' });
    }

    const clientKeys = extractClientKeys(req);
    const mergedOptions = {
      ...options,
      femaleVoiceId: options.femaleVoiceId || DEFAULT_FEMALE_VOICE_ID,
      maleVoiceId: options.maleVoiceId || DEFAULT_MALE_VOICE_ID,
      elevenKey: clientKeys.elevenKey || options.elevenKey
    };

    const result = await synthesizeSegment(segment, mergedOptions);
    
    const fileName = path.basename(result.filePath);
    const audioUrl = `/output/segment_${fileName}`;
    const destinationPath = path.join(OUTPUT_DIR, `segment_${fileName}`);
    
    if (!fs.existsSync(destinationPath)) {
      fs.copyFileSync(result.filePath, destinationPath);
    }

    res.json({
      success: true,
      audioUrl,
      fromCache: result.fromCache,
      activeProvider: result.activeProvider
    });
  } catch (err) {
    console.error('[API /synthesize-segment error]:', err);
    res.status(500).json({ error: err.message || 'Segment synthesis failed' });
  }
});

/**
 * 8. Full Story Audio Generation Pipeline (Multi-Speaker Dialogue Switching)
 */
app.post('/api/generate-story', async (req, res) => {
  try {
    const { segments, options = {}, title = 'Sinhala Story' } = req.body;

    if (!Array.isArray(segments) || segments.length === 0) {
      return res.status(400).json({ error: 'Array of segments is required.' });
    }

    const clientKeys = extractClientKeys(req);
    const femaleVoiceId = options.femaleVoiceId || DEFAULT_FEMALE_VOICE_ID;
    const maleVoiceId = options.maleVoiceId || DEFAULT_MALE_VOICE_ID;

    const mergedOptions = {
      ...options,
      femaleVoiceId,
      maleVoiceId,
      elevenKey: clientKeys.elevenKey || options.elevenKey
    };

    console.log(`[Generate Story] Processing ${segments.length} segments with ElevenLabs Multilingual (Female: ${femaleVoiceId}, Male: ${maleVoiceId})...`);

    const segmentFilePaths = [];
    let cacheHits = 0;
    let synthesizedCount = 0;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];

      const result = await synthesizeSegment(seg, mergedOptions);

      segmentFilePaths.push(result.filePath);
      if (result.fromCache) {
        cacheHits++;
      } else {
        synthesizedCount++;
      }
    }

    // Merge all audio segments into one seamless MP3
    const outputFileName = `sinhala_story_${Date.now()}.mp3`;
    const merged = await mergeAudioSegments(segmentFilePaths, outputFileName, mergedOptions);

    const historyRecord = {
      id: `story_${Date.now()}`,
      title: title || 'කතාව (Sinhala Story)',
      audioUrl: merged.url,
      fileName: merged.fileName,
      sizeBytes: merged.sizeBytes,
      segmentCount: segments.length,
      createdAt: new Date().toISOString(),
      options: {
        narratorGender: options.narratorGender || 'female',
        singleVoice: options.singleVoice || false,
        provider: 'elevenlabs',
        femaleVoiceId,
        maleVoiceId,
        speed: options.speed || 1.0
      }
    };

    saveHistoryItem(historyRecord);

    res.json({
      success: true,
      audioUrl: merged.url,
      fileName: merged.fileName,
      sizeBytes: merged.sizeBytes,
      segmentCount: segments.length,
      cacheHits,
      synthesizedCount,
      historyItem: historyRecord
    });
  } catch (err) {
    console.error('[API /generate-story error]:', err);
    res.status(500).json({ error: err.message || 'Story generation failed' });
  }
});

/**
 * 9. History endpoints (List, Delete Single, Delete All just like Suno)
 */
app.get('/api/history', (req, res) => {
  const history = loadHistory();
  res.json({ history });
});

app.delete('/api/history/:id', (req, res) => {
  const { id } = req.params;
  const deleted = deleteHistoryItem(id);
  if (deleted) {
    res.json({ success: true, id, message: 'Track deleted successfully' });
  } else {
    res.status(404).json({ error: 'History track not found' });
  }
});

app.delete('/api/history', (req, res) => {
  const cleared = clearAllHistory();
  res.json({ success: cleared, message: 'All history cleared' });
});

// Configure Multer for file uploads (Audio & Video)
const uploadStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, CACHE_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || (file.mimetype.includes('video') ? '.webm' : '.mp3');
    cb(null, `upload_${Date.now()}_${Math.random().toString(36).substring(7)}${ext}`);
  }
});
const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 500 * 1024 * 1024 } // 500MB limit
});

/**
 * 10. Upload Custom Audio File (MP3, WAV, M4A, etc.)
 */
app.post('/api/upload-audio', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file uploaded' });
    }

    const destFileName = `audio_${Date.now()}${path.extname(req.file.originalname) || '.mp3'}`;
    const destPath = path.join(OUTPUT_DIR, destFileName);
    fs.copyFileSync(req.file.path, destPath);

    const { duration, size } = await probeMedia(destPath);

    res.json({
      success: true,
      fileName: destFileName,
      url: `/output/${destFileName}`,
      duration,
      sizeBytes: size
    });
  } catch (err) {
    console.error('[API /upload-audio error]:', err);
    res.status(500).json({ error: err.message || 'Audio upload failed' });
  }
});

/**
 * 10b. Upload Custom Background Video File (MP4, WEBM, MOV, etc.)
 */
app.post('/api/upload-video', upload.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file uploaded' });
    }

    const destFileName = `bg_video_${Date.now()}${path.extname(req.file.originalname) || '.mp4'}`;
    const destPath = path.join(OUTPUT_DIR, destFileName);
    fs.copyFileSync(req.file.path, destPath);

    const { duration, size } = await probeMedia(destPath);

    res.json({
      success: true,
      fileName: destFileName,
      url: `/output/${destFileName}`,
      duration,
      sizeBytes: size
    });
  } catch (err) {
    console.error('[API /upload-video error]:', err);
    res.status(500).json({ error: err.message || 'Video upload failed' });
  }
});

/**
 * 11. Detect Audio Speech Timestamps & Natural Pauses
 */
app.post('/api/detect-audio-timestamps', async (req, res) => {
  try {
    const { audioUrl, paragraphs = [] } = req.body;
    if (!audioUrl) {
      return res.status(400).json({ error: 'audioUrl is required' });
    }

    // Resolve audio path on disk
    let audioPath = '';
    if (audioUrl.startsWith('/output/')) {
      audioPath = path.join(OUTPUT_DIR, audioUrl.replace('/output/', ''));
    } else {
      audioPath = path.resolve(audioUrl);
    }

    if (!fs.existsSync(audioPath)) {
      // Check test audio
      const testAudio = path.resolve('test_sinhala_eleven.mp3');
      if (fs.existsSync(testAudio)) audioPath = testAudio;
    }

    const { duration, silences } = await detectAudioSilences(audioPath);
    res.json({
      success: true,
      duration,
      silenceCount: silences.length,
      silences
    });
  } catch (err) {
    console.error('[API /detect-audio-timestamps error]:', err);
    res.status(500).json({ error: err.message || 'Speech detection failed' });
  }
});

/**
 * 12. Transcode / Remux Recorded Canvas Video to Pristine MP4
 */
app.post('/api/convert-to-mp4', upload.single('video'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No video file provided' });
    }

    const outFileName = `sinhala_scroll_story_${Date.now()}.mp4`;
    const result = await transcodeToMp4(req.file.path, outFileName);

    // Stream download or return json
    res.download(result.filePath, outFileName, (err) => {
      if (err) console.error('Error streaming converted MP4:', err);
      // Clean up uploaded temp file
      try { if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path); } catch (e) {}
    });
  } catch (err) {
    console.error('[API /convert-to-mp4 error]:', err);
    res.status(500).json({ error: err.message || 'Conversion to MP4 failed' });
  }
});

// Production: serve built client
const clientDist = path.resolve('client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`[Sinhala Story Voice Studio] ElevenLabs + Gemini Web App listening on http://localhost:${PORT}`);
});
