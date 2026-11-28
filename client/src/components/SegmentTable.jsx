import React, { useState } from 'react';
import { Play, Pause, RefreshCw, Volume2, Sparkles, User, Check, Layers } from 'lucide-react';

const EMOTIONS = [
  { value: 'neutral', label: 'Neutral (සාමාන්‍ය)', color: 'bg-slate-700 text-slate-200 border-slate-600' },
  { value: 'romantic', label: 'Romantic (ආදරණීය)', color: 'bg-rose-900/60 text-rose-200 border-rose-700/60' },
  { value: 'tender', label: 'Tender (මුදු)', color: 'bg-pink-900/50 text-pink-200 border-pink-700/60' },
  { value: 'sad', label: 'Sad (දුක්බර)', color: 'bg-blue-900/50 text-blue-200 border-blue-700/60' },
  { value: 'crying', label: 'Crying (හැඬුම්බර)', color: 'bg-indigo-900/50 text-indigo-200 border-indigo-700/60' },
  { value: 'happy', label: 'Happy (සතුටු)', color: 'bg-emerald-900/50 text-emerald-200 border-emerald-700/60' },
  { value: 'excited', label: 'Excited (උද්‍යෝගිමත්)', color: 'bg-amber-900/50 text-amber-200 border-amber-700/60' },
  { value: 'fearful', label: 'Fearful (බියකරු)', color: 'bg-purple-900/50 text-purple-200 border-purple-700/60' },
  { value: 'tense', label: 'Tense (ආතතිජනක)', color: 'bg-orange-900/50 text-orange-200 border-orange-700/60' },
  { value: 'whisper', label: 'Whisper (රහසින්)', color: 'bg-teal-900/50 text-teal-200 border-teal-700/60' },
  { value: 'angry', label: 'Angry (කෝපාවිෂ්ට)', color: 'bg-red-950 text-red-300 border-red-800' }
];

export default function SegmentTable({
  segments,
  setSegments,
  onPreviewSegment,
  playingSegmentId,
  onPreviewFirstThree,
  previewingThree,
  onGenerateFullStory,
  generatingFull,
  progress
}) {
  const [activeTab, setActiveTab] = useState('all'); // all | dialogue | narration

  const updateSegment = (id, field, value) => {
    setSegments(prev =>
      prev.map(s => (s.id === id ? { ...s, [field]: value } : s))
    );
  };

  const filteredSegments = segments.filter(s => {
    if (activeTab === 'dialogue') return s.type === 'dialogue';
    if (activeTab === 'narration') return s.type === 'narration';
    return true;
  });

  if (!segments || segments.length === 0) {
    return null;
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
      {/* Header with actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <Layers className="w-5 h-5 text-rose-400" />
            <h3 className="text-base font-semibold text-slate-100">
              Story Segment Timeline & Emotion Editor
            </h3>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium border border-slate-700">
              {segments.length} Segments
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 font-sinhala">
            කථකයා, කතා කරන චරිතයේ ස්ත්‍රී/පුරුෂභාවය සහ හැඟීම (Emotion) අවශ්‍ය නම් මෙහිදී වෙනස් කළ හැකිය.
          </p>
        </div>

        {/* Global actions: Preview First 3 & Generate Full Story */}
        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={onPreviewFirstThree}
            disabled={previewingThree || generatingFull}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition disabled:opacity-50"
          >
            {previewingThree ? (
              <div className="w-3.5 h-3.5 border-2 border-slate-300 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 text-rose-400" />
            )}
            <span>Preview First 3 Segments</span>
          </button>

          <button
            type="button"
            onClick={onGenerateFullStory}
            disabled={generatingFull || previewingThree}
            className="flex-1 sm:flex-initial flex items-center justify-center space-x-2 px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-semibold shadow-lg shadow-emerald-950/40 transition disabled:opacity-50 cursor-pointer"
          >
            {generatingFull ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>Generating Full MP3 ({progress || 0}%)...</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4" />
                <span>Generate Full Story Audio</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center space-x-2 text-xs">
        <span className="text-slate-400 mr-1">Filter:</span>
        <button
          onClick={() => setActiveTab('all')}
          className={`px-3 py-1 rounded-lg border transition ${
            activeTab === 'all'
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-medium'
              : 'bg-slate-800/80 text-slate-400 border-slate-800 hover:bg-slate-800'
          }`}
        >
          All ({segments.length})
        </button>
        <button
          onClick={() => setActiveTab('dialogue')}
          className={`px-3 py-1 rounded-lg border transition ${
            activeTab === 'dialogue'
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-medium'
              : 'bg-slate-800/80 text-slate-400 border-slate-800 hover:bg-slate-800'
          }`}
        >
          Dialogues ({segments.filter(s => s.type === 'dialogue').length})
        </button>
        <button
          onClick={() => setActiveTab('narration')}
          className={`px-3 py-1 rounded-lg border transition ${
            activeTab === 'narration'
              ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 font-medium'
              : 'bg-slate-800/80 text-slate-400 border-slate-800 hover:bg-slate-800'
          }`}
        >
          Narration ({segments.filter(s => s.type === 'narration').length})
        </button>
      </div>

      {/* Progress Bar when generating */}
      {generatingFull && (
        <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
          <div
            className="bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 h-2 transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Segments Table / List */}
      <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
        {filteredSegments.map((segment, index) => {
          const isPlaying = playingSegmentId === segment.id;
          const currentEmotion = EMOTIONS.find(e => e.value === segment.emotion) || EMOTIONS[0];

          return (
            <div
              key={segment.id}
              className={`p-3.5 rounded-xl border transition-all ${
                isPlaying
                  ? 'bg-rose-950/30 border-rose-500/50 shadow-md ring-1 ring-rose-500/30'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                
                {/* Left: Index, Play button, and Text */}
                <div className="flex items-start space-x-3 flex-1 min-w-0">
                  <span className="text-xs font-mono text-slate-400 mt-1 w-6 shrink-0">
                    #{index + 1}
                  </span>

                  <button
                    type="button"
                    onClick={() => onPreviewSegment(segment)}
                    className={`mt-0.5 w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition ${
                      isPlaying
                        ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                        : 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 border-slate-700'
                    }`}
                    title="Play Preview of this segment"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>

                  <div className="flex-1">
                    <p className="sinhala-text text-sm sm:text-base text-slate-100 font-medium leading-relaxed">
                      {segment.text}
                    </p>
                  </div>
                </div>

                {/* Right: Controls (Speaker, Emotion, Intensity, Pause) */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 w-full md:w-auto justify-end pt-2 md:pt-0 border-t md:border-t-0 border-slate-800">
                  
                  {/* Speaker Gender Selector */}
                  <div className="flex items-center space-x-1">
                    <select
                      value={segment.speaker_gender}
                      onChange={(e) => updateSegment(segment.id, 'speaker_gender', e.target.value)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium focus:outline-none focus:ring-1 focus:ring-rose-500 ${
                        segment.speaker_gender === 'female'
                          ? 'bg-rose-950/50 text-rose-300 border-rose-800/80'
                          : segment.speaker_gender === 'male'
                          ? 'bg-blue-950/50 text-blue-300 border-blue-800/80'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      <option value="narrator">🎙️ Narrator</option>
                      <option value="female">👩 Female (Thilini)</option>
                      <option value="male">👨 Male (Sameera)</option>
                    </select>
                  </div>

                  {/* Emotion Selector with color badge */}
                  <div>
                    <select
                      value={segment.emotion}
                      onChange={(e) => updateSegment(segment.id, 'emotion', e.target.value)}
                      className={`text-xs px-2.5 py-1 rounded-lg border font-medium focus:outline-none focus:ring-1 focus:ring-rose-500 ${currentEmotion.color}`}
                    >
                      {EMOTIONS.map(emo => (
                        <option key={emo.value} value={emo.value} className="bg-slate-900 text-slate-100">
                          {emo.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Intensity Rating (1 - 5) */}
                  <div className="flex items-center space-x-1 bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-700" title="Emotion Intensity (1-5)">
                    <span className="text-[10px] text-slate-400">Int:</span>
                    <select
                      value={segment.intensity}
                      onChange={(e) => updateSegment(segment.id, 'intensity', parseInt(e.target.value, 10))}
                      className="bg-transparent text-xs text-amber-300 font-bold focus:outline-none cursor-pointer"
                    >
                      {[1, 2, 3, 4, 5].map(v => (
                        <option key={v} value={v} className="bg-slate-900 text-slate-100">
                          {v}★
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Pause Duration */}
                  <div className="flex items-center space-x-1 bg-slate-800/80 px-2 py-1 rounded-lg border border-slate-700" title="Pause after segment in milliseconds">
                    <span className="text-[10px] text-slate-400">Pause:</span>
                    <input
                      type="number"
                      min="100"
                      max="2000"
                      step="50"
                      value={segment.pause_after_ms}
                      onChange={(e) => updateSegment(segment.id, 'pause_after_ms', parseInt(e.target.value, 10) || 300)}
                      className="w-14 bg-transparent text-xs text-slate-200 font-mono focus:outline-none"
                    />
                    <span className="text-[10px] text-slate-400">ms</span>
                  </div>

                </div>

              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
