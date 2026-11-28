/**
 * SSML Builder for Sinhala Neural Voices
 * Targets: Azure Speech si-LK-ThiliniNeural (Female) and si-LK-SameeraNeural (Male)
 * 
 * Note: Azure si-LK voices do not support mstts:express-as styles.
 * Emotional expression is achieved via prosody (rate, pitch, volume),
 * breaks, and emphasis contours.
 */

// Escape XML special characters while preserving Sinhala Unicode
export function escapeXml(str = '') {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Maps emotion and intensity (1-5) to SSML prosody parameters
 * @param {string} emotion - neutral | happy | sad | romantic | fearful | angry | excited | tense | whisper | crying | tender
 * @param {number} intensity - 1 to 5
 * @param {string} intensityMode - 'subtle' | 'normal' | 'dramatic'
 * @param {number} globalSpeed - 0.5 to 1.5 (default 1.0)
 * @param {number} globalPitchOffset - -20 to +20 percentage
 */
export function getEmotionProsody(emotion = 'neutral', intensity = 3, intensityMode = 'normal', globalSpeed = 1.0, globalPitchOffset = 0) {
  const normIntensity = Math.max(1, Math.min(5, Number(intensity) || 3));
  
  // Intensity scalar
  let scalar = 1.0;
  if (intensityMode === 'subtle') scalar = 0.6;
  if (intensityMode === 'dramatic') scalar = 1.5;

  const factor = ((normIntensity - 1) / 4) * scalar; // 0.0 to 1.0+

  // Base parameters per emotion: { ratePct, pitchPct, volumePct, emphasisLevel, breakDefaultMs }
  const emotionProfiles = {
    neutral: {
      rate: 0,
      pitch: 0,
      volume: 0,
      emphasis: 'none',
      breakMs: 300
    },
    romantic: {
      // Romantic: slow, warm, gentle, intimate, softer volume
      rate: -6 - (8 * factor),      // -6% to -14%
      pitch: -2 - (4 * factor),     // -2% to -6%
      volume: -4 - (8 * factor),    // -4% to -12%
      emphasis: 'moderate',
      breakMs: 450
    },
    tender: {
      // Tender: gentle, soft, affectionate
      rate: -8 - (6 * factor),
      pitch: -1 - (3 * factor),
      volume: -6 - (8 * factor),
      emphasis: 'moderate',
      breakMs: 400
    },
    sad: {
      // Sad: slow, lower pitch, quiet, heavy pauses
      rate: -10 - (12 * factor),    // -10% to -22%
      pitch: -4 - (8 * factor),     // -4% to -12%
      volume: -8 - (14 * factor),   // -8% to -22%
      emphasis: 'reduced',
      breakMs: 550
    },
    crying: {
      // Crying: trembling, slow, broken, very quiet
      rate: -14 - (16 * factor),
      pitch: -5 - (8 * factor),
      volume: -12 - (18 * factor),
      emphasis: 'none',
      breakMs: 700
    },
    happy: {
      // Happy: faster, higher pitch, energetic
      rate: 6 + (10 * factor),      // +6% to +16%
      pitch: 4 + (8 * factor),      // +4% to +12%
      volume: 4 + (8 * factor),     // +4% to +12%
      emphasis: 'moderate',
      breakMs: 250
    },
    excited: {
      // Excited: fast, high pitch, loud
      rate: 10 + (14 * factor),     // +10% to +24%
      pitch: 8 + (12 * factor),     // +8% to +20%
      volume: 8 + (12 * factor),    // +8% to +20%
      emphasis: 'strong',
      breakMs: 200
    },
    angry: {
      // Angry: faster, tense, loud, sharp
      rate: 4 + (8 * factor),
      pitch: 3 + (6 * factor),
      volume: 12 + (18 * factor),   // +12% to +30%
      emphasis: 'strong',
      breakMs: 300
    },
    fearful: {
      // Fearful: breathless, higher pitch, softer volume
      rate: 0 + (6 * factor),
      pitch: 6 + (10 * factor),
      volume: -8 - (14 * factor),
      emphasis: 'reduced',
      breakMs: 400
    },
    whisper: {
      // Whisper: soft, slow, subdued
      rate: -8 - (6 * factor),
      pitch: -2 - (4 * factor),
      volume: -20 - (20 * factor),  // -20% to -40%
      emphasis: 'none',
      breakMs: 400
    },
    tense: {
      // Tense: slightly fast, elevated pitch, crisp
      rate: 5 + (7 * factor),
      pitch: 4 + (6 * factor),
      volume: 4 + (6 * factor),
      emphasis: 'moderate',
      breakMs: 350
    }
  };

  const profile = emotionProfiles[emotion] || emotionProfiles.neutral;

  // Apply global speed multiplier: 1.0 = 0% shift, 1.2 = +20%, 0.8 = -20%
  const globalSpeedShift = (globalSpeed - 1.0) * 100;
  const netRate = Math.round(profile.rate + globalSpeedShift);

  // Apply global pitch offset
  const netPitch = Math.round(profile.pitch + globalPitchOffset);

  // Format SSML strings
  const rateStr = netRate >= 0 ? `+${netRate}%` : `${netRate}%`;
  const pitchStr = netPitch >= 0 ? `+${netPitch}%` : `${netPitch}%`;
  const volumeStr = profile.volume >= 0 ? `+${profile.volume}%` : `${profile.volume}%`;

  return {
    rate: rateStr,
    pitch: pitchStr,
    volume: volumeStr,
    emphasis: profile.emphasis,
    breakMs: profile.breakMs,
    rawRate: netRate,
    rawPitch: netPitch,
    rawVolume: profile.volume
  };
}

/**
 * Injects SSML pauses (<break>) at punctuation marks in Sinhala text
 * Sinhala uses standard commas, periods, question marks, and quotation marks.
 */
export function injectPunctuationBreaks(text = '', defaultBreakMs = 300) {
  let processed = escapeXml(text);

  // Add pauses after ellipsis (...)
  processed = processed.replace(/\.{3}|…/g, `… <break time="${Math.max(400, defaultBreakMs + 150)}ms"/> `);

  // Add pause after full stop, exclamation mark, question mark
  processed = processed.replace(/([.!?।])(\s+|$)/g, (match, p1, p2) => {
    return `${p1} <break time="${defaultBreakMs}ms"/>${p2}`;
  });

  // Add slight pause after commas or dashes
  const commaBreak = Math.round(defaultBreakMs * 0.55);
  processed = processed.replace(/([,;:\-–—])(\s+|$)/g, (match, p1, p2) => {
    return `${p1} <break time="${commaBreak}ms"/>${p2}`;
  });

  return processed;
}

/**
 * Builds standard, robust Azure SSML string for a segment
 * 
 * @param {Object} segment
 * @param {string} segment.text - Sinhala segment text
 * @param {string} segment.voice - e.g. 'si-LK-ThiliniNeural' or 'si-LK-SameeraNeural'
 * @param {string} segment.emotion - detected emotion
 * @param {number} segment.intensity - 1-5
 * @param {number} segment.pause_after_ms - pause after this segment
 * @param {Object} options - global settings
 */
export function buildAzureSSML(segment, options = {}) {
  const {
    text = '',
    voice = 'si-LK-ThiliniNeural',
    emotion = 'neutral',
    intensity = 3,
    pause_after_ms = 350
  } = segment;

  const {
    speed = 1.0,
    pitch = 0,
    intensityMode = 'normal'
  } = options;

  const prosody = getEmotionProsody(emotion, intensity, intensityMode, speed, pitch);
  const formattedText = injectPunctuationBreaks(text, prosody.breakMs);

  let innerContent = formattedText;
  if (prosody.emphasis && prosody.emphasis !== 'none') {
    // Optional mild emphasis wrap if requested
    innerContent = `<emphasis level="${prosody.emphasis}">${formattedText}</emphasis>`;
  }

  // Final break at end of segment
  const finalBreakMs = Math.max(100, Math.min(2000, pause_after_ms || prosody.breakMs));
  const finalBreakTag = `<break time="${finalBreakMs}ms"/>`;

  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="si-LK">
  <voice name="${voice}">
    <prosody rate="${prosody.rate}" pitch="${prosody.pitch}" volume="${prosody.volume}">
      ${innerContent}
      ${finalBreakTag}
    </prosody>
  </voice>
</speak>`;
}
