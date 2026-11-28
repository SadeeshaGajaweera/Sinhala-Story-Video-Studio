/**
 * Speech Synchronization & Timestamp Utilities
 * Detects voice activity, speech pauses, and aligns Sinhala paragraphs to audio timestamps.
 */

export function formatTime(seconds) {
  if (isNaN(seconds) || seconds < 0) seconds = 0;
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}

export function parseTime(str) {
  if (!str) return 0;
  const parts = str.trim().split(':');
  if (parts.length === 2) {
    const mins = parseFloat(parts[0]) || 0;
    const secs = parseFloat(parts[1]) || 0;
    return Math.max(0, mins * 60 + secs);
  }
  return Math.max(0, parseFloat(str) || 0);
}

/**
 * Splits raw Sinhala story text into clean, ordered paragraphs.
 * Filters out empty lines while preserving exact narrative order.
 */
export function extractParagraphs(storyText) {
  if (!storyText || typeof storyText !== 'string') return [];
  return storyText
    .split(/\r?\n+/)
    .map(p => p.trim())
    .filter(p => p.length > 0);
}

/**
 * Detects speech activity in a Web Audio AudioBuffer and aligns paragraphs to spoken intervals.
 * If raw AudioBuffer is not available, uses duration-weighted syllable alignment with natural pauses.
 * 
 * @param {AudioBuffer|null} audioBuffer - Web Audio buffer or null
 * @param {number} totalDuration - Total audio duration in seconds
 * @param {Array<string>} paragraphs - List of Sinhala story paragraphs in original order
 * @param {Object} options - Lead time, tail time, pause gap
 */
export function alignParagraphsToSpeech(audioBuffer, totalDuration, paragraphs, options = {}) {
  const {
    introLeadTime = 1.2, // Story appears and pauses below bottom before 1st paragraph speaks
    outroTailTime = 2.5, // Finish scrolling off after final speech
    minPause = 0.45       // Natural pause between paragraphs
  } = options;

  if (!paragraphs || paragraphs.length === 0) return [];
  const count = paragraphs.length;
  const dur = Math.max(5, totalDuration || count * 4);

  // Available speaking duration
  const availableSpeechTime = Math.max(dur - introLeadTime - outroTailTime, count * 1.5);

  // Calculate paragraph weights based on Sinhala text length
  // Characters like Sinhala vowels, consonants, and word count provide realistic speech weighting
  const weights = paragraphs.map(p => {
    const charCount = p.replace(/\s+/g, '').length;
    const wordCount = p.split(/\s+/).length;
    return Math.max(10, charCount + wordCount * 2);
  });

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  // If AudioBuffer is present, detect energy envelope to refine pause snapping
  let pauseTimestamps = [];
  if (audioBuffer && audioBuffer.length > 0) {
    try {
      pauseTimestamps = detectAudioPauses(audioBuffer, minPause);
    } catch (err) {
      console.warn('[SpeechSync] Could not detect raw audio pauses:', err);
    }
  }

  const timestamps = [];
  let currentTime = introLeadTime;

  for (let i = 0; i < count; i++) {
    const fraction = weights[i] / totalWeight;
    let paraDuration = fraction * (availableSpeechTime - (count - 1) * minPause);
    paraDuration = Math.max(1.8, paraDuration); // Minimum natural speaking time

    const startTime = currentTime;
    let endTime = startTime + paraDuration;

    // If we have detected pauses near this boundary, snap to closest silence
    if (pauseTimestamps.length > 0 && i < count - 1) {
      const targetPause = endTime;
      const snapCandidate = pauseTimestamps.find(pt => Math.abs(pt - targetPause) < 0.9);
      if (snapCandidate) {
        endTime = snapCandidate;
      }
    }

    timestamps.push({
      id: `para_${i}`,
      index: i,
      text: paragraphs[i],
      startTime: Number(startTime.toFixed(2)),
      endTime: Number(endTime.toFixed(2)),
      duration: Number((endTime - startTime).toFixed(2))
    });

    currentTime = endTime + minPause;
  }

  // Ensure last paragraph does not exceed total duration
  if (timestamps.length > 0) {
    const last = timestamps[timestamps.length - 1];
    if (last.endTime > dur) {
      const scale = (dur - introLeadTime - 0.5) / (last.endTime - introLeadTime);
      for (const item of timestamps) {
        item.startTime = Number((introLeadTime + (item.startTime - introLeadTime) * scale).toFixed(2));
        item.endTime = Number((introLeadTime + (item.endTime - introLeadTime) * scale).toFixed(2));
        item.duration = Number((item.endTime - item.startTime).toFixed(2));
      }
    }
  }

  return timestamps;
}

/**
 * Analyzes audio PCM samples to find moments of silence/pauses (e.g. breaths or segment breaks)
 */
function detectAudioPauses(audioBuffer, minPauseDuration = 0.4) {
  const channelData = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;
  const windowSize = Math.floor(sampleRate * 0.05); // 50ms window
  const hopSize = Math.floor(sampleRate * 0.025);   // 25ms hop
  const totalWindows = Math.floor((channelData.length - windowSize) / hopSize);

  // Compute RMS energy
  const energies = [];
  let maxEnergy = 0;
  for (let i = 0; i < totalWindows; i++) {
    let sum = 0;
    const startIdx = i * hopSize;
    for (let j = 0; j < windowSize; j++) {
      const val = channelData[startIdx + j];
      sum += val * val;
    }
    const rms = Math.sqrt(sum / windowSize);
    energies.push(rms);
    if (rms > maxEnergy) maxEnergy = rms;
  }

  // Silence threshold: 5% of peak energy
  const threshold = maxEnergy * 0.06;
  const minPauseWindows = Math.floor((minPauseDuration * sampleRate) / hopSize);

  const pauses = [];
  let silenceCount = 0;
  let silenceStartWindow = 0;

  for (let i = 0; i < energies.length; i++) {
    if (energies[i] < threshold) {
      if (silenceCount === 0) silenceStartWindow = i;
      silenceCount++;
    } else {
      if (silenceCount >= minPauseWindows) {
        // Found a pause: center of the silence
        const pauseCenterWindow = silenceStartWindow + Math.floor(silenceCount / 2);
        const pauseTime = (pauseCenterWindow * hopSize) / sampleRate;
        pauses.push(pauseTime);
      }
      silenceCount = 0;
    }
  }

  return pauses;
}
