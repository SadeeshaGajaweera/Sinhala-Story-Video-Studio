import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const CACHE_DIR = path.resolve('server/cache');

// Ensure cache directory exists
if (!fs.existsSync(CACHE_DIR)) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
}

export function generateCacheKey(segment, options = {}) {
  const payload = JSON.stringify({
    text: segment.text,
    voice: segment.voice,
    emotion: segment.emotion,
    intensity: segment.intensity,
    pause_after_ms: segment.pause_after_ms,
    provider: segment.provider || options.provider || 'azure',
    speed: options.speed || 1.0,
    pitch: options.pitch || 0,
    intensityMode: options.intensityMode || 'normal'
  });

  return crypto.createHash('md5').update(payload).digest('hex');
}

export function getCachedAudio(cacheKey) {
  const filePath = path.join(CACHE_DIR, `${cacheKey}.mp3`);
  if (fs.existsSync(filePath)) {
    return filePath;
  }
  return null;
}

export function saveCachedAudio(cacheKey, buffer) {
  const filePath = path.join(CACHE_DIR, `${cacheKey}.mp3`);
  fs.writeFileSync(filePath, buffer);
  return filePath;
}
