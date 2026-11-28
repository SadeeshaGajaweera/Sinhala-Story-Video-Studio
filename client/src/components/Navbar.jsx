import React from 'react';
import { Mic2, History, Sparkles, Key, CheckCircle2, AlertCircle, Film } from 'lucide-react';

export default function Navbar({
  health,
  onOpenHistory,
  historyCount = 0,
  onOpenApiKeys,
  userKeys,
  activeMode = 'scroller',
  onModeChange
}) {
  const elevenReady = health?.providers?.elevenlabs || Boolean(userKeys?.elevenKey);
  const geminiReady = health?.providers?.gemini || Boolean(userKeys?.geminiKey);

  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Brand & Title */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 via-amber-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-rose-950/40">
            {activeMode === 'scroller' ? <Film className="w-5 h-5 text-white" /> : <Mic2 className="w-5 h-5 text-white" />}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-bold text-base sm:text-lg text-slate-100 tracking-tight">
                Sinhala Story Video Studio
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-semibold uppercase">
                Continuous Roll
              </span>
            </div>
            <p className="text-xs text-slate-400 font-sinhala">සිංහල කතා වීඩියෝ හා හඬ මැදිරිය</p>
          </div>
        </div>

        {/* Center Mode Switcher Tabs */}
        <div className="hidden md:flex items-center rounded-xl bg-slate-950 p-1 border border-slate-800">
          <button
            onClick={() => onModeChange && onModeChange('scroller')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              activeMode === 'scroller'
                ? 'bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Story Video Scroller</span>
          </button>

          <button
            onClick={() => onModeChange && onModeChange('voice')}
            className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              activeMode === 'voice'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mic2 className="w-3.5 h-3.5" />
            <span>Voice TTS Studio</span>
          </button>
        </div>

        {/* Right side: API Keys, Status and History */}
        <div className="flex items-center space-x-2.5">
          
          {/* Prominent API Keys Config Button */}
          <button
            onClick={onOpenApiKeys}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              elevenReady && geminiReady
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-200 border-amber-500/40 hover:from-amber-500/30 hover:to-rose-500/30 animate-pulse'
            }`}
            title="Connect Gemini and ElevenLabs Keys"
          >
            <Key className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{elevenReady && geminiReady ? 'Keys Connected' : '🔑 API Keys'}</span>
          </button>

          {/* History Button */}
          <button
            onClick={onOpenHistory}
            className="flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition"
          >
            <History className="w-4 h-4 text-slate-400" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center font-bold">
                {historyCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Mode Switcher Bar */}
      <div className="md:hidden flex border-t border-slate-800 bg-slate-950 p-1">
        <button
          onClick={() => onModeChange && onModeChange('scroller')}
          className={`flex-1 flex items-center justify-center space-x-1.5 py-2 text-xs font-bold rounded-lg transition ${
            activeMode === 'scroller' ? 'bg-amber-500 text-black' : 'text-slate-400'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          <span>Video Scroller</span>
        </button>
        <button
          onClick={() => onModeChange && onModeChange('voice')}
          className={`flex-1 flex items-center justify-center space-x-1.5 py-2 text-xs font-bold rounded-lg transition ${
            activeMode === 'voice' ? 'bg-indigo-600 text-white' : 'text-slate-400'
          }`}
        >
          <Mic2 className="w-3.5 h-3.5" />
          <span>Voice Studio</span>
        </button>
      </div>
    </header>
  );
}
