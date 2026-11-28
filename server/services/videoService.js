import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const OUTPUT_DIR = path.resolve('server/output');
const CACHE_DIR = path.resolve('server/cache');

if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

/**
 * Probes an audio or video file using ffprobe to get exact duration and stream metadata
 */
export async function probeMedia(filePath) {
  try {
    const formatted = path.resolve(filePath).replace(/\\/g, '/');
    const cmd = `ffprobe -v error -show_entries format=duration,size,bit_rate -of json "${formatted}"`;
    const { stdout } = await execAsync(cmd);
    const data = JSON.parse(stdout);
    const duration = parseFloat(data?.format?.duration) || 0;
    const size = parseInt(data?.format?.size) || 0;
    return { duration, size };
  } catch (err) {
    console.error('[probeMedia error]:', err);
    return { duration: 0, size: 0 };
  }
}

/**
 * Detects speech silences and pauses using FFmpeg silencedetect filter
 */
export async function detectAudioSilences(filePath, noiseDb = -30, minDuration = 0.3) {
  try {
    const formatted = path.resolve(filePath).replace(/\\/g, '/');
    const cmd = `ffmpeg -i "${formatted}" -af silencedetect=noise=${noiseDb}dB:d=${minDuration} -f null -`;
    const { stderr } = await execAsync(cmd);

    const silences = [];
    const startRegex = /silence_start:\s*([0-9.]+)/g;
    const endRegex = /silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)/g;

    let match;
    const starts = [];
    while ((match = startRegex.exec(stderr)) !== null) {
      starts.push(parseFloat(match[1]));
    }

    let endIdx = 0;
    while ((match = endRegex.exec(stderr)) !== null) {
      const end = parseFloat(match[1]);
      const dur = parseFloat(match[2]);
      const start = starts[endIdx] !== undefined ? starts[endIdx] : end - dur;
      silences.push({ start, end, duration: dur, center: (start + end) / 2 });
      endIdx++;
    }

    const { duration } = await probeMedia(filePath);
    return { duration, silences };
  } catch (err) {
    console.error('[detectAudioSilences error]:', err);
    const { duration } = await probeMedia(filePath);
    return { duration, silences: [] };
  }
}

/**
 * Remuxes or transcodes input video file into high-profile broadcast-ready H.264 MP4 with AAC audio
 */
export async function transcodeToMp4(inputPath, outputFileName = `sinhala_scroll_${Date.now()}.mp4`) {
  const outputPath = path.join(OUTPUT_DIR, outputFileName);
  const formattedIn = path.resolve(inputPath).replace(/\\/g, '/');
  const formattedOut = path.resolve(outputPath).replace(/\\/g, '/');

  // Transcode to standard H.264 / AAC MP4 with faststart for instant streaming & universal YouTube compatibility
  const cmd = `ffmpeg -y -i "${formattedIn}" -c:v libx264 -pix_fmt yuv420p -preset fast -crf 18 -c:a aac -b:a 192k -movflags +faststart "${formattedOut}"`;
  
  await execAsync(cmd);
  const stats = fs.statSync(outputPath);

  return {
    filePath: outputPath,
    fileName: outputFileName,
    url: `/output/${outputFileName}`,
    sizeBytes: stats.size
  };
}
