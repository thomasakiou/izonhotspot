import React, { useState } from 'react';
import { Play, Pause, Download, Heart, Plus, Headphones, Sparkles, Share2 } from 'lucide-react';
import { formatDuration, formatNumber } from '../api';

export default function TrackCard({
  track,
  isCurrent,
  isPlaying,
  isLiked,
  playlists,
  onPlay,
  onToggleLike,
  onOpenDownload,
  onOpenShare,
  onAddToPlaylist,
}) {
  const [showPlaylistMenu, setShowPlaylistMenu] = useState(false);

  return (
    <div
      className={`group relative rounded-2xl p-2.5 sm:p-3.5 transition-all duration-200 border ${
        isCurrent
          ? 'bg-emerald-500/10 border-emerald-500/40 shadow-lg shadow-emerald-950/30'
          : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.06] hover:border-white/15'
      }`}
    >
      {/* Cover Art */}
      <div className="relative aspect-square rounded-xl overflow-hidden mb-3 bg-slate-900 shadow-md">
        <img
          src={track.coverUrl}
          alt={track.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        {/* Badges */}
        {track.featured && (
          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold shadow">
              <Sparkles className="w-2.5 h-2.5" /> Featured
            </span>
          </div>
        )}

        {/* Play/Pause Floating Button */}
        <button
          onClick={() => onPlay(track)}
          aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`absolute bottom-2.5 right-2.5 w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center shadow-xl transition-all duration-200 cursor-pointer ${
            isCurrent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0'
          }`}
        >
          {isCurrent && isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>
      </div>

      {/* Track Metadata */}
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <h3
            onClick={() => onOpenDownload(track)}
            className="font-semibold text-sm text-white truncate hover:text-emerald-400 cursor-pointer"
          >
            {track.title}
          </h3>
          <span className="text-[11px] text-slate-400 font-mono shrink-0">
            {formatDuration(track.duration)}
          </span>
        </div>
        <p className="text-xs text-slate-400 truncate mt-0.5">{track.artist}</p>
        <p className="text-[11px] text-emerald-400/90 font-medium mt-1 truncate">{track.genre}</p>
      </div>

      {/* Stats & Actions */}
      <div className="mt-2.5 pt-2.5 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-400">
        <div className="flex items-center gap-2.5 text-[11px]">
          <span className="inline-flex items-center gap-1" title="Plays">
            <Headphones className="w-3 h-3 text-slate-500" />
            {formatNumber(track.plays)}
          </span>
          <span className="inline-flex items-center gap-1" title="Downloads">
            <Download className="w-3 h-3 text-amber-400/80" />
            {formatNumber(track.downloads)}
          </span>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-1 relative w-full sm:w-auto">
          <div className="flex items-center gap-0.5">
            <button
              onClick={() => onToggleLike(track.id)}
              title="Like"
              className={`p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer ${
                isLiked ? 'text-rose-500' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
            </button>

            <button
              onClick={() => onOpenShare?.(track)}
              title="Share to Social Media"
              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-white/10 transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => setShowPlaylistMenu((v) => !v)}
              title="Add to Playlist"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => onOpenDownload(track)}
            title="Download in multiple formats"
            className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 text-emerald-300 font-semibold text-[11px] inline-flex items-center gap-1 transition shrink-0 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            Get
          </button>

          {showPlaylistMenu && (
            <div
              onMouseLeave={() => setShowPlaylistMenu(false)}
              className="absolute bottom-8 right-0 w-52 bg-[#121922] border border-white/15 rounded-xl shadow-2xl p-1.5 z-30"
            >
              <p className="text-[10px] uppercase tracking-wider text-slate-400 px-2 py-1 font-semibold">
                Add to Playlist
              </p>
              {playlists.length === 0 ? (
                <p className="text-xs text-slate-500 px-2 py-1.5">No playlists yet</p>
              ) : (
                playlists.map((pl) => {
                  const alreadyIn = (pl.trackIds || []).includes(track.id);
                  return (
                    <button
                      key={pl.id}
                      onClick={() => {
                        onAddToPlaylist(pl.id, track.id);
                        setShowPlaylistMenu(false);
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 truncate cursor-pointer ${
                        alreadyIn
                          ? 'text-emerald-400 bg-emerald-500/10'
                          : 'text-slate-200 hover:bg-emerald-500/20 hover:text-emerald-300'
                      }`}
                    >
                      <span className="truncate">{pl.name}</span>
                      {alreadyIn && <span className="text-[10px] font-bold shrink-0">Added</span>}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
