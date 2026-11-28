import React from 'react';
import { Sliders, Volume2, User, Gauge, Sparkles } from 'lucide-react';

export default function AudioSettings({
  narratorGender,
  setNarratorGender,
  singleVoice,
  setSingleVoice,
  femaleVoiceId,
  setFemaleVoiceId,
  maleVoiceId,
  setMaleVoiceId,
  voices = [],
  speed,
  setSpeed,
  intensityMode,
  setIntensityMode,
  modelId,
  setModelId
}) {
  const femaleVoices = voices.filter(v => v.gender === 'female');
  const maleVoices = voices.filter(v => v.gender === 'male');

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center space-x-2 text-sm font-semibold uppercase tracking-wider text-slate-300">
          <Sliders className="w-4 h-4 text-rose-400" />
          <span>ElevenLabs Realistic Voice & Emotion Controls</span>
        </div>
        <span className="text-[11px] text-cyan-400 flex items-center space-x-1 font-mono">
          <Sparkles className="w-3 h-3" />
          <span>eleven_multilingual_v2</span>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        
        {/* 1. Main Narrator Gender & Mode */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300 flex items-center space-x-1.5">
            <User className="w-3.5 h-3.5 text-rose-400" />
            <span>Main Narrator:</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNarratorGender('female')}
              className={`py-2 px-3 rounded-lg text-xs font-medium border flex items-center justify-center space-x-1.5 transition ${
                narratorGender === 'female'
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
              }`}
            >
              <span>👩 Female Narrator</span>
            </button>
            <button
              type="button"
              onClick={() => setNarratorGender('male')}
              className={`py-2 px-3 rounded-lg text-xs font-medium border flex items-center justify-center space-x-1.5 transition ${
                narratorGender === 'male'
                  ? 'bg-blue-500/20 text-blue-300 border-blue-500 shadow-sm'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
              }`}
            >
              <span>👨 Male Narrator</span>
            </button>
          </div>

          <div className="pt-1">
            <label className="flex items-center space-x-2 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={singleVoice}
                onChange={(e) => setSingleVoice(e.target.checked)}
                className="rounded bg-slate-800 border-slate-700 text-rose-600 focus:ring-rose-500 focus:ring-offset-slate-900"
              />
              <span>Single voice only (No character switching)</span>
            </label>
          </div>
        </div>

        {/* 2. Female Character Voice Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300 flex items-center space-x-1.5">
            <span>👩 Female Voice (Rachel, Bella, etc.):</span>
          </label>
          <select
            value={femaleVoiceId}
            onChange={(e) => setFemaleVoiceId(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            {(femaleVoices.length > 0 ? femaleVoices : voices).map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 leading-tight">
            Used for female narrative and dialogues (ඇය, නිර්මලා, අම්මා).
          </p>
        </div>

        {/* 3. Male Character Voice Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-slate-300 flex items-center space-x-1.5">
            <span>👨 Male Voice (Adam, Antoni, etc.):</span>
          </label>
          <select
            value={maleVoiceId}
            onChange={(e) => setMaleVoiceId(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            {(maleVoices.length > 0 ? maleVoices : voices).map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-400 leading-tight">
            Used for male narrative and dialogues (ඔහු, කසුන්, තාත්තා).
          </p>
        </div>

        {/* 4. Emotion Intensity & Reading Speed */}
        <div className="space-y-3">
          <div>
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span className="flex items-center space-x-1">
                <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                <span>Reading Speed:</span>
              </span>
              <span className="text-slate-400 font-mono">{speed.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min="0.75"
              max="1.3"
              step="0.05"
              value={speed}
              onChange={(e) => setSpeed(parseFloat(e.target.value))}
              className="w-full accent-rose-500 bg-slate-800 h-1.5 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-300 flex items-center space-x-1 mb-1">
              <Volume2 className="w-3.5 h-3.5 text-rose-400" />
              <span>Emotional Style Dynamic:</span>
            </label>
            <div className="grid grid-cols-3 gap-1">
              {['subtle', 'normal', 'dramatic'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setIntensityMode(mode)}
                  className={`py-1.5 text-[10px] font-medium rounded-lg capitalize border transition ${
                    intensityMode === mode
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/60 font-semibold shadow-sm'
                      : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
