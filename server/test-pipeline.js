import { analyzeWithGemini } from './services/geminiAnalyzer.js';
import { buildAzureSSML, getEmotionProsody } from './services/ssmlBuilder.js';
import { synthesizeSegment, checkConfiguredProviders } from './services/ttsService.js';
import { mergeAudioSegments } from './services/audioMerger.js';
import { SAMPLE_STORIES } from './data/samples.js';
import fs from 'fs';
import path from 'path';

async function runTests() {
  console.log('--- TEST 1: Check Configured Providers ---');
  const providers = checkConfiguredProviders();
  console.log('Providers status:', providers);

  console.log('\n--- TEST 2: SSML Generation for Sinhala Emotions ---');
  const testSegment = {
    text: '“ඔයා එනකල් මං මුළු ජීවිත කාලයම වුණත් මෙතන බලාගෙන ඉන්න ලෑස්තියි, නිර්මලා.”',
    voice: 'si-LK-SameeraNeural',
    emotion: 'romantic',
    intensity: 4,
    pause_after_ms: 600
  };
  const ssml = buildAzureSSML(testSegment, { speed: 1.0, pitch: 0, intensityMode: 'dramatic' });
  console.log('Generated SSML:');
  console.log(ssml);

  console.log('\n--- TEST 3: Story Analysis with Sinhala Romantic Sample ---');
  const romanticStory = SAMPLE_STORIES[0];
  console.log('Story title:', romanticStory.title);
  const segments = await analyzeWithGemini(romanticStory.text, 'Romantic');
  console.log(`Analyzed ${segments.length} segments. First 3 segments preview:`);
  segments.slice(0, 3).forEach((s, idx) => {
    console.log(`[${idx + 1}] (${s.type} - ${s.speaker_gender}) [${s.emotion} / int:${s.intensity}]: ${s.text}`);
  });

  console.log('\n--- TEST 4: Segment Audio Synthesis ---');
  const synthResult = await synthesizeSegment(segments[0], { provider: 'fallback', speed: 1.0 });
  console.log('Synthesized segment 0:', synthResult);
  if (!fs.existsSync(synthResult.filePath)) {
    throw new Error('Synthesized segment file missing!');
  }

  console.log('\n--- TEST 5: Synthesize and Merge 3 Segments ---');
  const segmentPaths = [];
  for (let i = 0; i < Math.min(3, segments.length); i++) {
    const res = await synthesizeSegment(segments[i], { provider: 'fallback', speed: 1.0 });
    segmentPaths.push(res.filePath);
  }
  const merged = await mergeAudioSegments(segmentPaths, 'test_story.mp3');
  console.log('Merged output:', merged);
  if (!fs.existsSync(merged.filePath)) {
    throw new Error('Merged MP3 file missing!');
  }
  console.log(`Merged file size: ${merged.sizeBytes} bytes. Verified!`);

  console.log('\n>>> ALL PIPELINE TESTS PASSED SUCCESSFULLY! <<<');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
