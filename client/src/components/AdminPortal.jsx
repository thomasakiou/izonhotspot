import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  BarChart3,
  Music,
  ListMusic,
  Settings,
  Plus,
  Pencil,
  Trash2,
  Star,
  CheckCircle2,
  EyeOff,
  LogOut,
  Search,
  Download,
  Headphones,
  X,
  Lock,
  Users,
  Globe,
  Ban,
  UserCheck,
  MessageSquareWarning,
} from 'lucide-react';
import {
  adminClearVisitors,
  adminCreateTrack,
  adminDeleteFeedback,
  adminDeleteTrack,
  adminDeleteUser,
  adminDeleteVisitor,
  adminLogin,
  adminPatchTrackStatus,
  adminToggleUserStatus,
  adminUpdateFeedbackStatus,
  adminUpdateSettings,
  adminUpdateTrack,
  createPlaylist,
  deletePlaylist,
  fetchAdminFeedback,
  fetchAdminStats,
  fetchAdminUsers,
  fetchAdminVisitors,
  fetchTracks,
  formatNumber,
  getAdminToken,
  setAdminToken,
} from '../api';

export default function AdminPortal({
  genres,
  settings,
  playlists,
  onRefreshPublic,
}) {
  const [authed, setAuthed] = useState(Boolean(getAdminToken()));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [allTracks, setAllTracks] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [visitorData, setVisitorData] = useState({
    totalVisitors: 0,
    totalPageViews: 0,
    todayVisitors: 0,
    visitors: [],
  });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [editingTrack, setEditingTrack] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const [addingTrack, setAddingTrack] = useState(false);
  const [newTrack, setNewTrack] = useState({
    title: '',
    artist: '',
    album: 'Single',
    genre: genres[0] || 'Owigiri',
    year: new Date().getFullYear(),
    status: 'published',
    featured: false,
    description: '',
    lyrics: '',
    audioFile: null,
    coverFile: null,
  });
  const [addError, setAddError] = useState('');
  const [addSaving, setAddSaving] = useState(false);

  const [settingsForm, setSettingsForm] = useState(settings || {});
  const [settingsSaved, setSettingsSaved] = useState(false);

  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');

  const loadAdminData = async () => {
    try {
      const s = await fetchAdminStats();
      setStats(s);

      const [tRes, uRes, vRes, fRes] = await Promise.allSettled([
        fetchTracks({ includeAll: 'true', sort: 'recent' }),
        fetchAdminUsers(),
        fetchAdminVisitors(),
        fetchAdminFeedback(),
      ]);

      if (tRes.status === 'fulfilled') setAllTracks(tRes.value);
      if (uRes.status === 'fulfilled') setUsersList(uRes.value);
      if (vRes.status === 'fulfilled') setVisitorData(vRes.value);
      if (fRes.status === 'fulfilled') setFeedbackList(fRes.value);
    } catch {
      setAdminToken('');
      setAuthed(false);
    }
  };

  useEffect(() => {
    if (authed) {
      loadAdminData();
    }
  }, [authed]);

  useEffect(() => {
    if (settings) setSettingsForm(settings);
  }, [settings]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await adminLogin(email, password);
      setAdminToken(res.token);
      setAuthed(true);
    } catch (err) {
      setLoginError(err.message || 'Login failed');
    }
  };

  const handleDemoLogin = async () => {
    setEmail('admin@izonhotspot.com');
    setPassword('izonadmin2026');
    setLoginError('');
    try {
      const res = await adminLogin('admin@izonhotspot.com', 'izonadmin2026');
      setAdminToken(res.token);
      setAuthed(true);
    } catch (err) {
      setLoginError(err.message || 'Login failed');
    }
  };

  const handleLogout = () => {
    setAdminToken('');
    setAuthed(false);
  };

  const handleStatusChange = async (track, nextStatus) => {
    await adminPatchTrackStatus(track.id, { status: nextStatus });
    await loadAdminData();
    onRefreshPublic?.();
  };

  const handleToggleFeatured = async (track) => {
    await adminPatchTrackStatus(track.id, { featured: !track.featured });
    await loadAdminData();
    onRefreshPublic?.();
  };

  const handleDeleteTrack = async (track) => {
    if (!window.confirm(`Delete "${track.title}" by ${track.artist}? This cannot be undone.`)) return;
    await adminDeleteTrack(track.id);
    await loadAdminData();
    onRefreshPublic?.();
  };

  const handleAddTrack = async (e) => {
    e.preventDefault();
    setAddError('');
    if (!newTrack.audioFile) {
      setAddError('Please select an audio file.');
      return;
    }
    setAddSaving(true);
    try {
      const fd = new FormData();
      fd.append('audio', newTrack.audioFile);
      if (newTrack.coverFile) fd.append('cover', newTrack.coverFile);
      fd.append('title', newTrack.title.trim());
      fd.append('artist', newTrack.artist.trim());
      fd.append('album', newTrack.album.trim() || 'Single');
      fd.append('genre', newTrack.genre || genres[0] || 'Owigiri');
      fd.append('year', String(newTrack.year));
      fd.append('status', newTrack.status);
      fd.append('featured', String(Boolean(newTrack.featured)));
      fd.append('description', newTrack.description.trim());
      fd.append('lyrics', newTrack.lyrics.trim());

      await adminCreateTrack(fd);
      setAddingTrack(false);
      setNewTrack({
        title: '',
        artist: '',
        album: 'Single',
        genre: genres[0] || 'Owigiri',
        year: new Date().getFullYear(),
        status: 'published',
        featured: false,
        description: '',
        lyrics: '',
        audioFile: null,
        coverFile: null,
      });
      await loadAdminData();
      onRefreshPublic?.();
    } catch (err) {
      setAddError(err.message || 'Failed to add track');
    } finally {
      setAddSaving(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingTrack) return;
    setEditSaving(true);
    setEditError('');
    try {
      const fd = new FormData();
      fd.append('title', editingTrack.title);
      fd.append('artist', editingTrack.artist);
      fd.append('album', editingTrack.album || 'Single');
      fd.append('genre', editingTrack.genre);
      fd.append('year', String(editingTrack.year || 2026));
      fd.append('bpm', String(editingTrack.bpm || 112));
      fd.append('status', editingTrack.status);
      fd.append('featured', String(Boolean(editingTrack.featured)));
      fd.append('description', editingTrack.description || '');
      fd.append('lyrics', editingTrack.lyrics || '');
      if (editingTrack.newCoverFile) fd.append('cover', editingTrack.newCoverFile);
      if (editingTrack.newAudioFile) fd.append('audio', editingTrack.newAudioFile);

      await adminUpdateTrack(editingTrack.id, fd);
      setEditingTrack(null);
      await loadAdminData();
      onRefreshPublic?.();
    } catch (err) {
      setEditError(err.message || 'Failed to save changes');
    } finally {
      setEditSaving(false);
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await adminUpdateSettings(settingsForm);
    setSettingsSaved(true);
    onRefreshPublic?.();
    setTimeout(() => setSettingsSaved(false), 2500);
  };

  const handleCreateCuratedPlaylist = async (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    await createPlaylist(
      {
        name: newPlaylistName.trim(),
        description: newPlaylistDesc.trim(),
        isCurated: true,
        trackIds: [],
      },
      true
    );
    setNewPlaylistName('');
    setNewPlaylistDesc('');
    onRefreshPublic?.();
    loadAdminData();
  };

  const handleDeletePlaylist = async (id) => {
    await deletePlaylist(id, true);
    onRefreshPublic?.();
    loadAdminData();
  };

  const handleToggleUserStatus = async (u) => {
    const next = u.status === 'suspended' ? 'active' : 'suspended';
    await adminToggleUserStatus(u.id, next);
    await loadAdminData();
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Delete account "${u.name}" (${u.email})? This removes their sessions and playlists.`)) return;
    await adminDeleteUser(u.id);
    await loadAdminData();
    onRefreshPublic?.();
  };

  const handleDeleteVisitor = async (id) => {
    await adminDeleteVisitor(id);
    await loadAdminData();
  };

  const handleClearVisitors = async () => {
    if (!window.confirm('Clear all visitor logs?')) return;
    await adminClearVisitors();
    await loadAdminData();
  };

  const handleToggleFeedbackStatus = async (item) => {
    const next = item.status === 'resolved' ? 'open' : 'resolved';
    await adminUpdateFeedbackStatus(item.id, next);
    await loadAdminData();
  };

  const handleDeleteFeedback = async (id) => {
    await adminDeleteFeedback(id);
    await loadAdminData();
  };

  if (!authed) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 rounded-3xl bg-[#0e151d] border border-white/10 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-amber-500 flex items-center justify-center text-slate-950 mb-5 mx-auto shadow-lg">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-bold text-center text-white">Admin Portal</h2>
        <p className="text-xs text-slate-400 text-center mt-1 mb-6">
          Sign in to manage Izon Hotspot tracks, playlists, and site settings
        </p>

        {loginError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs text-center">
            {loginError}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-3.5">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Admin Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@izonhotspot.com"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer"
          >
            Sign In to Admin
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-white/10 text-center">
          <p className="text-[11px] text-slate-400 mb-2.5">
            Demo Credentials: <code className="text-emerald-300">admin@izonhotspot.com</code> /{' '}
            <code className="text-amber-300">izonadmin2026</code>
          </p>
          <button
            onClick={handleDemoLogin}
            className="w-full py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition cursor-pointer"
          >
            One-Click Demo Admin Sign In
          </button>
        </div>
      </div>
    );
  }

  const filteredTracks = allTracks.filter((t) => {
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      t.title.toLowerCase().includes(term) ||
      t.artist.toLowerCase().includes(term) ||
      t.genre.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/60 via-[#0e151d] to-amber-950/40 border border-white/10 rounded-3xl p-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Izon Hotspot Admin Portal</h1>
            <p className="text-xs text-slate-400">Manage music catalog, moderation, playlists & site configuration</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setAddingTrack(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Music
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          { id: 'tracks', label: `Manage Tracks (${allTracks.length})`, icon: Music },
          { id: 'users', label: `Accounts (${usersList.length})`, icon: Users },
          { id: 'visitors', label: `Visitors (${visitorData.totalVisitors})`, icon: Globe },
          {
            id: 'feedback',
            label: `Messages (${feedbackList.filter((f) => f.status === 'open').length})`,
            icon: MessageSquareWarning,
          },
          { id: 'playlists', label: `Playlists (${playlists.length})`, icon: ListMusic },
          { id: 'settings', label: 'Site Settings', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <p className="text-xs text-slate-400">Total Tracks</p>
              <p className="text-3xl font-extrabold text-white mt-1">{stats.totalTracks}</p>
              <p className="text-[11px] text-emerald-400 mt-1">
                {stats.publishedTracks} published • {stats.pendingTracks} pending
              </p>
            </div>
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <p className="text-xs text-slate-400">Total Streams</p>
              <p className="text-3xl font-extrabold text-emerald-400 mt-1">{formatNumber(stats.totalPlays)}</p>
              <p className="text-[11px] text-slate-400 mt-1">{stats.totalUsers || 0} registered members</p>
            </div>
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <p className="text-xs text-slate-400">Total Downloads</p>
              <p className="text-3xl font-extrabold text-amber-400 mt-1">{formatNumber(stats.totalDownloads)}</p>
              <p className="text-[11px] text-slate-400 mt-1">MP3, WAV, FLAC, OGG & M4A</p>
            </div>
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <p className="text-xs text-slate-400">Visitors & Accounts</p>
              <p className="text-3xl font-extrabold text-rose-400 mt-1">{formatNumber(stats.totalVisitors || 0)}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                {formatNumber(stats.totalPageViews || 0)} views • {stats.totalUsers || 0} accounts
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Genre Breakdown */}
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <h3 className="text-sm font-bold text-white mb-4">Catalog by Genre</h3>
              <div className="space-y-3">
                {Object.entries(stats.genreCounts || {}).map(([g, count]) => {
                  const pct = Math.round((count / Math.max(1, stats.totalTracks)) * 100);
                  return (
                    <div key={g}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-300">{g}</span>
                        <span className="text-slate-400">{count} tracks ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-emerald-500 to-amber-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
              <h3 className="text-sm font-bold text-white mb-4">Recent Platform Activity</h3>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {(stats.activity || []).slice(0, 12).map((act) => (
                  <div key={act.id} className="flex items-start justify-between gap-3 text-xs p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.05]">
                    <span className="text-slate-200">{act.message}</span>
                    <span className="text-[10px] text-slate-500 shrink-0">
                      {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MANAGE TRACKS */}
      {tab === 'tracks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by title, artist, or genre..."
                className="w-full pl-10 pr-4 py-2 rounded-full bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-2">
              {['all', 'published', 'pending', 'hidden'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize cursor-pointer ${
                    statusFilter === st
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] text-slate-400 uppercase text-[11px]">
                <tr>
                  <th className="p-3.5">Track</th>
                  <th className="p-3.5">Genre</th>
                  <th className="p-3.5">Stats</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredTracks.map((track) => (
                  <tr key={track.id} className="hover:bg-white/[0.03]">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={track.coverUrl}
                          alt={track.title}
                          className="w-10 h-10 rounded-lg object-cover border border-white/10"
                        />
                        <div>
                          <p className="font-semibold text-white">{track.title}</p>
                          <p className="text-slate-400">{track.artist}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span className="text-emerald-300 font-medium">{track.genre}</span>
                    </td>
                    <td className="p-3.5 text-slate-300">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Headphones className="w-3.5 h-3.5 text-slate-500" /> {formatNumber(track.plays)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Download className="w-3.5 h-3.5 text-amber-400" /> {formatNumber(track.downloads)}
                        </span>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                          track.status === 'published'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : track.status === 'pending'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-500/20 text-slate-400'
                        }`}
                      >
                        {track.status}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleToggleFeatured(track)}
                          title={track.featured ? 'Remove Featured' : 'Mark Featured'}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${
                            track.featured
                              ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                              : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${track.featured ? 'fill-current' : ''}`} />
                        </button>

                        {track.status !== 'published' ? (
                          <button
                            onClick={() => handleStatusChange(track, 'published')}
                            title="Approve / Publish"
                            className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/30 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleStatusChange(track, 'hidden')}
                            title="Hide Track"
                            className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          onClick={() => setEditingTrack({ ...track })}
                          title="Edit Track"
                          className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/15 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteTrack(track)}
                          title="Delete Track"
                          className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: ACCOUNTS (USERS) */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search accounts by name or email..."
                className="w-full pl-10 pr-4 py-2 rounded-full bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <span className="text-xs text-slate-400">{usersList.length} registered accounts</span>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] text-slate-400 uppercase text-[11px]">
                <tr>
                  <th className="p-3.5">Account</th>
                  <th className="p-3.5">Activity</th>
                  <th className="p-3.5">Joined</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {usersList
                  .filter((u) => {
                    const q = userSearch.trim().toLowerCase();
                    return !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
                  })
                  .map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.03]">
                      <td className="p-3.5">
                        <p className="font-semibold text-white">{u.name}</p>
                        <p className="text-slate-400">{u.email}</p>
                      </td>
                      <td className="p-3.5 text-slate-300">
                        {u.tracks_count} uploads • {u.playlists_count} playlists • {u.likes_count} likes
                      </td>
                      <td className="p-3.5 text-slate-400">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                            u.status === 'suspended'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {u.status || 'active'}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleToggleUserStatus(u)}
                            title={u.status === 'suspended' ? 'Activate Account' : 'Suspend Account'}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                              u.status === 'suspended'
                                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                            }`}
                          >
                            {u.status === 'suspended' ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" /> Activate
                              </>
                            ) : (
                              <>
                                <Ban className="w-3.5 h-3.5" /> Suspend
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteUser(u)}
                            title="Delete Account"
                            className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                {usersList.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      No registered user accounts yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: VISITORS */}
      {tab === 'visitors' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <p className="text-xs text-slate-400">Unique Visitors</p>
              <p className="text-2xl font-extrabold text-white mt-1">{formatNumber(visitorData.totalVisitors)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10">
              <p className="text-xs text-slate-400">Total Page Views</p>
              <p className="text-2xl font-extrabold text-emerald-400 mt-1">{formatNumber(visitorData.totalPageViews)}</p>
            </div>
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Active Today</p>
                <p className="text-2xl font-extrabold text-amber-400 mt-1">{formatNumber(visitorData.todayVisitors)}</p>
              </div>
              {visitorData.visitors.length > 0 && (
                <button
                  onClick={handleClearVisitors}
                  className="px-3 py-1.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-semibold cursor-pointer"
                >
                  Clear Logs
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.02]">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/[0.04] text-slate-400 uppercase text-[11px]">
                <tr>
                  <th className="p-3.5">IP & Device</th>
                  <th className="p-3.5">Last Page</th>
                  <th className="p-3.5">Linked Account</th>
                  <th className="p-3.5">Visits</th>
                  <th className="p-3.5">Last Seen</th>
                  <th className="p-3.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {visitorData.visitors.map((v) => (
                  <tr key={v.id} className="hover:bg-white/[0.03]">
                    <td className="p-3.5 max-w-[220px]">
                      <p className="font-semibold text-white">{v.ip_address || 'Unknown IP'}</p>
                      <p className="text-[11px] text-slate-400 truncate" title={v.user_agent}>
                        {v.user_agent || 'Browser'}
                      </p>
                    </td>
                    <td className="p-3.5 text-emerald-300 font-mono">{v.page}</td>
                    <td className="p-3.5">
                      {v.user_email ? (
                        <div>
                          <p className="text-white font-medium">{v.user_name}</p>
                          <p className="text-[11px] text-slate-400">{v.user_email}</p>
                        </div>
                      ) : (
                        <span className="text-slate-500">Guest</span>
                      )}
                    </td>
                    <td className="p-3.5 font-semibold text-amber-300">{v.visit_count}</td>
                    <td className="p-3.5 text-slate-400">
                      {new Date(v.last_seen).toLocaleString()}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => handleDeleteVisitor(v.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {visitorData.visitors.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      No visitor activity recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: MESSAGES / FEEDBACK */}
      {tab === 'feedback' && (
        <div className="space-y-3">
          {feedbackList.length === 0 ? (
            <div className="p-10 text-center rounded-2xl bg-white/[0.02] border border-white/10 text-slate-400 text-xs">
              No messages or upload issue reports from users yet.
            </div>
          ) : (
            feedbackList.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-semibold">
                      {item.category}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                        item.status === 'resolved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="text-xs font-semibold text-white">{item.sender_name}</span>
                    {item.sender_email && (
                      <span className="text-xs text-slate-400">({item.sender_email})</span>
                    )}
                    <span className="text-[11px] text-slate-500">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">{item.message}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleToggleFeedbackStatus(item)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                      item.status === 'resolved'
                        ? 'bg-white/5 border-white/10 text-slate-300'
                        : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    }`}
                  >
                    {item.status === 'resolved' ? 'Reopen' : 'Mark Resolved'}
                  </button>
                  <button
                    onClick={() => handleDeleteFeedback(item.id)}
                    className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: PLAYLISTS */}
      {tab === 'playlists' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateCuratedPlaylist}
            className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-white">Create Curated Playlist</h3>
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Playlist title (e.g. Bayelsa Weekend)"
              required
              className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <textarea
              rows={3}
              value={newPlaylistDesc}
              onChange={(e) => setNewPlaylistDesc(e.target.value)}
              placeholder="Short description..."
              className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Create Playlist
            </button>
          </form>

          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {playlists.map((pl) => (
              <div
                key={pl.id}
                className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={pl.coverUrl}
                    alt={pl.name}
                    className="w-12 h-12 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-white truncate">{pl.name}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {pl.trackIds.length} tracks • {pl.isCurated ? 'Curated' : 'Community'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDeletePlaylist(pl.id)}
                  className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: SITE SETTINGS */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl p-6 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4"
        >
          <h3 className="text-base font-bold text-white">Website Configuration</h3>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Site Name</label>
            <input
              type="text"
              value={settingsForm.siteName || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, siteName: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Tagline</label>
            <input
              type="text"
              value={settingsForm.tagline || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Top Announcement Banner</label>
            <input
              type="text"
              value={settingsForm.announcement || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, announcement: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Featured Hero Spotlight Track</label>
            <select
              value={settingsForm.featuredTrackId || ''}
              onChange={(e) => setSettingsForm({ ...settingsForm, featuredTrackId: e.target.value })}
              className="w-full px-3.5 py-2 rounded-xl bg-[#131c26] border border-white/10 text-sm text-white"
            >
              {allTracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} — {t.artist}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(settingsForm.requireApproval)}
              onChange={(e) => setSettingsForm({ ...settingsForm, requireApproval: e.target.checked })}
              className="w-4 h-4 accent-emerald-500"
            />
            <div>
              <p className="text-xs font-semibold text-white">Require Admin Approval for Community Uploads</p>
              <p className="text-[11px] text-slate-400">
                When enabled, new uploads stay in Pending status until approved in the Admin Portal.
              </p>
            </div>
          </label>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Save Settings
            </button>
            {settingsSaved && <span className="text-xs text-emerald-400 font-medium">Settings saved!</span>}
          </div>
        </form>
      )}

      {/* ADD TRACK MODAL */}
      {addingTrack && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0e151d] border border-white/15 rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 relative">
            <button
              onClick={() => setAddingTrack(false)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white mb-4">Add New Izon Music</h3>

            {addError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                {addError}
              </div>
            )}

            <form onSubmit={handleAddTrack} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">Audio File *</label>
                  <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.flac,.ogg,.m4a"
                    onChange={(e) => setNewTrack({ ...newTrack, audioFile: e.target.files?.[0] || null })}
                    required
                    className="text-slate-300 w-full"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Cover Art (optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setNewTrack({ ...newTrack, coverFile: e.target.files?.[0] || null })}
                    className="text-slate-300 w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Title *</label>
                  <input
                    type="text"
                    value={newTrack.title}
                    onChange={(e) => setNewTrack({ ...newTrack, title: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Artist *</label>
                  <input
                    type="text"
                    value={newTrack.artist}
                    onChange={(e) => setNewTrack({ ...newTrack, artist: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Genre</label>
                  <select
                    value={newTrack.genre}
                    onChange={(e) => setNewTrack({ ...newTrack, genre: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#131c26] border border-white/10 text-sm text-white"
                  >
                    {genres.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Year</label>
                  <input
                    type="number"
                    value={newTrack.year}
                    onChange={(e) => setNewTrack({ ...newTrack, year: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Status</label>
                  <select
                    value={newTrack.status}
                    onChange={(e) => setNewTrack({ ...newTrack, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#131c26] border border-white/10 text-sm text-white"
                  >
                    <option value="published">Published</option>
                    <option value="pending">Pending</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newTrack.featured}
                  onChange={(e) => setNewTrack({ ...newTrack, featured: e.target.checked })}
                  className="accent-emerald-500"
                />
                Feature this track on the homepage spotlight
              </label>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newTrack.description}
                  onChange={(e) => setNewTrack({ ...newTrack, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Lyrics</label>
                <textarea
                  rows={2}
                  value={newTrack.lyrics}
                  onChange={(e) => setNewTrack({ ...newTrack, lyrics: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddingTrack(false)}
                  className="px-4 py-2 rounded-full bg-white/5 text-slate-300 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addSaving}
                  className="px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  {addSaving ? 'Uploading...' : 'Add Music'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT TRACK MODAL */}
      {editingTrack && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0e151d] border border-white/15 rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 relative">
            <button
              onClick={() => setEditingTrack(null)}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold text-white mb-4">Edit Track</h3>

            {editError && (
              <div className="mb-3 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Title</label>
                  <input
                    type="text"
                    value={editingTrack.title}
                    onChange={(e) => setEditingTrack({ ...editingTrack, title: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Artist</label>
                  <input
                    type="text"
                    value={editingTrack.artist}
                    onChange={(e) => setEditingTrack({ ...editingTrack, artist: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Genre</label>
                  <select
                    value={editingTrack.genre}
                    onChange={(e) => setEditingTrack({ ...editingTrack, genre: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#131c26] border border-white/10 text-sm text-white"
                  >
                    {genres.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Status</label>
                  <select
                    value={editingTrack.status}
                    onChange={(e) => setEditingTrack({ ...editingTrack, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#131c26] border border-white/10 text-sm text-white"
                  >
                    <option value="published">Published</option>
                    <option value="pending">Pending</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={editingTrack.description || ''}
                  onChange={(e) => setEditingTrack({ ...editingTrack, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Lyrics</label>
                <textarea
                  rows={2}
                  value={editingTrack.lyrics || ''}
                  onChange={(e) => setEditingTrack({ ...editingTrack, lyrics: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-300 mb-1">Replace Cover Art (optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setEditingTrack({ ...editingTrack, newCoverFile: e.target.files?.[0] || null })}
                    className="text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 mb-1">Replace Audio File (optional)</label>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => setEditingTrack({ ...editingTrack, newAudioFile: e.target.files?.[0] || null })}
                    className="text-slate-400"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTrack(null)}
                  className="px-4 py-2 rounded-full bg-white/5 text-slate-300 text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  {editSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
