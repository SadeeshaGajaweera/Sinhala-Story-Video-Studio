import React, { useState, useEffect, useRef } from 'react';
import {
  Play, Pause, RotateCcw, Download, Film, Sparkles, Sliders, Type,
  Clock, CheckCircle2, AlertCircle, FileText, Music, Upload, Eye,
  Maximize2, Volume2, FastForward, Rewind, ChevronRight, Layers,
  Palette, MoveVertical, Video, AlignLeft, AlignCenter, AlignRight,
  AlignJustify, LayoutGrid, X
} from 'lucide-react';
import {
  buildStoryLayout,
  buildMonotonicSpline,
  renderStoryFrame,
  createParticleSystem,
  computeTextBoxLayout
} from '../utils/storyScrollerEngine';
import {
  formatTime,
  parseTime,
  extractParagraphs,
  alignParagraphsToSpeech
} from '../utils/speechSyncUtils';
import { exportStoryVideo } from '../utils/videoExporter';

export default function StoryVideoScroller({
  initialStoryText = '',
  initialStoryTitle = '',
  initialAudioUrl = '',
  samples = []
}) {
  // 1. Text & Story Input State
  const [storyText, setStoryText] = useState(initialStoryText);
  const [showTitle, setShowTitle] = useState(false); // Default OFF per user request (no default title injected)
  const [storyTitle, setStoryTitle] = useState('');   // Empty by default (no "New Text Document")
  const [paragraphs, setParagraphs] = useState([]);

  // 2. Audio & Synchronization State
  const [audioUrl, setAudioUrl] = useState(initialAudioUrl || '/output/test_sinhala_eleven.mp3');
  const [audioDuration, setAudioDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [timestamps, setTimestamps] = useState([]);
  const [activeParaIndex, setActiveParaIndex] = useState(-1);
  const [syncOffset, setSyncOffset] = useState(0.0);

  // 3. Background Video & Image State
  const [backgroundType, setBackgroundType] = useState('gradient-dark'); // 'video' | 'gradient-dark' | 'midnight-blue' | 'ancient-warm' | 'custom-image'
  const [bgVideoUrl, setBgVideoUrl] = useState('');
  const [bgVideoName, setBgVideoName] = useState('');
  const [bgVideoDim, setBgVideoDim] = useState(0.45); // 45% dark tint for readability
  const [customBgImage, setCustomBgImage] = useState(null);

  // 4. Text Box Placement & Customization State
  const [textBoxPosition, setTextBoxPosition] = useState('center'); // 'center' | 'left' | 'right' | 'custom'
  const [textBoxXPercent, setTextBoxXPercent] = useState(50); // 0% - 100%
  const [textBoxWidthPercent, setTextBoxWidthPercent] = useState(65); // 30% - 95%
  const [textAlign, setTextAlign] = useState('center'); // 'center' | 'left' | 'right' | 'justify'
  const [textBoxBackdrop, setTextBoxBackdrop] = useState(true); // Glassmorphism backdrop column
  const [textBoxBackdropOpacity, setTextBoxBackdropOpacity] = useState(0.5); // 0.0 - 0.8
  const [showTextBoxGuide, setShowTextBoxGuide] = useState(false);

  // 5. Typography & Styling State
  const [aspectRatio, setAspectRatio] = useState('16:9'); // '16:9' (1920x1080) | '9:16' (1080x1920) | '1:1'
  const [fontFamily, setFontFamily] = useState('Noto Sans Sinhala');
  const [fontSize, setFontSize] = useState(38);
  const [lineHeightMult, setLineHeightMult] = useState(1.85);
  const [paragraphGap, setParagraphGap] = useState(48);
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [highlightStyle, setHighlightStyle] = useState('gold-glow'); // 'gold-glow' | 'luminescent' | 'uniform'
  const [highlightColor, setHighlightColor] = useState('#FDE047');
  const [focalZoneY, setFocalZoneY] = useState(0.45); // 45% from top
  const [showParticles, setShowParticles] = useState(true);
  const [showVignette, setShowVignette] = useState(true);

  // 6. UI Tabs & Export State
  const [activeTab, setActiveTab] = useState('textbox'); // 'textbox' | 'video' | 'sync' | 'style' | 'text'
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatusText, setExportStatusText] = useState('');
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  // Refs
  const canvasRef = useRef(null);
  const audioRef = useRef(null);
  const bgVideoRef = useRef(null);
  const animationFrameRef = useRef(null);
  const particleSysRef = useRef(null);
  const layoutRef = useRef(null);
  const splineRef = useRef(null);
  const fileInputRef = useRef(null);
  const audioUploadInputRef = useRef(null);
  const videoUploadInputRef = useRef(null);
  const bgImageInputRef = useRef(null);

  // Dimensions based on aspect ratio
  const getCanvasDimensions = () => {
    if (aspectRatio === '9:16') return { width: 1080, height: 1920 };
    if (aspectRatio === '1:1') return { width: 1080, height: 1080 };
    return { width: 1920, height: 1080 };
  };

  // Sync initial props
  useEffect(() => {
    if (initialStoryText && !storyText) {
      setStoryText(initialStoryText);
    }
    if (initialAudioUrl && audioUrl !== initialAudioUrl) {
      setAudioUrl(initialAudioUrl);
    }
  }, [initialStoryText, initialAudioUrl]);

  // Extract paragraphs when story text changes
  useEffect(() => {
    const list = extractParagraphs(storyText);
    setParagraphs(list);
  }, [storyText]);

  // Audio loaded metadata
  const handleAudioLoadedMetadata = () => {
    if (audioRef.current) {
      const dur = audioRef.current.duration || 0;
      setAudioDuration(dur);
    }
  };

  // Auto-align speech timestamps
  const runAutoAlign = (customDur) => {
    const dur = customDur || audioDuration || (paragraphs.length * 4.5);
    const aligned = alignParagraphsToSpeech(null, dur, paragraphs, {
      introLeadTime: 1.2,
      outroTailTime: 2.5,
      minPause: 0.45
    });
    setTimestamps(aligned);
    setNotice(`Auto-synchronized ${aligned.length} paragraphs to ${formatTime(dur)} audio duration.`);
    setTimeout(() => setNotice(''), 3500);
  };

  useEffect(() => {
    if (paragraphs.length > 0 && timestamps.length === 0) {
      runAutoAlign();
    }
  }, [paragraphs.length, audioDuration]);

  // Handle Preset Position changes
  const applyTextBoxPreset = (preset) => {
    setTextBoxPosition(preset);
    if (preset === 'center') {
      setTextBoxXPercent(50);
      setTextBoxWidthPercent(65);
    } else if (preset === 'left') {
      setTextBoxXPercent(28);
      setTextBoxWidthPercent(50);
    } else if (preset === 'right') {
      setTextBoxXPercent(72);
      setTextBoxWidthPercent(50);
    } else if (preset === 'full') {
      setTextBoxXPercent(50);
      setTextBoxWidthPercent(88);
    }
  };

  // Build Story Layout & Monotonic Spline
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || paragraphs.length === 0) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = getCanvasDimensions();

    canvas.width = width;
    canvas.height = height;

    const config = {
      width,
      height,
      fontSize,
      fontFamily,
      lineHeightMultiplier: lineHeightMult,
      paragraphGap,
      showTitle,
      title: storyTitle,
      textBoxPosition,
      textBoxXPercent,
      textBoxWidthPercent,
      textAlign,
      textBoxPadding: 28
    };

    const layout = buildStoryLayout(ctx, paragraphs, config);
    layoutRef.current = layout;

    const spline = buildMonotonicSpline(timestamps, layout, audioDuration || (paragraphs.length * 4.5), {
      height,
      focalZoneY,
      leadInTime: 1.2,
      tailTime: 3.0,
      syncOffset
    });
    splineRef.current = spline;

    if (!particleSysRef.current) {
      particleSysRef.current = createParticleSystem(45, width, height);
    }

    renderFrameAtTime(currentTime);
  }, [
    paragraphs,
    timestamps,
    fontSize,
    fontFamily,
    lineHeightMult,
    paragraphGap,
    showTitle,
    storyTitle,
    aspectRatio,
    focalZoneY,
    syncOffset,
    textColor,
    highlightStyle,
    highlightColor,
    textAlign,
    textBoxPosition,
    textBoxXPercent,
    textBoxWidthPercent,
    textBoxBackdrop,
    textBoxBackdropOpacity,
    showTextBoxGuide,
    backgroundType,
    customBgImage,
    bgVideoDim,
    showParticles,
    showVignette
  ]);

  // Single Frame Renderer
  const renderFrameAtTime = (time) => {
    const canvas = canvasRef.current;
    if (!canvas || !layoutRef.current || !splineRef.current) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = getCanvasDimensions();

    const config = {
      width,
      height,
      fontFamily,
      fontSize,
      textColor,
      highlightStyle,
      highlightColor,
      textAlign,
      textBoxPosition,
      textBoxXPercent,
      textBoxWidthPercent,
      textBoxBackdrop,
      textBoxBackdropOpacity,
      showTextBoxGuide,
      backgroundType,
      backgroundImage: customBgImage,
      backgroundVideo: bgVideoRef.current,
      bgVideoDim,
      showParticles,
      showVignette,
      focalZoneY
    };

    const state = renderStoryFrame(
      ctx,
      time,
      layoutRef.current,
      splineRef.current,
      timestamps,
      config,
      particleSysRef.current
    );

    if (state && state.activeIndex !== undefined) {
      setActiveParaIndex(state.activeIndex);
    }
  };

  // Continuous Animation Loop during playback
  useEffect(() => {
    if (!isPlaying) {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (bgVideoRef.current) bgVideoRef.current.pause();
      return;
    }

    if (bgVideoRef.current && bgVideoRef.current.readyState >= 2) {
      bgVideoRef.current.play().catch(() => {});
    }

    const loop = () => {
      if (audioRef.current) {
        const time = audioRef.current.currentTime;
        setCurrentTime(time);

        // Sync background video time if needed
        if (bgVideoRef.current && bgVideoRef.current.duration) {
          const expectedVTime = time % bgVideoRef.current.duration;
          if (Math.abs(bgVideoRef.current.currentTime - expectedVTime) > 0.3) {
            bgVideoRef.current.currentTime = expectedVTime;
          }
        }

        renderFrameAtTime(time);
      }
      animationFrameRef.current = requestAnimationFrame(loop);
    };

    animationFrameRef.current = requestAnimationFrame(loop);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [isPlaying]);

  // Playback Controls
  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      if (bgVideoRef.current) bgVideoRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.playbackRate = playbackRate;
      if (bgVideoRef.current) {
        bgVideoRef.current.playbackRate = playbackRate;
        bgVideoRef.current.currentTime = audioRef.current.currentTime % (bgVideoRef.current.duration || 1);
        bgVideoRef.current.play().catch(() => {});
      }
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        setErrorNotice('Playback error: ' + err.message);
      });
    }
  };

  const handleSeek = (newTime) => {
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
      if (bgVideoRef.current && bgVideoRef.current.duration) {
        bgVideoRef.current.currentTime = newTime % bgVideoRef.current.duration;
      }
      renderFrameAtTime(newTime);
    }
  };

  const handleRestart = () => {
    handleSeek(0);
    if (audioRef.current) {
      audioRef.current.play().then(() => setIsPlaying(true));
      if (bgVideoRef.current) bgVideoRef.current.play().catch(() => {});
    }
  };

  const handleSpeedChange = (speed) => {
    setPlaybackRate(speed);
    if (audioRef.current) audioRef.current.playbackRate = speed;
    if (bgVideoRef.current) bgVideoRef.current.playbackRate = speed;
  };

  const handleJumpToParagraph = (index) => {
    const ts = timestamps.find(t => t.index === index);
    if (ts && audioRef.current) {
      handleSeek(Math.max(0, ts.startTime - 0.2));
    }
  };

  const handleNudgeTimestamp = (index, deltaSeconds) => {
    setTimestamps(prev => {
      return prev.map(item => {
        if (item.index === index) {
          const newStart = Math.max(0, Number((item.startTime + deltaSeconds).toFixed(2)));
          const newEnd = Math.max(newStart + 0.5, Number((item.endTime + deltaSeconds).toFixed(2)));
          return {
            ...item,
            startTime: newStart,
            endTime: newEnd,
            duration: Number((newEnd - newStart).toFixed(2))
          };
        }
        return item;
      });
    });
  };

  // Text File Upload (NEVER sets title to "New Text Document")
  const handleStoryFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (typeof content === 'string') {
        setStoryText(content);
        // Do NOT overwrite storyTitle with file.name! Keep title disabled by default
        setShowTitle(false);
        const count = extractParagraphs(content).length;
        setNotice(`Uploaded story with ${count} paragraphs. Default title cleared.`);
        setTimeout(() => setNotice(''), 3500);
      }
    };
    reader.readAsText(file);
  };

  // Audio Upload
  const handleAudioUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const formData = new FormData();
      formData.append('audio', file);
      setNotice('Uploading & probing audio duration...');

      const res = await fetch('/api/upload-audio', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setAudioUrl(data.url);
        setAudioDuration(data.duration);
        setNotice(`Narration loaded: ${file.name} (${formatTime(data.duration)})`);
        runAutoAlign(data.duration);
        setTimeout(() => setNotice(''), 4000);
      } else {
        setErrorNotice('Audio upload failed: ' + (data.error || 'Server error'));
      }
    } catch (err) {
      const localBlobUrl = URL.createObjectURL(file);
      setAudioUrl(localBlobUrl);
      setNotice(`Local narration loaded: ${file.name}`);
      setTimeout(() => setNotice(''), 3000);
    }
  };

  // Background Video Upload
  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const formData = new FormData();
      formData.append('video', file);
      setNotice('Uploading background video...');

      const res = await fetch('/api/upload-video', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setBgVideoUrl(data.url);
        setBgVideoName(file.name);
        setBackgroundType('video');
        setTextBoxBackdrop(true); // Automatically enable backdrop for clean contrast
        setNotice(`Background video loaded: ${file.name} (${formatTime(data.duration)})`);
        setTimeout(() => setNotice(''), 4000);
      } else {
        setErrorNotice('Video upload failed: ' + (data.error || 'Server error'));
      }
    } catch (err) {
      // Local blob URL fallback
      const localBlobUrl = URL.createObjectURL(file);
      setBgVideoUrl(localBlobUrl);
      setBgVideoName(file.name);
      setBackgroundType('video');
      setTextBoxBackdrop(true);
      setNotice(`Local background video loaded: ${file.name}`);
      setTimeout(() => setNotice(''), 3000);
    }
  };

  // Custom Image Upload
  const handleBgImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setCustomBgImage(img);
        setBackgroundType('custom-image');
        setNotice('Custom background image loaded.');
        setTimeout(() => setNotice(''), 3000);
      };
      img.src = event.target?.result;
    };
    reader.readAsDataURL(file);
  };

  // Export MP4 Video (Exact Frame & Audio Match)
  const handleExportVideo = async () => {
    if (!canvasRef.current || !audioRef.current) return;
    setIsExporting(true);
    setExportProgress(0);
    setExportStatusText('Initializing 60 FPS video renderer...');
    setErrorNotice('');

    try {
      const { width, height } = getCanvasDimensions();
      const config = {
        width,
        height,
        fontFamily,
        fontSize,
        textColor,
        highlightStyle,
        highlightColor,
        textAlign,
        textBoxPosition,
        textBoxXPercent,
        textBoxWidthPercent,
        textBoxBackdrop,
        textBoxBackdropOpacity,
        backgroundType,
        backgroundImage: customBgImage,
        backgroundVideo: bgVideoRef.current,
        bgVideoDim,
        showParticles,
        showVignette,
        focalZoneY
      };

      const result = await exportStoryVideo({
        canvas: canvasRef.current,
        audioElement: audioRef.current,
        totalDuration: audioDuration || (paragraphs.length * 4.5),
        layout: layoutRef.current,
        evaluateScroll: splineRef.current,
        timestamps,
        config,
        onProgress: ({ phase, percent, statusText }) => {
          setExportProgress(percent);
          if (statusText) setExportStatusText(statusText);
          else setExportStatusText(`Rendering 60 FPS video frames... ${percent}%`);
        }
      });

      setNotice('Video rendering complete! Downloading your MP4...');
      const a = document.createElement('a');
      a.href = result.url;
      a.download = result.fileName || 'sinhala_story_video.mp4';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

    } catch (err) {
      console.error('Export error:', err);
      setErrorNotice('Export failed: ' + err.message);
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-indigo-950/80 via-slate-900 to-amber-950/70 border border-indigo-500/30 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-950/50 text-white shrink-0">
            <Film className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2.5">
              <h2 className="text-lg font-bold text-slate-100 tracking-tight">
                Full Story Continuous Vertical Scroller V2
              </h2>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold uppercase tracking-wider">
                Video Background + Text Box Controls
              </span>
            </div>
            <p className="text-xs text-slate-300 font-sinhala mt-0.5">
              ඔබගේ Background Video එක උඩින් සම්පූර්ණ කතාවම කැමති තැනක (Left / Center / Right) අඛණ්ඩව ගලා යන පරිදි හඬ සමඟ සමමුහුර්තව නිර්මාණය කරන්න.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <button
            onClick={handleExportVideo}
            disabled={isExporting || paragraphs.length === 0}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-xl transition cursor-pointer ${
              isExporting
                ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-amber-500 via-rose-600 to-indigo-600 hover:from-amber-400 hover:to-indigo-500 text-white shadow-rose-950/50'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? 'Exporting MP4...' : 'Export MP4 Video'}</span>
          </button>
        </div>
      </div>

      {/* Alerts */}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-950/90 border border-emerald-800 text-emerald-200 text-xs flex items-center space-x-2 shadow-lg animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {errorNotice && (
        <div className="p-3.5 rounded-xl bg-red-950/90 border border-red-800 text-red-200 text-xs flex items-center space-x-2 shadow-lg animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorNotice}</span>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* LEFT COLUMN: Controls & Settings */}
        <div className="lg:col-span-5 space-y-4">
          
          {/* Tabs Header */}
          <div className="flex rounded-xl bg-slate-900 border border-slate-800 p-1 overflow-x-auto">
            <button
              onClick={() => setActiveTab('textbox')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition ${
                activeTab === 'textbox' ? 'bg-amber-500 text-black shadow font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Text Box Layout</span>
            </button>

            <button
              onClick={() => setActiveTab('video')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition ${
                activeTab === 'video' ? 'bg-indigo-600 text-white shadow font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Background Video</span>
            </button>

            <button
              onClick={() => setActiveTab('sync')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition ${
                activeTab === 'sync' ? 'bg-indigo-600 text-white shadow font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Voice Sync</span>
            </button>

            <button
              onClick={() => setActiveTab('style')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition ${
                activeTab === 'style' ? 'bg-indigo-600 text-white shadow font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Style</span>
            </button>

            <button
              onClick={() => setActiveTab('text')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center space-x-1.5 whitespace-nowrap transition ${
                activeTab === 'text' ? 'bg-indigo-600 text-white shadow font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Story Text</span>
            </button>
          </div>

          {/* TAB 1: Text Box Placement & Alignment */}
          {activeTab === 'textbox' && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-200 flex items-center justify-between mb-2">
                  <span>Text Box Position Presets</span>
                  <span className="text-[11px] font-mono text-amber-400 uppercase">{textBoxPosition}</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'left', label: 'Left Side', icon: '⬅️' },
                    { id: 'center', label: 'Center', icon: '⏺️' },
                    { id: 'right', label: 'Right Side', icon: '➡️' },
                    { id: 'full', label: 'Wide Box', icon: '↔️' }
                  ].map(btn => (
                    <button
                      key={btn.id}
                      onClick={() => applyTextBoxPreset(btn.id)}
                      className={`p-2.5 rounded-xl border text-center transition ${
                        textBoxPosition === btn.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200 shadow font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <p className="text-sm">{btn.icon}</p>
                      <p className="text-[11px] mt-0.5">{btn.label}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Manual Horizontal Position & Width Sliders */}
              <div className="space-y-3 pt-3 border-t border-slate-800">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-medium">Horizontal Position (X Center)</span>
                    <span className="font-mono text-amber-400">{textBoxXPercent}%</span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="85"
                    step="1"
                    value={textBoxXPercent}
                    onChange={(e) => {
                      setTextBoxXPercent(parseInt(e.target.value));
                      setTextBoxPosition('custom');
                    }}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>Left Edge</span>
                    <span>Center</span>
                    <span>Right Edge</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-medium">Text Box Width</span>
                    <span className="font-mono text-amber-400">{textBoxWidthPercent}% of Screen</span>
                  </div>
                  <input
                    type="range"
                    min="35"
                    max="92"
                    step="1"
                    value={textBoxWidthPercent}
                    onChange={(e) => setTextBoxWidthPercent(parseInt(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Text Alignment within Box */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-200 block">Text Alignment inside Box</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'left', label: 'Left', icon: AlignLeft },
                    { id: 'center', label: 'Center', icon: AlignCenter },
                    { id: 'right', label: 'Right', icon: AlignRight },
                    { id: 'justify', label: 'Justify', icon: AlignJustify }
                  ].map(a => {
                    const Icon = a.icon;
                    return (
                      <button
                        key={a.id}
                        onClick={() => setTextAlign(a.id)}
                        className={`py-2 px-2.5 rounded-xl border flex flex-col items-center justify-center space-y-1 transition ${
                          textAlign === a.id
                            ? 'bg-amber-500 text-black border-amber-500 font-bold'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-[10px]">{a.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Text Box Backdrop / Glassmorphism Scrim */}
              <div className="space-y-3 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="flex items-center space-x-2 text-xs text-slate-200 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={textBoxBackdrop}
                      onChange={(e) => setTextBoxBackdrop(e.target.checked)}
                      className="rounded bg-slate-950 border-slate-700 text-amber-500 focus:ring-0"
                    />
                    <span>Text Column Backdrop (Glass Scrim)</span>
                  </label>
                  <span className="text-[10px] text-slate-400">Makes text readable over video</span>
                </div>

                {textBoxBackdrop && (
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Backdrop Darkness</span>
                      <span className="font-mono text-amber-400">{Math.round(textBoxBackdropOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="0.85"
                      step="0.05"
                      value={textBoxBackdropOpacity}
                      onChange={(e) => setTextBoxBackdropOpacity(parseFloat(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center space-x-2 text-xs text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showTextBoxGuide}
                      onChange={(e) => setShowTextBoxGuide(e.target.checked)}
                      className="rounded bg-slate-950 border-slate-700 text-amber-500 focus:ring-0"
                    />
                    <span>Show Text Box Outline in Preview</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Background Video & Media */}
          {activeTab === 'video' && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              
              {/* Background Video Upload */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                    <Video className="w-4 h-4 text-indigo-400" />
                    <span>Upload Custom Background Video</span>
                  </div>
                  {bgVideoUrl && (
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Active
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-400">
                  Upload your background video (.mp4, .webm, .mov). It will play continuously behind the scrolling story text in exact synchronization!
                </p>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => videoUploadInputRef.current?.click()}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow transition"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{bgVideoUrl ? 'Change Background Video' : 'Upload Video File (MP4/WEBM)'}</span>
                  </button>
                  <input
                    ref={videoUploadInputRef}
                    type="file"
                    accept="video/*"
                    onChange={handleVideoUpload}
                    className="hidden"
                  />

                  {bgVideoUrl && (
                    <button
                      onClick={() => { setBgVideoUrl(''); setBackgroundType('gradient-dark'); }}
                      className="px-3 py-2.5 rounded-xl bg-red-950/60 hover:bg-red-900/80 border border-red-800/80 text-red-200 text-xs font-semibold transition"
                      title="Remove background video"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {bgVideoName && (
                  <p className="text-[11px] font-mono text-indigo-300 truncate">
                    Loaded: {bgVideoName}
                  </p>
                )}
              </div>

              {/* Video Overlay Tint & Darkness Slider */}
              {backgroundType === 'video' && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300 font-medium">Background Video Dimming (Overlay Tint)</span>
                    <span className="font-mono text-amber-400">{Math.round(bgVideoDim * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="0.85"
                    step="0.05"
                    value={bgVideoDim}
                    onChange={(e) => setBgVideoDim(parseFloat(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <p className="text-[10px] text-slate-500">
                    Darkens the background video slightly so Sinhala Unicode characters remain crystal clear and easy to read.
                  </p>
                </div>
              )}

              {/* Other Background Options */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-300 block">Or Choose Preset Backgrounds</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'gradient-dark', label: 'Dark Nebula' },
                    { id: 'midnight-blue', label: 'Midnight Blue' },
                    { id: 'ancient-warm', label: 'Ancient Walnut' }
                  ].map(b => (
                    <button
                      key={b.id}
                      onClick={() => { setBackgroundType(b.id); setCustomBgImage(null); }}
                      className={`py-2 px-2 rounded-xl border text-xs text-center transition ${
                        backgroundType === b.id && !bgVideoUrl && !customBgImage
                          ? 'bg-indigo-600/30 border-indigo-500 text-white font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Voice Synchronization */}
          {activeTab === 'sync' && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              
              {/* Audio Selector */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs font-semibold text-slate-200">
                    <Music className="w-4 h-4 text-amber-400" />
                    <span>Narration Audio</span>
                  </div>
                  <span className="text-[11px] font-mono text-amber-300">
                    Duration: {formatTime(audioDuration)}
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => audioUploadInputRef.current?.click()}
                    className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 flex items-center justify-center space-x-1.5 transition"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <span>Upload Narration Audio (MP3/WAV)</span>
                  </button>
                  <input
                    ref={audioUploadInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Sync Calibration & Auto-Align Header */}
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={() => runAutoAlign()}
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-indigo-600 hover:from-amber-500 hover:to-indigo-500 text-white text-xs font-bold shadow transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Auto-Sync Timestamps</span>
                </button>

                <div className="flex items-center space-x-2 text-xs text-slate-300">
                  <span className="text-slate-400">Sync Offset:</span>
                  <input
                    type="range"
                    min="-2.0"
                    max="2.0"
                    step="0.1"
                    value={syncOffset}
                    onChange={(e) => setSyncOffset(parseFloat(e.target.value))}
                    className="w-24 accent-amber-500 cursor-pointer"
                  />
                  <span className="font-mono text-amber-300 w-10 text-right">
                    {syncOffset > 0 ? `+${syncOffset.toFixed(1)}s` : `${syncOffset.toFixed(1)}s`}
                  </span>
                </div>
              </div>

              {/* Paragraphs Timestamps List */}
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {paragraphs.map((p, idx) => {
                  const ts = timestamps.find(item => item.index === idx);
                  const isActive = idx === activeParaIndex;

                  return (
                    <div
                      key={idx}
                      onClick={() => handleJumpToParagraph(idx)}
                      className={`p-3 rounded-xl border transition cursor-pointer ${
                        isActive
                          ? 'bg-amber-950/40 border-amber-500/70 shadow-md ring-1 ring-amber-500/40'
                          : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] mb-1.5">
                        <div className="flex items-center space-x-2">
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] ${
                            isActive ? 'bg-amber-500 text-black' : 'bg-slate-800 text-slate-300'
                          }`}>
                            {idx + 1}
                          </span>
                          <span className={`font-semibold ${isActive ? 'text-amber-300' : 'text-slate-300'}`}>
                            {isActive ? 'Speaking Now' : `Paragraph ${idx + 1}`}
                          </span>
                        </div>

                        {ts && (
                          <div className="flex items-center space-x-2 font-mono text-slate-400">
                            <span>{formatTime(ts.startTime)} → {formatTime(ts.endTime)}</span>
                            <span className="text-amber-400/80">({ts.duration}s)</span>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 font-sinhala line-clamp-2">
                        {p}
                      </p>

                      <div className="mt-2 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[10px] text-slate-400">
                        <span>Click to jump video to this point</span>
                        <div className="flex items-center space-x-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleNudgeTimestamp(idx, -0.3)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono transition"
                          >
                            -0.3s
                          </button>
                          <button
                            onClick={() => handleNudgeTimestamp(idx, +0.3)}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono transition"
                          >
                            +0.3s
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: Styling & Dimensions */}
          {activeTab === 'style' && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              
              {/* Aspect Ratio */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-2">Video Dimensions</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '16:9', label: '16:9 YouTube', desc: '1920×1080' },
                    { id: '9:16', label: '9:16 Shorts', desc: '1080×1920' },
                    { id: '1:1', label: '1:1 Square', desc: '1080×1080' }
                  ].map(ar => (
                    <button
                      key={ar.id}
                      onClick={() => setAspectRatio(ar.id)}
                      className={`p-2.5 rounded-xl border text-left transition ${
                        aspectRatio === ar.id
                          ? 'bg-indigo-600/20 border-indigo-500 text-white shadow font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <p className="text-xs font-bold">{ar.label}</p>
                      <p className="text-[10px] text-slate-400">{ar.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Fonts */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-300 block">Sinhala Font Family</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'Noto Sans Sinhala', label: 'Noto Sans (Crisp Modern)' },
                    { id: 'Noto Serif Sinhala', label: 'Noto Serif (Literary Book)' },
                    { id: 'Abhaya Libre', label: 'Abhaya Libre (Classic Novel)' },
                    { id: 'Nirmala UI', label: 'Nirmala UI (Windows Native)' }
                  ].map(f => (
                    <button
                      key={f.id}
                      onClick={() => setFontFamily(f.id)}
                      className={`py-2 px-2.5 rounded-xl border text-xs font-sinhala text-left transition ${
                        fontFamily === f.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Font Size & Line Spacing */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Font Size</span>
                      <span className="font-mono text-amber-300">{fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min="26"
                      max="56"
                      step="2"
                      value={fontSize}
                      onChange={(e) => setFontSize(parseInt(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Line Spacing</span>
                      <span className="font-mono text-amber-300">{lineHeightMult}x</span>
                    </div>
                    <input
                      type="range"
                      min="1.4"
                      max="2.5"
                      step="0.05"
                      value={lineHeightMult}
                      onChange={(e) => setLineHeightMult(parseFloat(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Paragraph Spacing & Focal Zone */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Paragraph Gap</span>
                      <span className="font-mono text-amber-300">{paragraphGap}px</span>
                    </div>
                    <input
                      type="range"
                      min="24"
                      max="72"
                      step="4"
                      value={paragraphGap}
                      onChange={(e) => setParagraphGap(parseInt(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Focal Zone Height</span>
                      <span className="font-mono text-amber-300">{Math.round(focalZoneY * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.30"
                      max="0.65"
                      step="0.05"
                      value={focalZoneY}
                      onChange={(e) => setFocalZoneY(parseFloat(e.target.value))}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Active Paragraph Highlight */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-300 block">Speaking Highlight Style</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'gold-glow', label: 'Gold Glow', desc: 'Warm amber spotlight' },
                    { id: 'luminescent', label: 'Bright White', desc: '100% Luminescence' },
                    { id: 'uniform', label: 'Uniform Roll', desc: 'Classic movie roll' }
                  ].map(h => (
                    <button
                      key={h.id}
                      onClick={() => setHighlightStyle(h.id)}
                      className={`p-2 rounded-xl border text-left transition ${
                        highlightStyle === h.id
                          ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <p className="text-xs font-bold">{h.label}</p>
                      <p className="text-[10px] text-slate-500">{h.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: Story Text Input & Optional Title */}
          {activeTab === 'text' && (
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              
              {/* Optional Title Toggle (Default OFF, so no 'New Text Document' appears) */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="flex items-center space-x-2 text-xs font-semibold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showTitle}
                      onChange={(e) => setShowTitle(e.target.checked)}
                      className="rounded bg-slate-900 border-slate-700 text-amber-500 focus:ring-0"
                    />
                    <span>Show Story Title at Beginning (Optional)</span>
                  </label>
                  <span className="text-[10px] text-slate-500">Default: Off</span>
                </div>

                {showTitle && (
                  <input
                    type="text"
                    value={storyTitle}
                    onChange={(e) => setStoryTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 font-sinhala focus:outline-none focus:border-amber-500"
                    placeholder="කතාවේ නම ඇතුළත් කරන්න (හිස්ව තැබුවහොත් නොපෙනේ)..."
                  />
                )}
              </div>

              {/* Story Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    Full Sinhala Story Text ({paragraphs.length} paragraphs)
                  </label>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="text-xs text-amber-400 hover:text-amber-300 flex items-center space-x-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload .txt File</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt"
                    onChange={handleStoryFileUpload}
                    className="hidden"
                  />
                </div>
                <textarea
                  rows={8}
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-sinhala leading-relaxed focus:outline-none focus:border-amber-500 resize-y"
                  placeholder="මෙහි ඔබගේ සම්පූර්ණ සිංහල කතාව ඇතුළත් කරන්න..."
                />
              </div>

              {/* Preloaded Samples */}
              <div className="pt-2 border-t border-slate-800">
                <label className="text-xs font-semibold text-slate-400 block mb-1.5">Load Authentic Sample Story</label>
                <div className="grid grid-cols-2 gap-2">
                  {samples.slice(0, 4).map(s => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setStoryText(s.text);
                        setShowTitle(false);
                        setNotice(`Loaded sample "${s.title}"`);
                        setTimeout(() => setNotice(''), 3000);
                      }}
                      className="p-2 rounded-xl bg-slate-950 border border-slate-800/80 hover:border-amber-500/50 text-left transition"
                    >
                      <p className="text-xs font-bold text-slate-200 truncate">{s.title}</p>
                      <p className="text-[10px] text-amber-400/80 font-sinhala">{s.genre}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Canvas Preview & Video Transport */}
        <div className="lg:col-span-7 space-y-4">
          
          {/* Canvas Preview Container */}
          <div className="relative rounded-2xl bg-black border border-slate-800 shadow-2xl overflow-hidden flex items-center justify-center min-h-[460px] max-h-[620px]">
            
            {/* The Actual Rendering Canvas */}
            <canvas
              ref={canvasRef}
              className={`max-w-full max-h-[580px] object-contain transition-all ${
                aspectRatio === '9:16' ? 'aspect-[9/16]' : aspectRatio === '1:1' ? 'aspect-square' : 'aspect-video'
              }`}
            />

            {/* Speaking Now Floating HUD */}
            {activeParaIndex >= 0 && activeParaIndex < paragraphs.length && (
              <div className="absolute top-4 left-4 z-20 px-3.5 py-1.5 rounded-full bg-slate-950/80 backdrop-blur-md border border-amber-500/40 text-[11px] font-sinhala text-amber-300 flex items-center space-x-2 shadow-xl animate-in fade-in">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                <span className="font-semibold">කථනය: ඡේදය {activeParaIndex + 1} / {paragraphs.length}</span>
              </div>
            )}

            {/* Video Background Badge */}
            {backgroundType === 'video' && bgVideoUrl && (
              <div className="absolute top-4 right-4 z-20 px-3 py-1 rounded-full bg-indigo-950/80 backdrop-blur-md border border-indigo-500/40 text-[11px] font-mono text-indigo-300 flex items-center space-x-1.5">
                <Video className="w-3.5 h-3.5 text-indigo-400" />
                <span>Video BG Synced</span>
              </div>
            )}

            {/* Exporting Progress Screen Overlay */}
            {isExporting && (
              <div className="absolute inset-0 z-30 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center shadow-2xl animate-pulse">
                  <Film className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-100">Rendering Full Story MP4 Video</h3>
                  <p className="text-xs text-slate-400 mt-1">{exportStatusText}</p>
                </div>

                <div className="w-72 max-w-full bg-slate-800 rounded-full h-3 overflow-hidden p-0.5 border border-slate-700">
                  <div
                    className="bg-gradient-to-r from-amber-500 via-rose-500 to-indigo-600 h-full rounded-full transition-all duration-200"
                    style={{ width: `${exportProgress}%` }}
                  />
                </div>
                <span className="text-xs font-mono font-bold text-amber-300">{exportProgress}% Completed</span>
              </div>
            )}
          </div>

          {/* Interactive Player Transport Bar */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-3">
            
            {/* Scrubber Timeline Slider */}
            <div className="space-y-1">
              <input
                type="range"
                min="0"
                max={audioDuration || 60}
                step="0.05"
                value={currentTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                className="w-full accent-amber-500 h-2 bg-slate-950 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 px-1">
                <span>{formatTime(currentTime)}</span>
                <span className="text-amber-400">Continuous Vertical Scroll 60 FPS</span>
                <span>{formatTime(audioDuration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="flex items-center justify-between pt-1">
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleRestart}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                  title="Replay from Beginning"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  onClick={togglePlay}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 hover:from-amber-400 hover:to-rose-500 text-white font-bold text-xs flex items-center space-x-2 shadow-lg shadow-rose-950/40 transition cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pause Preview</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-white" />
                      <span>Play Live Preview</span>
                    </>
                  )}
                </button>
              </div>

              {/* Speed Buttons */}
              <div className="flex items-center space-x-1.5 text-xs">
                <span className="text-slate-500 text-[11px] mr-1">Speed:</span>
                {[0.75, 1.0, 1.25, 1.5].map(s => (
                  <button
                    key={s}
                    onClick={() => handleSpeedChange(s)}
                    className={`px-2 py-1 rounded-lg font-mono text-[11px] transition ${
                      playbackRate === s
                        ? 'bg-amber-500 text-black font-bold'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              {/* Export Button Shortcut */}
              <button
                onClick={handleExportVideo}
                disabled={isExporting}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center space-x-1.5 shadow transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export MP4</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Hidden Audio Element for playback synchronization */}
      <audio
        ref={audioRef}
        src={audioUrl}
        onLoadedMetadata={handleAudioLoadedMetadata}
        onEnded={() => {
          setIsPlaying(false);
          if (bgVideoRef.current) bgVideoRef.current.pause();
        }}
        preload="auto"
      />

      {/* Hidden Video Element for background video rendering */}
      {bgVideoUrl && (
        <video
          ref={bgVideoRef}
          src={bgVideoUrl}
          loop
          muted
          playsInline
          preload="auto"
          className="hidden"
        />
      )}
    </div>
  );
}
