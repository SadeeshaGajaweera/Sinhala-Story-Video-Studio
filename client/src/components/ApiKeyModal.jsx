import React, { useState, useEffect } from 'react';
import { Key, X, CheckCircle2, AlertCircle, ExternalLink, Eye, EyeOff, Sparkles, Volume2 } from 'lucide-react';

export default function ApiKeyModal({ isOpen, onClose, onSaveKeys, currentKeys, serverSettings, onRefreshHealth }) {
  const [geminiKey, setGeminiKey] = useState(currentKeys.geminiKey || '');
  const [elevenKey, setElevenKey] = useState(currentKeys.elevenKey || '');

  const [showGemini, setShowGemini] = useState(false);
  const [showEleven, setShowEleven] = useState(false);

  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiStatus, setGeminiStatus] = useState(null);

  const [testingEleven, setTestingEleven] = useState(false);
  const [elevenStatus, setElevenStatus] = useState(null);

  const [saveToServer, setSaveToServer] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (serverSettings) {
      if (!geminiKey && serverSettings.geminiConfigured) setGeminiKey(serverSettings.geminiMasked || '');
      if (!elevenKey && serverSettings.elevenConfigured) setElevenKey(serverSettings.elevenMasked || '');
    }
  }, [serverSettings]);

  if (!isOpen) return null;

  const testKey = async (service) => {
    const keyVal = service === 'gemini' ? geminiKey : elevenKey;
    if (!keyVal || keyVal.includes('•••')) {
      alert('Please enter a new or unmasked API key to test.');
      return;
    }

    if (service === 'gemini') {
      setTestingGemini(true);
      setGeminiStatus(null);
    } else {
      setTestingEleven(true);
      setElevenStatus(null);
    }

    try {
      const res = await fetch('/api/test-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service, key: keyVal })
      });
      const data = await res.json();
      if (service === 'gemini') setGeminiStatus(data);
      if (service === 'elevenlabs') setElevenStatus(data);
    } catch (err) {
      const errObj = { valid: false, error: err.message };
      if (service === 'gemini') setGeminiStatus(errObj);
      if (service === 'elevenlabs') setElevenStatus(errObj);
    } finally {
      setTestingGemini(false);
      setTestingEleven(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);

    const keysToStore = {
      geminiKey: geminiKey.includes('•••') ? currentKeys.geminiKey : geminiKey,
      elevenKey: elevenKey.includes('•••') ? currentKeys.elevenKey : elevenKey
    };

    onSaveKeys(keysToStore);

    if (saveToServer) {
      try {
        await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(keysToStore)
        });
      } catch (err) {
        console.warn('Could not save to server settings:', err);
      }
    }

    if (onRefreshHealth) onRefreshHealth();
    setSaving(false);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-slate-900 via-rose-950/40 to-slate-900">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
                <span>Connect API Keys (Gemini + ElevenLabs)</span>
              </h3>
              <p className="text-xs text-slate-400 font-sinhala">සිංහල කතා හැඟීම්බරව කියවීම සඳහා Keys දෙක සම්බන්ධ කරන්න.</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-slate-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-5">
          
          {/* 1. Gemini API Key */}
          <div className="space-y-1.5 p-4 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>1. Google Gemini API Key</span>
                <span className="text-[10px] text-cyan-400 font-normal">(Free)</span>
              </label>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center space-x-1"
              >
                <span>Get Free Key</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-[11px] text-slate-400 font-sinhala">
              කතාවේ කොටස්, චරිත (ගැහැණු/පිරිමි) සහ හැඟීම් (Romantic, Sad ආදී) හඳුනාගැනීම සඳහා.
            </p>

            <div className="flex space-x-2 pt-1">
              <div className="relative flex-1">
                <input
                  type={showGemini ? 'text' : 'password'}
                  value={geminiKey}
                  onChange={(e) => {
                    setGeminiKey(e.target.value);
                    setGeminiStatus(null);
                  }}
                  placeholder="AIzaSy..."
                  className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 pr-9 focus:outline-none focus:ring-1 focus:ring-rose-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowGemini(!showGemini)}
                  className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300"
                >
                  {showGemini ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              <button
                type="button"
                onClick={() => testKey('gemini')}
                disabled={testingGemini || !geminiKey}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 disabled:opacity-50 transition shrink-0"
              >
                {testingGemini ? 'Testing...' : 'Test'}
              </button>
            </div>

            {geminiStatus && (
              <p className={`text-[11px] flex items-center space-x-1 pt-1 ${geminiStatus.valid ? 'text-emerald-400' : 'text-rose-400'}`}>
                {geminiStatus.valid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                <span>{geminiStatus.valid ? 'Gemini AI is connected and ready!' : `Error: ${geminiStatus.error}`}</span>
              </p>
            )}
          </div>

          {/* 2. ElevenLabs API Key */}
          <div className="space-y-1.5 p-4 rounded-xl bg-slate-950/70 border border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
                <Volume2 className="w-3.5 h-3.5 text-rose-400" />
                <span>2. ElevenLabs API Key</span>
                <span className="text-[10px] text-rose-400 font-normal">(Realistic Voice Engine)</span>
              </label>
              <a
                href="https://elevenlabs.io"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center space-x-1"
              >
                <span>ElevenLabs Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-[11px] text-slate-400 font-sinhala">
              අතිශය යථාර්ථවාදී, හැඟීම්බර කටහඬවල් (Rachel, Adam, Bella ආදී) ලබාගැනීමට.
            </p>

            <div className="flex space-x-2 pt-1">
              <div className="relative flex-1">
                <input
                  type={showEleven ? 'text' : 'password'}
                  value={elevenKey}
                  onChange={(e) => {
                    setElevenKey(e.target.value);
                    setElevenStatus(null);
                  }}
                  placeholder="xi-api-key..."
                  className="w-full bg-slate-900 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 pr-9 focus:outline-none focus:ring-1 focus:ring-rose-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowEleven(!showEleven)}
                  className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300"
                >
                  {showEleven ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>

              <button
                type="button"
                onClick={() => testKey('elevenlabs')}
                disabled={testingEleven || !elevenKey}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 disabled:opacity-50 transition shrink-0"
              >
                {testingEleven ? 'Testing...' : 'Test'}
              </button>
            </div>

            {elevenStatus && (
              <p className={`text-[11px] flex items-center space-x-1 pt-1 ${elevenStatus.valid ? 'text-emerald-400' : 'text-rose-400'}`}>
                {elevenStatus.valid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                <span>{elevenStatus.valid ? `Connected! Remaining: ${elevenStatus.charactersRemaining?.toLocaleString()} chars (${elevenStatus.subscription} tier)` : `Error: ${elevenStatus.error}`}</span>
              </p>
            )}
          </div>

          {/* Hosting Note & Checkbox */}
          <div className="pt-1 border-t border-slate-800">
            <label className="flex items-center space-x-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveToServer}
                onChange={(e) => setSaveToServer(e.target.checked)}
                className="rounded bg-slate-800 border-slate-700 text-rose-600 focus:ring-rose-500"
              />
              <span>Save permanently to server configuration (.env)</span>
            </label>
            <p className="text-[11px] text-slate-500 mt-1">
              Keys are also saved securely in your browser's local storage for instant access.
            </p>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-5 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-200 px-3 py-2 rounded-lg hover:bg-slate-800 transition"
          >
            Skip for now (Try Offline Preview)
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white text-xs font-semibold shadow-lg shadow-rose-950/50 transition cursor-pointer"
          >
            {saving ? (
              <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : saveSuccess ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>Connected & Saved!</span>
              </>
            ) : (
              <span>Save & Connect Studio</span>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
