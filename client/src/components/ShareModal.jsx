import React, { useState } from 'react';
import { X, Copy, Check, Share2, ExternalLink } from 'lucide-react';

export default function ShareModal({ item, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!item) return null;

  const isPlaylist = item.type === 'playlist';
  const shareUrl = isPlaylist
    ? `${window.location.origin}/?playlist=${encodeURIComponent(item.id)}`
    : `${window.location.origin}/?track=${encodeURIComponent(item.id)}`;

  const shareTitle = isPlaylist
    ? `Listen to "${item.title}" playlist on Izon Hotspot`
    : `Listen & download "${item.title}" by ${item.subtitle} on Izon Hotspot`;

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${shareTitle} 🎶🔥`);
  const encodedBoth = encodeURIComponent(`${shareTitle} 🎶🔥 ${shareUrl}`);

  const socialChannels = [
    {
      name: 'WhatsApp',
      color: 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30',
      href: `https://wa.me/?text=${encodedBoth}`,
    },
    {
      name: 'X (Twitter)',
      color: 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/30',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    },
    {
      name: 'Facebook',
      color: 'bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border-blue-500/30',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      name: 'Telegram',
      color: 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/30',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    },
    {
      name: 'LinkedIn',
      color: 'bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border-indigo-500/30',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: item.title,
        text: shareTitle,
        url: shareUrl,
      });
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0e151d] border border-white/15 rounded-3xl max-w-md w-full p-6 relative shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3.5 mb-5">
          {item.coverUrl && (
            <img
              src={item.coverUrl}
              alt={item.title}
              className="w-14 h-14 rounded-xl object-cover border border-white/10 shrink-0"
            />
          )}
          <div className="min-w-0 pr-6">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
              Share {isPlaylist ? 'Playlist' : 'Izon Music'}
            </span>
            <h2 className="text-lg font-bold text-white truncate">{item.title}</h2>
            {item.subtitle && <p className="text-xs text-slate-400 truncate">{item.subtitle}</p>}
          </div>
        </div>

        {/* Copy Link Box */}
        <div className="flex items-center gap-2 p-2 rounded-2xl bg-white/5 border border-white/10 mb-5">
          <input
            type="text"
            readOnly
            value={shareUrl}
            onClick={(e) => e.target.select()}
            className="flex-1 bg-transparent text-xs text-slate-300 px-2 focus:outline-none truncate"
          />
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Social Media Handles */}
        <p className="text-xs font-semibold text-slate-300 mb-2.5">Share directly to social media</p>
        <div className="grid grid-cols-2 gap-2.5">
          {socialChannels.map((ch) => (
            <a
              key={ch.name}
              href={ch.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-xs font-semibold transition ${ch.color}`}
            >
              <span>{ch.name}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          ))}

          {typeof navigator !== 'undefined' && navigator.share && (
            <button
              onClick={handleNativeShare}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl border bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/30 text-xs font-semibold transition cursor-pointer"
            >
              <span>More Apps</span>
              <Share2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
