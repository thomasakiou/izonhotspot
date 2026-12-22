import React, { useState } from 'react';
import { X, Upload, Music, Image, CheckCircle2, AlertCircle, MessageSquareWarning } from 'lucide-react';
import { uploadTrack } from '../api';

export default function UploadModal({ genres, formats, onClose, onUploaded, onReportIssue }) {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState(genres[0] || 'Owigiri');
  const [year, setYear] = useState(new Date().getFullYear());
  const [description, setDescription] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [uploadedBy, setUploadedBy] = useState('');
  const [selectedFormats, setSelectedFormats] = useState(['mp3', 'wav', 'flac', 'ogg', 'm4a']);
  const [audioFile, setAudioFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);

  const toggleFormat = (id) => {
    setSelectedFormats((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((f) => f !== id) : prev) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!audioFile) {
      setError('Please select an audio file (MP3, WAV, FLAC, OGG, or M4A).');
      return;
    }
    if (!title.trim() || !artist.trim()) {
      setError('Track title and artist name are required.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('audio', audioFile);
      if (coverFile) fd.append('cover', coverFile);
      fd.append('title', title.trim());
      fd.append('artist', artist.trim());
      fd.append('album', album.trim() || 'Single');
      fd.append('genre', genre);
      fd.append('year', String(year));
      fd.append('description', description.trim());
      fd.append('lyrics', lyrics.trim());
      fd.append('uploadedBy', uploadedBy.trim() || artist.trim());
      fd.append('availableFormats', JSON.stringify(selectedFormats));

      const created = await uploadTrack(fd);
      setSuccess(created);
      onUploaded?.(created);
    } catch (err) {
      setError(err.message || 'Failed to upload track');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0e151d] border border-white/15 rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-slate-950 shadow-lg">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Add Izon / Ijaw Music</h2>
            <p className="text-xs text-slate-400">Share your music with the global Izon community</p>
          </div>
        </div>

        {success ? (
          <div className="py-8 text-center space-y-4">
            <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto" />
            <h3 className="text-xl font-bold text-white">Track Uploaded Successfully!</h3>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              <span className="font-semibold text-white">"{success.title}"</span> by {success.artist} has been added
              {success.status === 'pending'
                ? ' and is awaiting admin approval.'
                : ' and is now live for streaming & multi-format download!'}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* File Pickers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col items-center justify-center p-4 rounded-2xl border-2 border-dashed border-white/15 hover:border-emerald-500/50 bg-white/[0.02] cursor-pointer transition text-center">
                <Music className="w-7 h-7 text-emerald-400 mb-1.5" />
                <span className="text-xs font-semibold text-white">
                  {audioFile ? audioFile.name : 'Select Audio File *'}
                </span>
                <span className="text-[11px] text-slate-400 mt-0.5">MP3, WAV, FLAC, OGG, M4A (max 50MB)</span>
                <input
                  type="file"
                  accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a"
                  onChange={(e) => setAudioFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>

              <label className="flex flex-col items-center justify-center p-4 rounded-2xl border-2 border-dashed border-white/15 hover:border-amber-500/50 bg-white/[0.02] cursor-pointer transition text-center">
                <Image className="w-7 h-7 text-amber-400 mb-1.5" />
                <span className="text-xs font-semibold text-white">
                  {coverFile ? coverFile.name : 'Cover Art (Optional)'}
                </span>
                <span className="text-[11px] text-slate-400 mt-0.5">Auto-generated if left blank</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Track Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Pereware Dance"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Artist / Band *</label>
                <input
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="e.g. Chief Pere & Band"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Genre / Style</label>
                <select
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#131c26] border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {genres.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Release Year</label>
                <input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Album / EP</label>
                <input
                  type="text"
                  value={album}
                  onChange={(e) => setAlbum(e.target.value)}
                  placeholder="Single"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Uploaded By</label>
                <input
                  type="text"
                  value={uploadedBy}
                  onChange={(e) => setUploadedBy(e.target.value)}
                  placeholder="Your name or label"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Downloadable Formats */}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-2">
                Available Download Formats
              </label>
              <div className="flex flex-wrap gap-2">
                {formats.map((f) => {
                  const active = selectedFormats.includes(f.id);
                  return (
                    <button
                      type="button"
                      key={f.id}
                      onClick={() => toggleFormat(f.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label} ({f.quality})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell listeners about the track..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Lyrics (Optional)</label>
                <textarea
                  rows={2}
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                  placeholder="Paste Izon/English lyrics..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {onReportIssue ? (
                <button
                  type="button"
                  onClick={onReportIssue}
                  className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  <MessageSquareWarning className="w-3.5 h-3.5" />
                  Having trouble uploading? Message Admin
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Uploading...' : 'Publish Track'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
