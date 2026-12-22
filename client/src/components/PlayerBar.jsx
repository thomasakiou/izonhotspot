import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Volume2,
  VolumeX,
  Heart,
  Download,
  ListMusic,
  Share2,
} from 'lucide-react';
import { formatDuration } from '../api';

export default function PlayerBar({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  muted,
  shuffle,
  repeat,
  isLiked,
  showQueue,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onToggleRepeat,
  onToggleLike,
  onOpenDownload,
  onOpenShare,
  onToggleQueue,
}) {
  if (!currentTrack) {
    return (
      <footer className="h-20 bg-[#0d131a]/95 backdrop-blur-xl border-t border-white/10 px-4 md:px-6 flex items-center justify-between text-slate-400 text-sm">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
            <ListMusic className="w-5 h-5 text-emerald-400/70" />
          </div>
          <div>
            <p className="font-medium text-slate-200">Select any Izon track to start listening</p>
            <p className="text-xs text-slate-400">Stream in Hi-Fi or download in MP3, WAV, FLAC, OGG & M4A</p>
          </div>
        </div>
      </footer>
    );
  }

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer className="h-22 bg-[#0b1016]/95 backdrop-blur-2xl border-t border-white/10 px-3 md:px-6 flex items-center justify-between gap-4 z-40">
      {/* Left: Track Info */}
      <div className="flex items-center gap-3 min-w-0 w-1/3 max-w-xs">
        <div className="relative w-13 h-13 rounded-lg overflow-hidden shrink-0 border border-white/10 shadow-lg">
          <img
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="w-full h-full object-cover"
          />
          {isPlaying && (
            <div className="absolute inset-0 bg-black/35 flex items-end justify-center gap-0.5 p-2">
              <span className="w-1 bg-emerald-400 rounded-full eq-bar-1" />
              <span className="w-1 bg-amber-400 rounded-full eq-bar-2" />
              <span className="w-1 bg-emerald-400 rounded-full eq-bar-3" />
              <span className="w-1 bg-amber-400 rounded-full eq-bar-4" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-sm text-white truncate">{currentTrack.title}</p>
          </div>
          <p className="text-xs text-slate-400 truncate">
            {currentTrack.artist} • <span className="text-emerald-400">{currentTrack.genre}</span>
          </p>
        </div>
        <button
          onClick={() => onToggleLike(currentTrack.id)}
          title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          className={`p-1.5 rounded-full transition cursor-pointer ${
            isLiked ? 'text-rose-500 hover:text-rose-400' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Center: Playback Controls & Seek Bar */}
      <div className="flex flex-col items-center gap-1.5 flex-1 max-w-xl">
        <div className="flex items-center gap-4">
          <button
            onClick={onToggleShuffle}
            title="Shuffle"
            className={`p-1.5 rounded-full transition cursor-pointer ${
              shuffle ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button
            onClick={onPrev}
            title="Previous"
            className="p-1.5 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>
          <button
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/25 transition transform hover:scale-105 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
          </button>
          <button
            onClick={onNext}
            title="Next"
            className="p-1.5 text-slate-300 hover:text-white transition cursor-pointer"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>
          <button
            onClick={onToggleRepeat}
            title={`Repeat: ${repeat}`}
            className={`p-1.5 rounded-full transition relative cursor-pointer ${
              repeat !== 'off' ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Repeat className="w-4 h-4" />
            {repeat === 'one' && (
              <span className="absolute -top-0.5 -right-0.5 text-[9px] font-bold bg-emerald-500 text-slate-950 w-3.5 h-3.5 rounded-full flex items-center justify-center">
                1
              </span>
            )}
          </button>
        </div>

        <div className="w-full flex items-center gap-2.5 text-[11px] text-slate-400 font-mono">
          <span className="w-9 text-right">{formatDuration(currentTime)}</span>
          <div className="relative flex-1 h-1.5 bg-white/10 rounded-full group cursor-pointer">
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-amber-400 rounded-full pointer-events-none"
              style={{ width: `${progress}%` }}
            />
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek audio position"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          <span className="w-9">{formatDuration(duration)}</span>
        </div>
      </div>

      {/* Right: Share, Download, Queue & Volume */}
      <div className="hidden sm:flex items-center justify-end gap-2 w-1/3 max-w-xs">
        <button
          onClick={() => onOpenShare?.(currentTrack)}
          title="Share Track"
          className="p-2 rounded-full text-slate-400 hover:text-emerald-300 hover:bg-white/10 transition cursor-pointer"
        >
          <Share2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => onOpenDownload(currentTrack)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Download
        </button>

        <button
          onClick={onToggleQueue}
          title="Up Next Queue"
          className={`p-2 rounded-full transition cursor-pointer ${
            showQueue ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
          }`}
        >
          <ListMusic className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 w-24">
          <button
            onClick={onToggleMute}
            title={muted ? 'Unmute' : 'Mute'}
            className="text-slate-400 hover:text-white transition cursor-pointer"
          >
            {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={muted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Volume"
            className="w-full accent-emerald-500 cursor-pointer h-1"
          />
        </div>
      </div>
    </footer>
  );
}
