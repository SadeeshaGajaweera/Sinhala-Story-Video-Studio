import React from 'react';
import { X, Play, Download, Clock, Music, Trash2, CheckCircle2 } from 'lucide-react';

export default function HistoryDrawer({ isOpen, onClose, history = [], onPlayItem, onDeleteItem, onClearAll }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-sm flex justify-end">
      <div className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        
        {/* Header (Like Suno Library) */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-rose-400" />
            <div>
              <h3 className="text-base font-bold text-slate-100">Story Library (History)</h3>
              <p className="text-[11px] text-slate-400">Manage and download your generated Sinhala MP3s</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            {history.length > 0 && (
              <button
                onClick={() => {
                  if (window.confirm('Are you sure you want to delete all generated story audio files?')) {
                    onClearAll();
                  }
                }}
                className="text-xs text-rose-400 hover:text-rose-300 px-2.5 py-1 rounded-lg border border-rose-500/20 hover:bg-rose-500/10 transition"
                title="Clear all history and files"
              >
                Clear All
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {history.length === 0 ? (
            <div className="text-center py-16 text-slate-500 space-y-2">
              <Music className="w-10 h-10 mx-auto opacity-30 text-rose-400" />
              <p className="text-sm text-slate-300 font-medium">Your library is empty</p>
              <p className="text-xs text-slate-500">Generated story MP3 audio tracks will appear here.</p>
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 transition space-y-3 shadow-md group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-slate-200 font-sinhala leading-snug truncate">
                      {item.title}
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>

                  {/* Delete Button (Suno style) */}
                  <button
                    onClick={() => {
                      if (window.confirm(`Delete "${item.title}"? This will delete the MP3 file.`)) {
                        onDeleteItem(item.id);
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0"
                    title="Delete track"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 border-t border-slate-900 pt-2">
                  <span className="font-mono">{item.segmentCount} segments</span>
                  <span className="font-mono">{(item.sizeBytes / 1024).toFixed(0)} KB • MP3</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                    ElevenLabs
                  </span>
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <button
                    onClick={() => {
                      onPlayItem(item);
                      onClose();
                    }}
                    className="flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white text-xs font-semibold shadow-md transition"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Play Story</span>
                  </button>

                  <a
                    href={item.audioUrl}
                    download={item.fileName || 'sinhala_story.mp3'}
                    className="flex items-center justify-center p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                    title="Download MP3"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))
          )}
        </div>

      </div>
    </div>
  );
}
