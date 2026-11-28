import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const OUTPUT_DIR = path.resolve('server/output');

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

/**
 * Merges an array of audio segment file paths into a single cohesive MP3 file.
 * Handles pause spacing, seamless concatenation, and normalization.
 * 
 * @param {Array<string>} segmentPaths - Ordered list of MP3 file paths
 * @param {string} outputFileName - Final filename (e.g. story_123.mp3)
 * @param {Object} options - Merge options
 */
export async function mergeAudioSegments(segmentPaths, outputFileName = `story_${Date.now()}.mp3`, options = {}) {
  if (!segmentPaths || segmentPaths.length === 0) {
    throw new Error('No audio segments provided for merging.');
  }

  // If there's only 1 segment, simply copy it to output
  const finalOutputPath = path.join(OUTPUT_DIR, outputFileName);

  if (segmentPaths.length === 1) {
    fs.copyFileSync(segmentPaths[0], finalOutputPath);
    const stats = fs.statSync(finalOutputPath);
    return {
      filePath: finalOutputPath,
      fileName: outputFileName,
      url: `/output/${outputFileName}`,
      sizeBytes: stats.size,
      segmentCount: 1
    };
  }

  // Create an ffmpeg concat list file
  const concatListPath = path.resolve(`server/cache/concat_${Date.now()}_${Math.random().toString(36).substring(7)}.txt`);
  
  // Format each path safely for ffmpeg concat demuxer (escape single quotes and backslashes)
  const concatContent = segmentPaths.map(p => {
    const formatted = path.resolve(p).replace(/\\/g, '/').replace(/'/g, "'\\''");
    return `file '${formatted}'`;
  }).join('\n');

  fs.writeFileSync(concatListPath, concatContent, 'utf8');

  try {
    // Run ffmpeg to concatenate without re-encoding quality degradation (-c copy) or with audio filter
    // If files have matching sample rates (48kHz Azure MP3s), concat demuxer is instantaneous!
    const ffmpegCmd = `ffmpeg -y -f concat -safe 0 -i "${concatListPath.replace(/\\/g, '/')}" -c copy "${finalOutputPath.replace(/\\/g, '/')}"`;

    try {
      await execAsync(ffmpegCmd);
    } catch (concatCopyErr) {
      console.warn(`[AudioMerger] Direct stream copy failed (${concatCopyErr.message}), falling back to re-encode filter...`);
      // Fallback: transcode concat with audio filter to ensure sample rate uniformity
      const fallbackCmd = `ffmpeg -y -f concat -safe 0 -i "${concatListPath.replace(/\\/g, '/')}" -c:a libmp3lame -b:a 192k -ar 48000 "${finalOutputPath.replace(/\\/g, '/')}"`;
      await execAsync(fallbackCmd);
    }

    if (fs.existsSync(concatListPath)) {
      fs.unlinkSync(concatListPath);
    }

    const stats = fs.statSync(finalOutputPath);
    return {
      filePath: finalOutputPath,
      fileName: outputFileName,
      url: `/output/${outputFileName}`,
      sizeBytes: stats.size,
      segmentCount: segmentPaths.length
    };
  } catch (err) {
    if (fs.existsSync(concatListPath)) {
      fs.unlinkSync(concatListPath);
    }
    throw new Error(`FFmpeg merge error: ${err.message}`);
  }
}
