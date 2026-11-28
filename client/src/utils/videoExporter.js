/**
 * Video Exporter Utility - V2
 * 
 * Records the continuous vertical story scroll canvas with synchronized audio.
 * Accurately composites user background video, scrolling text, and audio into MP4.
 */

import { renderStoryFrame, createParticleSystem } from './storyScrollerEngine.js';

export async function exportStoryVideo({
  canvas,
  audioElement,
  totalDuration,
  layout,
  evaluateScroll,
  timestamps,
  config,
  onProgress
}) {
  return new Promise(async (resolve, reject) => {
    try {
      const dur = Math.max(5, totalDuration || 20);
      const fps = 60;

      // Check supported MIME types for video recording
      const mimeTypes = [
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=h264,opus',
        'video/webm;codecs=vp9,opus',
        'video/webm'
      ];
      let selectedMime = mimeTypes.find(type => MediaRecorder.isTypeSupported(type)) || 'video/webm';
      const isMp4Native = selectedMime.includes('mp4');

      // Create AudioContext to route audio track into recording stream
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const destNode = audioCtx.createMediaStreamDestination();

      let audioSource;
      if (audioElement && audioElement.src) {
        audioSource = audioCtx.createMediaElementSource(audioElement);
        audioSource.connect(destNode);
        audioSource.connect(audioCtx.destination);
      }

      // Capture stream from canvas at 60 FPS
      const canvasStream = canvas.captureStream(fps);
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...destNode.stream.getAudioTracks()
      ]);

      const recorder = new MediaRecorder(combinedStream, {
        mimeType: selectedMime,
        videoBitsPerSecond: 18000000 // 18 Mbps high-bitrate video
      });

      const chunks = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      recorder.onstop = async () => {
        if (config.backgroundVideo) {
          config.backgroundVideo.pause();
        }

        const rawBlob = new Blob(chunks, { type: selectedMime });
        
        if (isMp4Native) {
          const url = URL.createObjectURL(rawBlob);
          resolve({ blob: rawBlob, url, isMp4: true, fileName: `sinhala_story_scroll_${Date.now()}.mp4` });
          return;
        }

        // Remux to pristine H.264 MP4 via FFmpeg server route
        try {
          if (onProgress) onProgress({ phase: 'converting', percent: 95, statusText: 'Remuxing to H.264 MP4 via FFmpeg...' });
          const formData = new FormData();
          formData.append('video', rawBlob, 'scroll_video.webm');

          const res = await fetch('/api/convert-to-mp4', {
            method: 'POST',
            body: formData
          });

          if (res.ok) {
            const mp4Blob = await res.blob();
            const url = URL.createObjectURL(mp4Blob);
            resolve({ blob: mp4Blob, url, isMp4: true, fileName: `sinhala_story_scroll_${Date.now()}.mp4` });
            return;
          }
        } catch (convErr) {
          console.warn('[VideoExporter] Server remux failed, falling back to direct download:', convErr);
        }

        const url = URL.createObjectURL(rawBlob);
        resolve({
          blob: rawBlob,
          url,
          isMp4: false,
          fileName: `sinhala_story_scroll_${Date.now()}.webm`
        });
      };

      // Start recording
      recorder.start(100);

      // Play audio from 0
      audioElement.currentTime = 0;
      await audioElement.play();

      if (config.backgroundVideo) {
        config.backgroundVideo.muted = true;
        config.backgroundVideo.currentTime = 0;
        config.backgroundVideo.play().catch(() => {});
      }

      const particleSys = createParticleSystem(40, config.width, config.height);
      const ctx = canvas.getContext('2d');

      const intervalId = setInterval(() => {
        const curr = audioElement.currentTime;
        const percent = Math.min(100, Math.round((curr / dur) * 100));

        if (onProgress) {
          onProgress({ phase: 'recording', percent, currentTime: curr, totalDuration: dur });
        }

        // Sync background video time if present
        if (config.backgroundVideo && config.backgroundVideo.duration) {
          config.backgroundVideo.currentTime = curr % config.backgroundVideo.duration;
        }

        renderStoryFrame(ctx, curr, layout, evaluateScroll, timestamps, config, particleSys);

        if (audioElement.ended || curr >= dur - 0.1) {
          clearInterval(intervalId);
          audioElement.pause();
          setTimeout(() => {
            recorder.stop();
          }, 300);
        }
      }, 1000 / fps);

    } catch (err) {
      reject(err);
    }
  });
}
