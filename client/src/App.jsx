import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  Compass,
  Heart,
  Upload,
  Search,
  Play,
  Download,
  Plus,
  ListMusic,
  Sparkles,
  Disc3,
  Menu,
  X,
  Trash2,
  User,
  LogOut,
  Sun,
  Moon,
  Share2,
  MessageSquareWarning,
} from 'lucide-react';
import {
  createPlaylist,
  fetchCurrentUser,
  fetchMeta,
  fetchPlaylistById,
  fetchPlaylists,
  fetchTracks,
  formatDuration,
  formatNumber,
  logoutUser,
  recordPlay,
  resolveAssetUrl,
  toggleLike,
  trackVisitor,
  updatePlaylist,
} from './api';
import PlayerBar from './components/PlayerBar';
import TrackCard from './components/TrackCard';
import DownloadModal from './components/DownloadModal';
import UploadModal from './components/UploadModal';
import AdminPortal from './components/AdminPortal';
import AuthModal from './components/AuthModal';
import ShareModal from './components/ShareModal';
import FeedbackModal from './components/FeedbackModal';

const ADMIN_PATH = '/izon-admin';

export default function App() {
  const audioRef = useRef(null);

  const [meta, setMeta] = useState({ genres: [], formats: [], settings: {} });
  const [tracks, setTracks] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // User Auth State
  const [user, setUser] = useState(null);
  const [likedIds, setLikedIds] = useState([]);
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login', reason: '' });

  // Theme state ('dark' | 'light')
  const [theme, setTheme] = useState(() => localStorage.getItem('izon_theme') || 'dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
    localStorage.setItem('izon_theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  // Navigation & Filters (Admin is only accessible via /izon-admin URL)
  const [isAdminRoute, setIsAdminRoute] = useState(() => window.location.pathname === ADMIN_PATH);
  const [view, setView] = useState('home'); // 'home' | 'browse' | 'liked' | 'playlist'
  const [activePlaylistId, setActivePlaylistId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [sortBy, setSortBy] = useState('trending');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals & Drawers
  const [downloadTrack, setDownloadTrack] = useState(null);
  const [shareItem, setShareItem] = useState(null);
  const [feedbackModal, setFeedbackModal] = useState({ open: false, category: 'General Feedback' });
  const [showUpload, setShowUpload] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  // Audio Player State
  const [queue, setQueue] = useState([]);
  const [currentTrackId, setCurrentTrackId] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // 'off' | 'all' | 'one'

  useEffect(() => {
    const onPopState = () => setIsAdminRoute(window.location.pathname === ADMIN_PATH);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadAll = async () => {
    setLoadError('');
    try {
      const [m, t, p, me] = await Promise.all([
        fetchMeta(),
        fetchTracks({ sort: sortBy }),
        fetchPlaylists(),
        fetchCurrentUser(),
      ]);
      setMeta(m);
      setTracks(t);
      setPlaylists(p);
      setQueue((prev) => (prev.length === 0 ? t : prev));
      if (me) {
        setUser(me.user);
        setLikedIds(me.likedTrackIds || []);
      }

      // Handle shared ?track=<id> or ?playlist=<id> links on initial load
      const params = new URLSearchParams(window.location.search);
      const sharedTrackId = params.get('track');
      const sharedPlaylistId = params.get('playlist');
      if (sharedTrackId) {
        const found = t.find((item) => item.id === sharedTrackId);
        if (found) setDownloadTrack(found);
      } else if (sharedPlaylistId) {
        const existingPl = p.find((item) => item.id === sharedPlaylistId);
        if (existingPl) {
          setActivePlaylistId(existingPl.id);
          setView('playlist');
        } else {
          const fetchedPl = await fetchPlaylistById(sharedPlaylistId);
          if (fetchedPl) {
            setPlaylists((prev) => [fetchedPl, ...prev]);
            setActivePlaylistId(fetchedPl.id);
            setView('playlist');
          }
        }
      }
    } catch (err) {
      setLoadError(err.message || 'Unable to connect to the Izon Hotspot backend API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    if (window.location.pathname !== ADMIN_PATH) {
      trackVisitor(window.location.pathname + window.location.search);
    }
  }, [sortBy]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) || queue.find((t) => t.id === currentTrackId) || null,
    [tracks, queue, currentTrackId]
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const requireAuth = (reason, action) => {
    if (user) {
      action();
    } else {
      setAuthModal({ open: true, mode: 'login', reason });
    }
  };

  const handleAuthSuccess = async (res) => {
    setUser(res.user);
    setLikedIds(res.likedTrackIds || []);
    const p = await fetchPlaylists();
    setPlaylists(p);
  };

  const handleUserLogout = async () => {
    await logoutUser();
    setUser(null);
    setLikedIds([]);
    const p = await fetchPlaylists();
    setPlaylists(p);
    if (view === 'liked') setView('home');
  };

  const playTrack = async (track, customQueue = null) => {
    if (!track) return;
    if (customQueue) setQueue(customQueue);

    if (currentTrackId === track.id && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        await audioRef.current.play();
        setIsPlaying(true);
      }
      return;
    }

    setCurrentTrackId(track.id);
    setCurrentTime(0);
    setIsPlaying(true);

    if (audioRef.current) {
      audioRef.current.src = track.audioUrl;
      audioRef.current.load();
      try {
        await audioRef.current.play();
      } catch {
        // autoplay policy fallback
      }
    }

    try {
      const res = await recordPlay(track.id);
      setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, plays: res.plays } : t)));
    } catch {}
  };

  const handleTogglePlay = async () => {
    if (!audioRef.current || !currentTrack) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      await audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleNext = () => {
    if (queue.length === 0) return;
    if (repeat === 'one' && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrackId);
    let nextIdx = 0;
    if (shuffle) {
      nextIdx = Math.floor(Math.random() * queue.length);
    } else {
      nextIdx = idx + 1;
      if (nextIdx >= queue.length) {
        if (repeat === 'all') nextIdx = 0;
        else {
          setIsPlaying(false);
          return;
        }
      }
    }
    playTrack(queue[nextIdx]);
  };

  const handlePrev = () => {
    if (queue.length === 0) return;
    if (currentTime > 3 && audioRef.current) {
      audioRef.current.currentTime = 0;
      return;
    }
    const idx = queue.findIndex((t) => t.id === currentTrackId);
    const prevIdx = idx <= 0 ? queue.length - 1 : idx - 1;
    playTrack(queue[prevIdx]);
  };

  const handleSeek = (val) => {
    if (audioRef.current) {
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleToggleLike = (trackId) => {
    requireAuth('Sign in or create an account to save favourite songs.', async () => {
      try {
        const res = await toggleLike(trackId);
        setLikedIds((prev) =>
          res.liked ? (prev.includes(trackId) ? prev : [...prev, trackId]) : prev.filter((id) => id !== trackId)
        );
        setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, likes: res.likes } : t)));
      } catch {}
    });
  };

  const handleDownloaded = (trackId) => {
    setTracks((prev) =>
      prev.map((t) => (t.id === trackId ? { ...t, downloads: (t.downloads || 0) + 1 } : t))
    );
  };

  const handleAddToPlaylist = (playlistId, trackId) => {
    requireAuth('Sign in or create an account to add songs to playlists.', async () => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      if (pl.trackIds.includes(trackId)) {
        showToast(`Already in "${pl.name}"`);
        return;
      }
      try {
        const updated = await updatePlaylist(playlistId, { trackIds: [...pl.trackIds, trackId] });
        setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
        showToast(`Added to "${pl.name}"`);
      } catch (err) {
        showToast(err.message || 'Could not add to playlist');
      }
    });
  };

  const handleRemoveFromPlaylist = async (playlistId, trackId) => {
    const pl = playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    try {
      const updated = await updatePlaylist(playlistId, {
        trackIds: pl.trackIds.filter((id) => id !== trackId),
      });
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCreatePlaylist = async (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    requireAuth('Create a free account to build your own playlists.', async () => {
      const created = await createPlaylist({ name: newPlaylistName.trim(), trackIds: [] });
      setPlaylists((prev) => [created, ...prev]);
      setNewPlaylistName('');
      setCreatingPlaylist(false);
      setActivePlaylistId(created.id);
      setView('playlist');
    });
  };

  const openTrackShare = (track) => {
    if (!track) return;
    setShareItem({
      type: 'track',
      id: track.id,
      title: track.title,
      subtitle: track.artist,
      coverUrl: track.coverUrl,
    });
  };

  const openPlaylistShare = (playlist) => {
    if (!playlist) return;
    setShareItem({
      type: 'playlist',
      id: playlist.id,
      title: playlist.name,
      subtitle: `${playlist.trackIds.length} Izon tracks`,
      coverUrl: playlist.coverUrl,
    });
  };

  const filteredTracks = useMemo(() => {
    return tracks.filter((t) => {
      const q = searchQuery.trim().toLowerCase();
      const matchQ =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        (t.album || '').toLowerCase().includes(q) ||
        t.genre.toLowerCase().includes(q);
      const matchG = selectedGenre === 'All' || t.genre === selectedGenre;
      return matchQ && matchG;
    });
  }, [tracks, searchQuery, selectedGenre]);

  const spotlightTrack = useMemo(() => {
    return (
      tracks.find((t) => t.id === meta.settings?.featuredTrackId) ||
      tracks.find((t) => t.featured) ||
      tracks[0]
    );
  }, [tracks, meta.settings]);

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) || null,
    [playlists, activePlaylistId]
  );

  const likedTracks = useMemo(
    () => tracks.filter((t) => likedIds.includes(t.id)),
    [tracks, likedIds]
  );

  // Dedicated Private Admin Route (/izon-admin)
  if (isAdminRoute) {
    return (
      <div className="min-h-screen bg-[#080c10] text-slate-100 p-4 md:p-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                window.history.pushState({}, '', '/');
                setIsAdminRoute(false);
              }}
              className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
            >
              ← Back to Izon Hotspot
            </a>
            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-700" />}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>

          <AdminPortal
            genres={meta.genres}
            settings={meta.settings}
            playlists={playlists}
            onRefreshPublic={loadAll}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#080c10] text-slate-100 overflow-hidden">
      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={handleNext}
      />

      <div className="flex-1 flex min-h-0 relative">
        {/* Sidebar (No Admin Link Visible) */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-0 left-0 z-40 flex' : 'hidden md:flex'
          } w-64 bg-[#0b1016] border-r border-white/[0.08] flex-col p-4 shrink-0`}
        >
          <div className="flex items-center justify-between mb-6 px-1">
            <div
              onClick={() => {
                setView('home');
                setMobileMenuOpen(false);
              }}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-amber-400 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20">
                <Disc3 className="w-5 h-5" />
              </div>
              <div>
                <span className="font-display font-extrabold text-base tracking-tight text-white block leading-none">
                  {meta.settings?.siteName || 'Izon Hotspot'}
                </span>
                <span className="text-[10px] font-semibold text-emerald-400 tracking-wider uppercase">
                  Izon Music
                </span>
              </div>
            </div>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {[
              { id: 'home', label: 'Home', icon: Home },
              { id: 'browse', label: 'Discover & Filter', icon: Compass },
              { id: 'liked', label: `Favourites (${likedTracks.length})`, icon: Heart },
            ].map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === 'liked' && !user) {
                      setAuthModal({
                        open: true,
                        mode: 'login',
                        reason: 'Sign in or create an account to view your favourite songs.',
                      });
                      return;
                    }
                    setView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Playlists */}
          <div className="mt-6 pt-5 border-t border-white/[0.08] flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between px-2 mb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Playlists</span>
              <button
                onClick={() =>
                  requireAuth('Create a free account to build playlists.', () =>
                    setCreatingPlaylist((v) => !v)
                  )
                }
                title="New Playlist"
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {creatingPlaylist && (
              <form onSubmit={handleCreatePlaylist} className="mb-3 px-1 space-y-1.5">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Playlist name..."
                  autoFocus
                  className="w-full px-3 py-1.5 rounded-lg bg-white/5 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="w-full py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Create
                </button>
              </form>
            )}

            <div className="space-y-1 overflow-y-auto pr-1 flex-1">
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => {
                    setActivePlaylistId(pl.id);
                    setView('playlist');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                    view === 'playlist' && activePlaylistId === pl.id
                      ? 'bg-white/10 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <img
                    src={pl.coverUrl || resolveAssetUrl('/api/tracks/default-cover')}
                    onError={(e) => {
                      e.currentTarget.src = resolveAssetUrl('/api/tracks/default-cover');
                    }}
                    alt=""
                    className="w-8 h-8 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{pl.name}</p>
                    <p className="text-[10px] text-slate-500 truncate">{pl.trackIds.length} tracks</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() =>
              requireAuth('Create a free account to upload Izon music.', () => setShowUpload(true))
            }
            className="mt-4 w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-amber-500 hover:from-emerald-400 hover:to-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Add Izon Music
          </button>
          <button
            onClick={() => {
              setFeedbackModal({ open: true, category: 'General Feedback' });
              setMobileMenuOpen(false);
            }}
            className="mt-2 w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-slate-300 text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
          >
            <MessageSquareWarning className="w-3.5 h-3.5 text-amber-400" />
            Help / Message Admin
          </button>
        </aside>

        {/* Center Main Content */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-gradient-to-b from-[#0d1921] via-[#090e14] to-[#080c10]">
          {meta.settings?.announcement && (
            <div className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-1.5 text-[11px] text-emerald-300 text-center font-medium truncate">
              {meta.settings.announcement}
            </div>
          )}

          {/* Top Bar */}
          <header className="px-4 md:px-7 py-3.5 border-b border-white/[0.06] flex items-center justify-between gap-3 shrink-0 bg-[#0a1017]/60 backdrop-blur-md">
            <div className="flex items-center gap-3 flex-1 max-w-xl">
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="md:hidden p-2 rounded-xl bg-white/5 text-slate-300"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (view === 'playlist') setView('browse');
                  }}
                  placeholder="Search Izon songs, artists, albums, or genres..."
                  className="w-full pl-10 pr-4 py-2 rounded-full bg-white/[0.06] border border-white/10 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort tracks"
                className="hidden sm:block px-3 py-2 rounded-full bg-white/[0.06] border border-white/10 text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="trending" className="bg-[#0e151d]">Trending</option>
                <option value="downloads" className="bg-[#0e151d]">Most Downloaded</option>
                <option value="recent" className="bg-[#0e151d]">Newest</option>
                <option value="title" className="bg-[#0e151d]">A – Z</option>
              </select>

              <button
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
                aria-label="Toggle theme"
                className="p-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition cursor-pointer"
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>

              <button
                onClick={() =>
                  requireAuth('Create a free account to upload Izon music.', () => setShowUpload(true))
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Upload</span>
              </button>

              {user ? (
                <div className="flex items-center gap-2 pl-2 pr-1 py-1 rounded-full bg-white/5 border border-white/10">
                  <span className="text-xs font-semibold text-emerald-300 px-2 truncate max-w-[110px]">
                    {user.name}
                  </span>
                  <button
                    onClick={handleUserLogout}
                    title="Sign Out"
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setAuthModal({ open: true, mode: 'login', reason: '' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-semibold transition cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sign In</span>
                </button>
              )}
            </div>
          </header>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto p-4 md:p-7 space-y-8">
            {loading ? (
              <div className="py-20 text-center text-slate-400 text-sm">Loading Izon Hotspot catalog...</div>
            ) : loadError ? (
              <div className="max-w-lg mx-auto my-12 p-6 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-center space-y-3">
                <h2 className="text-lg font-bold text-white">Backend Connection Error</h2>
                <p className="text-xs text-rose-300">{loadError}</p>
                <p className="text-xs text-slate-400">
                  Ensure your Contabo backend is running and <code className="text-emerald-300">VITE_API_URL</code> is configured in Netlify.
                </p>
                <button
                  onClick={loadAll}
                  className="px-5 py-2 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Retry Connection
                </button>
              </div>
            ) : view === 'playlist' && activePlaylist ? (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-end gap-5 p-6 rounded-3xl bg-gradient-to-br from-emerald-950/70 via-[#0f1722] to-amber-950/40 border border-white/10">
                  <img
                    src={activePlaylist.coverUrl || resolveAssetUrl('/api/tracks/default-cover')}
                    onError={(e) => {
                      e.currentTarget.src = resolveAssetUrl('/api/tracks/default-cover');
                    }}
                    alt={activePlaylist.name}
                    className="w-36 h-36 rounded-2xl object-cover shadow-2xl border border-white/15"
                  />
                  <div className="flex-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      {activePlaylist.isCurated ? 'Curated Playlist' : `Playlist by ${activePlaylist.createdBy}`}
                    </span>
                    <h1 className="text-3xl font-extrabold text-white mt-1">{activePlaylist.name}</h1>
                    <p className="text-sm text-slate-300 mt-1">{activePlaylist.description || 'Izon music collection'}</p>
                    <div className="flex items-center gap-3 mt-4">
                      <button
                        onClick={() => {
                          const list = tracks.filter((t) => activePlaylist.trackIds.includes(t.id));
                          if (list.length > 0) playTrack(list[0], list);
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" /> Play Playlist
                      </button>
                      <button
                        onClick={() => openPlaylistShare(activePlaylist)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white border border-white/15 font-semibold text-xs cursor-pointer"
                      >
                        <Share2 className="w-4 h-4 text-emerald-400" /> Share Playlist
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {tracks
                    .filter((t) => activePlaylist.trackIds.includes(t.id))
                    .map((track, idx) => (
                      <div
                        key={track.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 text-center text-xs text-slate-500 font-mono">{idx + 1}</span>
                          <img src={track.coverUrl} alt="" className="w-11 h-11 rounded-lg object-cover" />
                          <div className="min-w-0">
                            <p
                              onClick={() => playTrack(track)}
                              className="font-semibold text-sm text-white truncate hover:text-emerald-400 cursor-pointer"
                            >
                              {track.title}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {track.artist} • {track.genre}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                            {formatDuration(track.duration)}
                          </span>
                          <button
                            onClick={() => setDownloadTrack(track)}
                            className="px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-300 text-xs font-semibold cursor-pointer"
                          >
                            Download
                          </button>
                          {user && activePlaylist.userId === user.id && (
                            <button
                              onClick={() => handleRemoveFromPlaylist(activePlaylist.id, track.id)}
                              title="Remove from playlist"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  {activePlaylist.trackIds.length === 0 && (
                    <p className="text-sm text-slate-400 py-4 text-center">
                      This playlist is empty. Add songs below or click <strong>+</strong> on any track card!
                    </p>
                  )}
                </div>

                {/* Add Songs Directly Inside User's Playlist */}
                {user && activePlaylist.userId === user.id && (
                  <div className="pt-4 border-t border-white/10 space-y-3">
                    <h3 className="text-sm font-bold text-white">Add Izon Songs to "{activePlaylist.name}"</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                      {tracks
                        .filter((t) => !activePlaylist.trackIds.includes(t.id))
                        .map((track) => (
                          <div
                            key={track.id}
                            className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img src={track.coverUrl} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-white truncate">{track.title}</p>
                                <p className="text-[11px] text-slate-400 truncate">{track.artist}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleAddToPlaylist(activePlaylist.id, track.id)}
                              className="px-3 py-1.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] shrink-0 cursor-pointer"
                            >
                              + Add
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : view === 'liked' ? (
              <div className="space-y-6">
                <div className="p-6 rounded-3xl bg-gradient-to-r from-rose-950/60 via-[#0f1722] to-emerald-950/40 border border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-400">Your Collection</span>
                    <h1 className="text-3xl font-extrabold text-white mt-1">Favourite Izon Songs</h1>
                    <p className="text-xs text-slate-300 mt-1">{likedTracks.length} saved tracks</p>
                  </div>
                  {likedTracks.length > 0 && (
                    <button
                      onClick={() => playTrack(likedTracks[0], likedTracks)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" /> Play All
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {likedTracks.map((track) => (
                    <TrackCard
                      key={track.id}
                      track={track}
                      isCurrent={currentTrackId === track.id}
                      isPlaying={isPlaying}
                      isLiked={true}
                      playlists={playlists}
                      onPlay={(t) => playTrack(t, likedTracks)}
                      onToggleLike={handleToggleLike}
                      onOpenDownload={setDownloadTrack}
                      onOpenShare={openTrackShare}
                      onAddToPlaylist={handleAddToPlaylist}
                    />
                  ))}
                </div>
                {likedTracks.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-12">
                    Tap the heart icon on any track to save it here.
                  </p>
                )}
              </div>
            ) : (
              /* HOME & BROWSE VIEW */
              <>
                {view === 'home' && !searchQuery && spotlightTrack && (
                  <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900/50 via-[#0e1b24] to-amber-900/35 border border-white/15 p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 shadow-2xl">
                    <img
                      src={spotlightTrack.coverUrl}
                      alt={spotlightTrack.title}
                      className="w-40 h-40 md:w-48 md:h-48 rounded-2xl object-cover shadow-2xl border border-white/15 shrink-0"
                    />
                    <div className="flex-1 text-center md:text-left">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-bold mb-3">
                        <Sparkles className="w-3.5 h-3.5" /> Featured Izon Spotlight
                      </div>
                      <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
                        {spotlightTrack.title}
                      </h1>
                      <p className="text-slate-300 text-sm sm:text-base mt-1">
                        {spotlightTrack.artist} • <span className="text-emerald-400">{spotlightTrack.genre}</span>
                      </p>
                      <p className="text-xs text-slate-400 mt-2 max-w-xl">{spotlightTrack.description}</p>

                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 mt-5">
                        <button
                          onClick={() => playTrack(spotlightTrack, tracks)}
                          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/25 transition cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" /> Stream Now
                        </button>
                        <button
                          onClick={() => setDownloadTrack(spotlightTrack)}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/15 transition cursor-pointer"
                        >
                          <Download className="w-4 h-4 text-amber-400" /> Download Formats
                        </button>
                        <button
                          onClick={() => openTrackShare(spotlightTrack)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/15 transition cursor-pointer"
                        >
                          <Share2 className="w-4 h-4 text-emerald-400" /> Share
                        </button>
                        <span className="text-xs text-slate-400">
                          {formatNumber(spotlightTrack.plays)} plays • {formatNumber(spotlightTrack.downloads)} downloads
                        </span>
                      </div>
                    </div>
                  </section>
                )}

                {/* Unified Genre Filter Pills (No Dialect) */}
                <section>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {['All', ...meta.genres].map((g) => (
                      <button
                        key={g}
                        onClick={() => setSelectedGenre(g)}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                          selectedGenre === g
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/[0.05] hover:bg-white/10 text-slate-300 border border-white/[0.08]'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </section>

                {/* Curated Playlists */}
                {view === 'home' && !searchQuery && playlists.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between mb-3.5">
                      <h2 className="text-lg font-bold text-white">Curated Izon Playlists</h2>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {playlists.slice(0, 3).map((pl) => (
                        <div
                          key={pl.id}
                          onClick={() => {
                            setActivePlaylistId(pl.id);
                            setView('playlist');
                          }}
                          className="group p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.06] flex items-center gap-4 cursor-pointer transition"
                        >
                          <img
                            src={pl.coverUrl || resolveAssetUrl('/api/tracks/default-cover')}
                            onError={(e) => {
                              e.currentTarget.src = resolveAssetUrl('/api/tracks/default-cover');
                            }}
                            alt={pl.name}
                            className="w-16 h-16 rounded-xl object-cover shadow-md shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm text-white truncate group-hover:text-emerald-400">
                              {pl.name}
                            </p>
                            <p className="text-xs text-slate-400 line-clamp-2 mt-0.5">{pl.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Tracks Grid */}
                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-white">
                      {searchQuery
                        ? `Search Results (${filteredTracks.length})`
                        : selectedGenre !== 'All'
                        ? `${selectedGenre} (${filteredTracks.length})`
                        : 'Trending Izon Music'}
                    </h2>
                    <span className="text-xs text-slate-400">{filteredTracks.length} tracks</span>
                  </div>

                  {filteredTracks.length === 0 ? (
                    <div className="py-14 text-center rounded-3xl bg-white/[0.02] border border-white/[0.06]">
                      <p className="text-slate-300 font-medium">No tracks match your filter.</p>
                      <button
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedGenre('All');
                        }}
                        className="mt-3 px-4 py-2 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                      {filteredTracks.map((track) => (
                        <TrackCard
                          key={track.id}
                          track={track}
                          isCurrent={currentTrackId === track.id}
                          isPlaying={isPlaying}
                          isLiked={likedIds.includes(track.id)}
                          playlists={playlists}
                          onPlay={(t) => playTrack(t, filteredTracks)}
                          onToggleLike={handleToggleLike}
                          onOpenDownload={setDownloadTrack}
                          onOpenShare={openTrackShare}
                          onAddToPlaylist={handleAddToPlaylist}
                        />
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </main>

        {/* Right Queue Drawer */}
        {showQueue && (
          <aside className="w-72 bg-[#0b1016] border-l border-white/10 p-4 flex flex-col shrink-0">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm text-white flex items-center gap-2">
                <ListMusic className="w-4 h-4 text-emerald-400" /> Up Next Queue
              </h3>
              <button onClick={() => setShowQueue(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 overflow-y-auto flex-1">
              {queue.map((t) => {
                const active = t.id === currentTrackId;
                return (
                  <button
                    key={t.id}
                    onClick={() => playTrack(t)}
                    className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition cursor-pointer ${
                      active ? 'bg-emerald-500/15 border border-emerald-500/30' : 'hover:bg-white/5'
                    }`}
                  >
                    <img src={t.coverUrl} alt="" className="w-9 h-9 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-semibold truncate ${active ? 'text-emerald-300' : 'text-white'}`}>
                        {t.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{t.artist}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      {/* Persistent Player Bar */}
      <PlayerBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        muted={muted}
        shuffle={shuffle}
        repeat={repeat}
        isLiked={currentTrack ? likedIds.includes(currentTrack.id) : false}
        showQueue={showQueue}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0) setMuted(false);
        }}
        onToggleMute={() => setMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onToggleRepeat={() => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'))}
        onToggleLike={handleToggleLike}
        onOpenDownload={setDownloadTrack}
        onOpenShare={openTrackShare}
        onToggleQueue={() => setShowQueue((q) => !q)}
      />

      {/* Modals */}
      {downloadTrack && (
        <DownloadModal
          track={downloadTrack}
          formats={meta.formats}
          user={user}
          onRequireAuth={(reason) =>
            setAuthModal({ open: true, mode: 'login', reason })
          }
          onClose={() => setDownloadTrack(null)}
          onPlay={(t) => playTrack(t, tracks)}
          onOpenShare={(t) => {
            setDownloadTrack(null);
            openTrackShare(t);
          }}
          onDownloaded={handleDownloaded}
        />
      )}

      {shareItem && (
        <ShareModal item={shareItem} onClose={() => setShareItem(null)} />
      )}

      {feedbackModal.open && (
        <FeedbackModal
          user={user}
          initialCategory={feedbackModal.category}
          onClose={() => setFeedbackModal({ open: false, category: 'General Feedback' })}
        />
      )}

      {toast && (
        <div className="fixed bottom-24 right-5 z-50 px-4 py-2.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-xs shadow-2xl">
          {toast}
        </div>
      )}

      {showUpload && (
        <UploadModal
          genres={meta.genres}
          formats={meta.formats}
          onClose={() => setShowUpload(false)}
          onUploaded={() => loadAll()}
          onReportIssue={() => {
            setShowUpload(false);
            setFeedbackModal({ open: true, category: 'Upload Issue' });
          }}
        />
      )}

      {authModal.open && (
        <AuthModal
          initialMode={authModal.mode}
          reason={authModal.reason}
          onClose={() => setAuthModal({ open: false, mode: 'login', reason: '' })}
          onSuccess={handleAuthSuccess}
        />
      )}
    </div>
  );
}
