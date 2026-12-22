import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Play,
  Music2,
  Disc3,
  Check,
  Copy,
  FileAudio,
  Sparkles,
  Share2,
  MessageCircle,
  Send,
} from 'lucide-react';
import {
  fetchTrackComments,
  formatBytes,
  formatDuration,
  formatNumber,
  getDownloadUrl,
  postTrackComment,
} from '../api';

export default function DownloadModal({
  track,
  formats = [],
  user,
  onRequireAuth,
  onClose,
  onPlay,
  onOpenShare,
  onDownloaded,
}) {
  const [downloadedFmt, setDownloadedFmt] = useState(null);
  const [copied, setCopied] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  useEffect(() => {
    if (!track?.id) return;
    fetchTrackComments(track.id).then(setComments).catch(() => {});
  }, [track?.id]);

  if (!track) return null;

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    if (!user) {
      onRequireAuth?.('Sign in or create an account to comment on tracks.');
      return;
    }
    setPostingComment(true);
    try {
      const created = await postTrackComment(track.id, commentText.trim());
      setComments((prev) => [created, ...prev]);
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  };

  const trackFormats = formats.filter((f) =>
    (track.availableFormats || ['mp3', 'wav', 'flac', 'ogg', 'm4a']).includes(f.id)
  );

  const handleDownload = (fmtId) => {
    const url = getDownloadUrl(track.id, fmtId);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${track.artist} - ${track.title}.${fmtId}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setDownloadedFmt(fmtId);
    onDownloaded?.(track.id);
    setTimeout(() => setDownloadedFmt(null), 2500);
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(`${window.location.origin}/?track=${track.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0e151d] border border-white/15 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Top Header */}
        <div className="relative p-6 pb-5 border-b border-white/10 flex flex-col sm:flex-row gap-5 items-start sm:items-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <img
            src={track.coverUrl}
            alt={track.title}
            className="w-28 h-28 rounded-2xl object-cover shadow-xl border border-white/10 shrink-0"
          />

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                {track.genre}
              </span>
              {track.featured && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold">
                  <Sparkles className="w-3 h-3" /> Featured
                </span>
              )}
            </div>

            <h2 className="text-2xl font-bold text-white truncate pr-8">{track.title}</h2>
            <p className="text-slate-300 text-sm mt-0.5">
              {track.artist} • <span className="text-slate-400">{track.album || 'Single'} ({track.year})</span>
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-slate-400">
              <span>{formatDuration(track.duration)}</span>
              <span>{track.bpm || 112} BPM</span>
              <span>{formatNumber(track.plays)} plays</span>
              <span>{formatNumber(track.downloads)} downloads</span>
              <span>Source: {(track.originalFormat || 'wav').toUpperCase()} ({formatBytes(track.fileSizeBytes)})</span>
            </div>

            <div className="flex items-center gap-2.5 mt-4">
              <button
                onClick={() => onPlay(track)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" /> Stream Now
              </button>
              <button
                onClick={() => onOpenShare ? onOpenShare(track) : handleShare()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-medium transition cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                {copied ? 'Link Copied' : 'Share Track'}
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Format Download Selector */}
        <div className="p-6">
          <div className="flex items-center gap-2 mb-3">
            <FileAudio className="w-5 h-5 text-amber-400" />
            <h3 className="font-bold text-white text-base">Choose Download Format</h3>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Download this Izon track in your preferred audio format for mobile, DJ sets, or studio listening.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {trackFormats.map((fmt) => {
              const isJustDownloaded = downloadedFmt === fmt.id;
              return (
                <button
                  key={fmt.id}
                  onClick={() => handleDownload(fmt.id)}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.04] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-500/40 transition group cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/25 to-amber-500/20 border border-white/10 flex items-center justify-center font-bold text-xs text-emerald-300">
                      {fmt.label}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-white">{fmt.label} Audio</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-amber-300 font-medium">
                          {fmt.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400">{fmt.quality}</p>
                    </div>
                  </div>
                  <div className="p-2 rounded-full bg-emerald-500/15 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-slate-950 transition">
                    {isJustDownloaded ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Description & Lyrics */}
          {(track.description || track.lyrics) && (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 border-t border-white/10">
              {track.description && (
                <div className="bg-white/[0.02] rounded-2xl p-4 border border-white/[0.06]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <Disc3 className="w-3.5 h-3.5 text-emerald-400" /> About the Song
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{track.description}</p>
                </div>
              )}
              {track.lyrics && (
                <div className="bg-white/[0.02] rounded-2xl p-4 border border-white/[0.06]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                    <Music2 className="w-3.5 h-3.5 text-amber-400" /> Lyrics & Story
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">{track.lyrics}</p>
                </div>
              )}
            </div>
          )}
          {/* Track Comments Section */}
          <div className="mt-6 pt-5 border-t border-white/10 space-y-4">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              Comments ({comments.length})
            </h4>

            <form onSubmit={handlePostComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={user ? 'Share your thoughts on this track...' : 'Sign in to leave a comment...'}
                className="flex-1 px-3.5 py-2 rounded-full bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                disabled={postingComment}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> Post
              </button>
            </form>

            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div key={c.id} className="p-3 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-emerald-300">{c.author_name}</span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(c.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{c.message}</p>
                </div>
              ))}
              {comments.length === 0 && (
                <p className="text-xs text-slate-500 text-center py-3">
                  No comments yet. Be the first to share your thoughts!
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
