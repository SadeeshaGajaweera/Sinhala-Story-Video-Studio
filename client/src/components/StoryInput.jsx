import React from 'react';
import { Sparkles, FileText, Bookmark, BookOpen, Wand2 } from 'lucide-react';

const STORY_TYPES = [
  { value: 'Auto-detect', label: 'Auto-detect (ස්වයංක්‍රීය)' },
  { value: 'Romantic', label: 'Romantic / ආදර කතා' },
  { value: 'Horror / Wal katha', label: 'Horror / Suspense / Wal katha' },
  { value: 'Sad / Emotional', label: 'Sad / Emotional (සංවේදී)' },
  { value: 'Kids / Keti katha', label: 'Kids / Keti katha (ළමා/කෙටි)' },
  { value: 'Adventure', label: 'Adventure / ත්‍රාසජනක' }
];

export default function StoryInput({
  text,
  setText,
  storyType,
  setStoryType,
  onAnalyze,
  analyzing,
  samples = [],
  onLoadSample
}) {
  const charCount = text.length;
  const maxChars = 10000;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
      {/* Sample presets bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <BookOpen className="w-4 h-4 text-rose-400" />
          <span>Quick Sample Stories:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {samples.map((sample) => (
            <button
              key={sample.id}
              onClick={() => onLoadSample(sample)}
              className="text-xs px-3 py-1 rounded-full bg-slate-800 hover:bg-rose-500/20 hover:text-rose-300 hover:border-rose-500/40 border border-slate-700 text-slate-300 font-sinhala transition flex items-center space-x-1"
            >
              <span>{sample.genre.split('/')[0]}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Story Type and Character Count Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Story Genre:
          </label>
          <select
            value={storyType}
            onChange={(e) => setStoryType(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            {STORY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-400">
          <span className={charCount > maxChars ? 'text-rose-500 font-bold' : ''}>
            {charCount.toLocaleString()}
          </span>{' '}
          / {maxChars.toLocaleString()} characters
        </div>
      </div>

      {/* Main Sinhala Textarea */}
      <div className="relative">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="මෙතැනට ඔබේ සිංහල කතාව ඇතුළත් කරන්න (Paste your Sinhala story here)... ආදර කතා, භීෂණ කතා, කෙටි කතා ආදී ඕනෑම කතාවක් සඳහා හැඟීම් හඳුනාගෙන යථාර්ථවාදී හඬ ජනනය කරනු ලැබේ."
          rows={9}
          className="w-full bg-slate-950/70 border border-slate-800 rounded-xl p-4 text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-rose-500 sinhala-text text-base resize-y transition shadow-inner leading-relaxed"
        />
      </div>

      {/* Primary Action Button */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
        <p className="text-xs text-slate-400 flex items-center space-x-1 font-sinhala">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Gemini AI මඟින් කථකයා සහ චරිත (ස්ත්‍රී/පුරුෂ) හඳුනාගෙන සුදුසු හැඟීම් ලබාදේ.</span>
        </p>

        <button
          onClick={onAnalyze}
          disabled={analyzing || !text.trim() || charCount > maxChars}
          className="w-full sm:w-auto flex items-center justify-center space-x-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white font-medium shadow-lg shadow-rose-900/30 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {analyzing ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Analyzing Emotions...</span>
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4" />
              <span>Analyze & Split Segments</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
