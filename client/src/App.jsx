import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import StoryInput from './components/StoryInput';
import AudioSettings from './components/AudioSettings';
import SegmentTable from './components/SegmentTable';
import AudioPlayer from './components/AudioPlayer';
import HistoryDrawer from './components/HistoryDrawer';
import ApiKeyModal from './components/ApiKeyModal';
import StoryVideoScroller from './components/StoryVideoScroller';
import { AlertTriangle, CheckCircle2, Key, Sparkles, Volume2, Film } from 'lucide-react';

const LOCAL_STORAGE_KEYS = 'sinhala_story_voice_keys_v3';

// Working default voices for all ElevenLabs tiers (including Free API)
const DEFAULT_FEMALE = 'Xb7hH8MSUJpSbSDYk0k2'; // Alice
const DEFAULT_MALE = 'JBFqnCBsd6RMkjVDRZzb';   // George

export default function App() {
  const [activeMode, setActiveMode] = useState('scroller'); // 'scroller' | 'voice'
  const [health, setHealth] = useState(null);
  const [serverSettings, setServerSettings] = useState(null);
  const [samples, setSamples] = useState([]);
  const [voices, setVoices] = useState([]);
  const [history, setHistory] = useState([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  // User client-stored keys (persisted in browser localStorage)
  const [userKeys, setUserKeys] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEYS);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Story inputs
  const [text, setText] = useState('');
  const [storyType, setStoryType] = useState('Romantic');
  const [storyTitle, setStoryTitle] = useState('සඳ එළිය යට හමුවීම (Romantic Story)');

  // Voice & Audio controls (ElevenLabs)
  const [narratorGender, setNarratorGender] = useState('female');
  const [singleVoice, setSingleVoice] = useState(false);
  const [femaleVoiceId, setFemaleVoiceId] = useState(DEFAULT_FEMALE);
  const [maleVoiceId, setMaleVoiceId] = useState(DEFAULT_MALE);
  const [modelId, setModelId] = useState('eleven_multilingual_v2');
  const [speed, setSpeed] = useState(1.0);
  const [intensityMode, setIntensityMode] = useState('normal');

  // Segments and Generation state
  const [segments, setSegments] = useState([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [generatingFull, setGeneratingFull] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  // Audio output state
  const [masterAudioUrl, setMasterAudioUrl] = useState('');
  const [masterFileName, setMasterFileName] = useState('');
  const [playingSegmentId, setPlayingSegmentId] = useState(null);
  const [previewingThree, setPreviewingThree] = useState(false);

  const previewAudioRef = React.useRef(new Audio());

  useEffect(() => {
    fetchHealth();
    fetchServerSettings();
    fetchSamples();
    fetchVoices();
    fetchHistory();

    const audio = previewAudioRef.current;
    const handleEnded = () => setPlayingSegmentId(null);
    audio.addEventListener('ended', handleEnded);
    return () => audio.removeEventListener('ended', handleEnded);
  }, []);

  const fetchHealth = async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealth(data);
    } catch (err) {
      console.error('Failed to fetch health:', err);
    }
  };

  const fetchServerSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      setServerSettings(data);
    } catch (err) {
      console.error('Failed to fetch server settings:', err);
    }
  };

  const fetchVoices = async () => {
    try {
      const headers = getKeyHeaders();
      const res = await fetch('/api/voices', { headers });
      const data = await res.json();
      if (data.voices && Array.isArray(data.voices)) {
        setVoices(data.voices);
      }
    } catch (err) {
      console.error('Failed to fetch voices:', err);
    }
  };

  const fetchSamples = async () => {
    try {
      const res = await fetch('/api/samples');
      const data = await res.json();
      if (data.samples && data.samples.length > 0) {
        setSamples(data.samples);
        const defaultSample = data.samples[0];
        setText(defaultSample.text);
        setStoryType(defaultSample.genre);
        setStoryTitle(defaultSample.title);
      }
    } catch (err) {
      console.error('Failed to fetch samples:', err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      setHistory(data.history || []);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  const handleDeleteHistoryItem = async (id) => {
    try {
      const res = await fetch(`/api/history/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setHistory(prev => prev.filter(item => item.id !== id));
        // If the deleted track was playing in master player, reset it
        if (masterAudioUrl && masterAudioUrl.includes(id)) {
          setMasterAudioUrl('');
          setMasterFileName('');
        }
        setSuccessNotice('Track deleted from library');
        setTimeout(() => setSuccessNotice(''), 3000);
      }
    } catch (err) {
      setErrorMsg(`Failed to delete track: ${err.message}`);
    }
  };

  const handleClearAllHistory = async () => {
    try {
      const res = await fetch('/api/history', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setHistory([]);
        setMasterAudioUrl('');
        setMasterFileName('');
        setSuccessNotice('All history tracks deleted');
        setTimeout(() => setSuccessNotice(''), 3000);
      }
    } catch (err) {
      setErrorMsg(`Failed to clear history: ${err.message}`);
    }
  };

  const handleSaveKeys = (newKeys) => {
    setUserKeys(newKeys);
    localStorage.setItem(LOCAL_STORAGE_KEYS, JSON.stringify(newKeys));
    fetchHealth();
    fetchServerSettings();
    fetchVoices();
    setSuccessNotice('API Keys connected successfully!');
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  const getKeyHeaders = () => {
    const headers = { 'Content-Type': 'application/json' };
    if (userKeys.geminiKey) headers['x-gemini-key'] = userKeys.geminiKey;
    if (userKeys.elevenKey) headers['x-elevenlabs-key'] = userKeys.elevenKey;
    return headers;
  };

  const handleLoadSample = (sample) => {
    setText(sample.text);
    setStoryType(sample.genre);
    setStoryTitle(sample.title);
    setSegments([]);
    setMasterAudioUrl('');
    setErrorMsg('');
    setSuccessNotice(`Loaded sample: ${sample.title}`);
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  // Analyze Story with Gemini AI
  const handleAnalyze = async () => {
    if (!text.trim()) return;
    setAnalyzing(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: getKeyHeaders(),
        body: JSON.stringify({ text, storyType })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');

      setSegments(data.segments);
      setSuccessNotice(`Analyzed ${data.segments.length} segments with emotion & speaker tags!`);
      setTimeout(() => setSuccessNotice(''), 4000);
    } catch (err) {
      setErrorMsg(`Analysis Error: ${err.message}`);
    } finally {
      setAnalyzing(false);
    }
  };

  // Preview a single segment
  const handlePreviewSegment = async (segment) => {
    if (playingSegmentId === segment.id) {
      previewAudioRef.current.pause();
      setPlayingSegmentId(null);
      return;
    }

    try {
      setPlayingSegmentId(segment.id);
      const res = await fetch('/api/synthesize-segment', {
        method: 'POST',
        headers: getKeyHeaders(),
        body: JSON.stringify({
          segment,
          options: {
            narratorGender,
            singleVoice,
            femaleVoiceId,
            maleVoiceId,
            modelId,
            speed,
            intensityMode,
            elevenKey: userKeys.elevenKey
          }
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Segment synthesis failed');

      previewAudioRef.current.src = data.audioUrl;
      previewAudioRef.current.playbackRate = speed;
      await previewAudioRef.current.play();
    } catch (err) {
      setErrorMsg(`Segment preview failed: ${err.message}`);
      setPlayingSegmentId(null);
    }
  };

  // Preview First 3 Segments
  const handlePreviewFirstThree = async () => {
    if (segments.length === 0) return;
    setPreviewingThree(true);
    setErrorMsg('');
    try {
      const firstThree = segments.slice(0, 3);
      const res = await fetch('/api/generate-story', {
        method: 'POST',
        headers: getKeyHeaders(),
        body: JSON.stringify({
          segments: firstThree,
          title: `${storyTitle} (Preview)`,
          options: {
            narratorGender,
            singleVoice,
            femaleVoiceId,
            maleVoiceId,
            modelId,
            speed,
            intensityMode,
            elevenKey: userKeys.elevenKey
          }
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Preview generation failed');

      setMasterAudioUrl(data.audioUrl);
      setMasterFileName(data.fileName);
      fetchHistory();
      setSuccessNotice('Generated realistic preview of first 3 segments with ElevenLabs!');
      setTimeout(() => setSuccessNotice(''), 4000);
    } catch (err) {
      setErrorMsg(`Preview failed: ${err.message}`);
    } finally {
      setPreviewingThree(false);
    }
  };

  // Generate Full Story MP3 with ElevenLabs
  const handleGenerateFullStory = async () => {
    if (segments.length === 0) return;
    setGeneratingFull(true);
    setProgress(15);
    setErrorMsg('');

    const interval = setInterval(() => {
      setProgress(prev => (prev < 90 ? prev + 10 : prev));
    }, 800);

    try {
      const res = await fetch('/api/generate-story', {
        method: 'POST',
        headers: getKeyHeaders(),
        body: JSON.stringify({
          segments,
          title: storyTitle || 'Sinhala Story',
          options: {
            narratorGender,
            singleVoice,
            femaleVoiceId,
            maleVoiceId,
            modelId,
            speed,
            intensityMode,
            elevenKey: userKeys.elevenKey
          }
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Story generation failed');

      setProgress(100);
      setMasterAudioUrl(data.audioUrl);
      setMasterFileName(data.fileName);
      fetchHistory();

      setSuccessNotice(`Full story generated successfully! (${data.segmentCount} segments merged into realistic MP3)`);
      setTimeout(() => setSuccessNotice(''), 5000);
    } catch (err) {
      setErrorMsg(`Generation failed: ${err.message}`);
    } finally {
      clearInterval(interval);
      setGeneratingFull(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handlePlayHistoryItem = (item) => {
    setMasterAudioUrl(item.audioUrl);
    setMasterFileName(item.fileName);
    setStoryTitle(item.title);
  };

  const isElevenConfigured = Boolean(health?.providers?.elevenlabs || userKeys?.elevenKey);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-rose-500 selection:text-white">
      {/* Top Navigation */}
      <Navbar
        health={health}
        userKeys={userKeys}
        onOpenHistory={() => setIsHistoryOpen(true)}
        historyCount={history.length}
        onOpenApiKeys={() => setIsApiKeyModalOpen(true)}
        activeMode={activeMode}
        onModeChange={setActiveMode}
      />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 flex-1 w-full">
        
        {/* Story Video Scroller Mode */}
        {activeMode === 'scroller' && (
          <StoryVideoScroller
            initialStoryText={text}
            initialStoryTitle={storyTitle}
            initialAudioUrl={masterAudioUrl || '/output/test_sinhala_eleven.mp3'}
            samples={samples}
          />
        )}

        {/* Story Voice Studio (TTS Mode) */}
        {activeMode === 'voice' && (
          <>
            {/* Banner if ElevenLabs key is not set */}
            {!isElevenConfigured && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-950/50 via-slate-900 to-rose-950/50 border border-amber-500/40 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center justify-center shrink-0">
                    <Key className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-100 flex items-center space-x-2">
                      <span>Connect ElevenLabs & Gemini Keys for Realistic Sinhala Speech</span>
                    </h4>
                    <p className="text-xs text-slate-400 font-sinhala mt-0.5">
                      ස්වාභාවික, හැඟීම්බර හඬවල් (Alice, George, Jessica ආදී) සක්‍රීය කිරීමට ඔබගේ Keys සම්බන්ධ කරන්න.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsApiKeyModalOpen(true)}
                  className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-500 hover:to-rose-500 text-white text-xs font-semibold shadow-lg shadow-rose-950/50 transition shrink-0 cursor-pointer"
                >
                  <Key className="w-4 h-4" />
                  <span>Connect Keys Now</span>
                </button>
              </div>
            )}

            {/* Error / Alert Notice */}
            {errorMsg && (
              <div className="p-4 rounded-xl bg-red-950/80 border border-red-800 text-red-200 text-sm flex items-start space-x-3 shadow-lg">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold">Notice / Error:</p>
                  <p className="text-xs text-red-300 mt-0.5">{errorMsg}</p>
                </div>
                <button onClick={() => setErrorMsg('')} className="text-red-400 hover:text-red-200 text-xs">
                  Dismiss
                </button>
              </div>
            )}

            {/* Success Notice */}
            {successNotice && (
              <div className="p-3.5 rounded-xl bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-xs flex items-center space-x-2 shadow-lg animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{successNotice}</span>
              </div>
            )}

            {/* Master Output Audio Player (Visible when generated or playing history) */}
            {masterAudioUrl && (
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-950/70 border border-indigo-700/50">
                  <span className="text-xs text-indigo-200 font-semibold">Story Audio Ready!</span>
                  <button
                    onClick={() => setActiveMode('scroller')}
                    className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-rose-600 text-white text-xs font-bold shadow hover:brightness-110 transition"
                  >
                    <Film className="w-4 h-4" />
                    <span>Create Full Story Video Now</span>
                  </button>
                </div>
                <AudioPlayer
                  audioUrl={masterAudioUrl}
                  fileName={masterFileName}
                  title={storyTitle}
                />
              </div>
            )}

            {/* Story Input Section */}
            <StoryInput
              text={text}
              setText={setText}
              storyType={storyType}
              setStoryType={setStoryType}
              onAnalyze={handleAnalyze}
              analyzing={analyzing}
              samples={samples}
              onLoadSample={handleLoadSample}
            />

            {/* ElevenLabs Realistic Voice & Emotion Controls */}
            <AudioSettings
              narratorGender={narratorGender}
              setNarratorGender={setNarratorGender}
              singleVoice={singleVoice}
              setSingleVoice={setSingleVoice}
              femaleVoiceId={femaleVoiceId}
              setFemaleVoiceId={setFemaleVoiceId}
              maleVoiceId={maleVoiceId}
              setMaleVoiceId={setMaleVoiceId}
              voices={voices}
              speed={speed}
              setSpeed={setSpeed}
              intensityMode={intensityMode}
              setIntensityMode={setIntensityMode}
              modelId={modelId}
              setModelId={setModelId}
            />

            {/* Segment Timeline & Emotion Table */}
            <SegmentTable
              segments={segments}
              setSegments={setSegments}
              onPreviewSegment={handlePreviewSegment}
              playingSegmentId={playingSegmentId}
              onPreviewFirstThree={handlePreviewFirstThree}
              previewingThree={previewingThree}
              onGenerateFullStory={handleGenerateFullStory}
              generatingFull={generatingFull}
              progress={progress}
            />
          </>
        )}
      </main>

      {/* API Key Modal (Setup & Cloud Connect) */}
      <ApiKeyModal
        isOpen={isApiKeyModalOpen}
        onClose={() => setIsApiKeyModalOpen(false)}
        onSaveKeys={handleSaveKeys}
        currentKeys={userKeys}
        serverSettings={serverSettings}
        onRefreshHealth={fetchHealth}
      />

      {/* History Drawer (with Delete just like Suno) */}
      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onPlayItem={handlePlayHistoryItem}
        onDeleteItem={handleDeleteHistoryItem}
        onClearAll={handleClearAllHistory}
      />

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-500">
        <p>Sinhala Story Voice Studio • සිංහල කතා හඬ මැදිරිය</p>
        <p className="mt-1 text-slate-600">
          Powered by Gemini AI Story Director & ElevenLabs Realistic Multilingual Voice Engine
        </p>
      </footer>
    </div>
  );
}
