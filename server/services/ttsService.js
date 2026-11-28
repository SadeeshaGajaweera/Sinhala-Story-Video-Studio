import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { generateCacheKey, getCachedAudio, saveCachedAudio } from './cacheService.js';

/**
 * Curated Realistic ElevenLabs Voices that work on ALL tiers (including Free API accounts)
 */
export const DEFAULT_ELEVEN_VOICES = [
  // Female Voices (Supported on Free & Paid tiers)
  { id: 'Xb7hH8MSUJpSbSDYk0k2', name: 'Alice (Clear, Expressive, Storyteller)', gender: 'female', desc: 'Warm and expressive narration & dialogue' },
  { id: 'cgSgspJ2msm6clMCkdW9', name: 'Jessica (Emotional, Tender, Dynamic)', gender: 'female', desc: 'Soft and emotive tone for female characters' },
  { id: 'XrExE9yKIg1WjnnlVkGX', name: 'Matilda (Warm, Rich, Natural)', gender: 'female', desc: 'Warm narrative style' },
  { id: 'pFZP5JQG7iQjIQuC4Bku', name: 'Lily (Gentle, Soft, Breathy)', gender: 'female', desc: 'Intimate and tender moments' },
  
  // Male Voices (Supported on Free & Paid tiers)
  { id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George (Warm, Deep Storyteller)', gender: 'male', desc: 'Deep cinematic narrator and strong dialogue' },
  { id: 'TX3LPaxmHKxFdv7VOQHJ', name: 'Liam (Young, Dynamic, Dialogues)', gender: 'male', desc: 'Conversational young male character' },
  { id: 'onwK4e9ZLuTAKqWW03F9', name: 'Daniel (Deep, Authoritative)', gender: 'male', desc: 'Authoritative, dramatic scenes' },
  { id: 'CwhRBWXzGAHq8TQ4Fs17', name: 'Roger (Confident, Casual)', gender: 'male', desc: 'Confident and versatile male' }
];

export const DEFAULT_FEMALE_VOICE_ID = 'Xb7hH8MSUJpSbSDYk0k2'; // Alice
export const DEFAULT_MALE_VOICE_ID = 'JBFqnCBsd6RMkjVDRZzb';   // George

/**
 * Validates ElevenLabs Key and fetches user subscription details
 */
export async function testElevenLabsKey(key) {
  if (!key || key.includes('your_elevenlabs_api_key')) {
    return { valid: false, error: 'ElevenLabs key is empty or placeholder' };
  }
  try {
    const res = await axios.get('https://api.elevenlabs.io/v1/user', {
      headers: { 'xi-api-key': key },
      timeout: 8000
    });
    if (res.status === 200) {
      const tier = res.data?.subscription?.tier || 'free';
      const charLimit = res.data?.subscription?.character_limit || 10000;
      const charUsed = res.data?.subscription?.character_count || 0;
      return {
        valid: true,
        subscription: tier,
        charactersRemaining: Math.max(0, charLimit - charUsed)
      };
    }
    return { valid: false, error: `HTTP ${res.status}` };
  } catch (err) {
    const msg = err.response?.data?.detail?.message || err.message;
    return { valid: false, error: msg };
  }
}

/**
 * Fetch available voices
 */
export async function getElevenVoices(apiKey = null) {
  return DEFAULT_ELEVEN_VOICES;
}

/**
 * Map emotion & intensity to ElevenLabs voice_settings
 */
function getElevenSettings(emotion = 'neutral', intensity = 3, options = {}) {
  const normIntensity = Math.max(1, Math.min(5, Number(intensity) || 3));
  const factor = (normIntensity - 1) / 4; // 0 to 1

  let stability = 0.50;
  let style = 0.15;
  let similarity_boost = 0.78;

  switch (emotion) {
    case 'romantic':
    case 'tender':
      stability = 0.38 - (0.08 * factor);
      style = 0.40 + (0.25 * factor);
      similarity_boost = 0.82;
      break;
    case 'sad':
    case 'crying':
      stability = 0.32 - (0.10 * factor);
      style = 0.45 + (0.25 * factor);
      similarity_boost = 0.78;
      break;
    case 'angry':
      stability = 0.35 - (0.08 * factor);
      style = 0.55 + (0.25 * factor);
      similarity_boost = 0.85;
      break;
    case 'excited':
    case 'happy':
      stability = 0.35 - (0.08 * factor);
      style = 0.50 + (0.20 * factor);
      similarity_boost = 0.80;
      break;
    case 'fearful':
    case 'whisper':
      stability = 0.30 - (0.08 * factor);
      style = 0.50 + (0.20 * factor);
      similarity_boost = 0.75;
      break;
    case 'tense':
      stability = 0.40;
      style = 0.45;
      similarity_boost = 0.80;
      break;
    default:
      stability = 0.55;
      style = 0.12;
      similarity_boost = 0.78;
      break;
  }

  return {
    stability: Number(stability.toFixed(2)),
    similarity_boost: Number(similarity_boost.toFixed(2)),
    style: Number(style.toFixed(2)),
    use_speaker_boost: true
  };
}

/**
 * Synthesizes audio using ElevenLabs Multilingual (Primary Engine)
 */
async function synthesizeElevenLabs(segment, options = {}) {
  const key = options.elevenKey || process.env.ELEVENLABS_API_KEY;

  if (!key || key.includes('your_elevenlabs_api_key')) {
    throw new Error('ElevenLabs API key is missing. Please enter your ElevenLabs Key in Connect API Keys.');
  }

  // Voice Resolution:
  const defaultFemale = options.femaleVoiceId || DEFAULT_FEMALE_VOICE_ID;
  const defaultMale = options.maleVoiceId || DEFAULT_MALE_VOICE_ID;

  let voiceId = defaultFemale;

  // If segment explicitly sets a voice
  if (segment.voiceId) {
    voiceId = segment.voiceId;
  } else if (!options.singleVoice && segment.type === 'dialogue') {
    // Character dialogue switching
    if (segment.speaker_gender === 'male') {
      voiceId = defaultMale;
    } else if (segment.speaker_gender === 'female') {
      voiceId = defaultFemale;
    } else {
      voiceId = options.narratorGender === 'male' ? defaultMale : defaultFemale;
    }
  } else {
    // Narration
    voiceId = options.narratorGender === 'male' ? defaultMale : defaultFemale;
  }

  const endpoint = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;
  const voiceSettings = getElevenSettings(segment.emotion, segment.intensity, options);

  const payload = {
    text: segment.text,
    model_id: options.modelId || 'eleven_multilingual_v2',
    voice_settings: voiceSettings
  };

  const response = await axios.post(endpoint, payload, {
    headers: {
      'xi-api-key': key,
      'Content-Type': 'application/json',
      'Accept': 'audio/mpeg'
    },
    responseType: 'arraybuffer',
    timeout: 35000
  });

  return Buffer.from(response.data);
}

/**
 * Main unified synthesis dispatch
 */
export async function synthesizeSegment(segment, options = {}) {
  const cacheKey = generateCacheKey(segment, { ...options, provider: 'elevenlabs' });
  const cachedFile = getCachedAudio(cacheKey);

  if (cachedFile) {
    return {
      filePath: cachedFile,
      fromCache: true,
      cacheKey,
      activeProvider: 'elevenlabs'
    };
  }

  // Synthesize directly with ElevenLabs
  const buffer = await synthesizeElevenLabs(segment, options);
  const savedPath = saveCachedAudio(cacheKey, buffer);

  return {
    filePath: savedPath,
    fromCache: false,
    cacheKey,
    activeProvider: 'elevenlabs'
  };
}

/**
 * Check which TTS providers have valid credentials configured
 */
export function checkConfiguredProviders(customKeys = {}) {
  const elevenKey = customKeys.elevenKey || process.env.ELEVENLABS_API_KEY;
  const geminiKey = customKeys.geminiKey || process.env.GEMINI_API_KEY;

  return {
    elevenlabs: Boolean(elevenKey && !elevenKey.includes('your_elevenlabs_api_key')),
    gemini: Boolean(geminiKey && !geminiKey.includes('your_gemini_api_key'))
  };
}
