export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const API_BASE = `${API_ORIGIN}/api`;

export function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

function normalizeTrack(track) {
  if (!track) return track;
  return {
    ...track,
    audioUrl: resolveAssetUrl(track.audioUrl),
    coverUrl: resolveAssetUrl(track.coverUrl),
  };
}

function normalizePlaylist(pl) {
  if (!pl) return pl;
  return {
    ...pl,
    coverUrl: resolveAssetUrl(pl.coverUrl),
  };
}

export function getAdminToken() {
  return localStorage.getItem('izon_admin_token') || '';
}

export function setAdminToken(token) {
  if (token) localStorage.setItem('izon_admin_token', token);
  else localStorage.removeItem('izon_admin_token');
}

export function getUserToken() {
  return localStorage.getItem('izon_user_token') || '';
}

export function setUserToken(token) {
  if (token) localStorage.setItem('izon_user_token', token);
  else localStorage.removeItem('izon_user_token');
}

function userAuthHeaders(extra = {}) {
  const token = getUserToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

// --- USER AUTH ---
export async function registerUser(name, email, password) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Registration failed');
  return data;
}

export async function loginUser(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Sign in failed');
  return data;
}

export async function logoutUser() {
  await fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    headers: userAuthHeaders(),
  }).catch(() => {});
  setUserToken('');
}

export async function fetchCurrentUser() {
  const token = getUserToken();
  if (!token) return null;
  const res = await fetch(`${API_BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    setUserToken('');
    return null;
  }
  return res.json();
}

// --- PUBLIC META & TRACKS ---
export async function fetchMeta() {
  const res = await fetch(`${API_BASE}/meta`);
  if (!res.ok) throw new Error('Failed to load site metadata');
  return res.json();
}

export async function fetchTracks(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') qs.set(k, v);
  });
  const res = await fetch(`${API_BASE}/tracks?${qs.toString()}`);
  if (!res.ok) throw new Error('Failed to load tracks');
  const data = await res.json();
  return Array.isArray(data) ? data.map(normalizeTrack) : [];
}

async function parseResponse(res, fallbackMsg) {
  const text = await res.text();
  try {
    const data = JSON.parse(text);
    if (!res.ok) throw new Error(data.error || `${fallbackMsg} (HTTP ${res.status})`);
    return data;
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(
        res.status === 413
          ? 'File is too large for the server proxy (HTTP 413). Increase Nginx client_max_body_size to 60M.'
          : `${fallbackMsg} (HTTP ${res.status})`
      );
    }
    throw err;
  }
}

export async function uploadTrack(formData) {
  const res = await fetch(`${API_BASE}/tracks`, {
    method: 'POST',
    headers: userAuthHeaders(),
    body: formData,
  });
  const data = await parseResponse(res, 'Upload failed');
  return normalizeTrack(data);
}

export async function recordPlay(trackId) {
  const res = await fetch(`${API_BASE}/tracks/${trackId}/play`, { method: 'POST' });
  return res.json();
}

export async function toggleLike(trackId) {
  const res = await fetch(`${API_BASE}/tracks/${trackId}/like`, {
    method: 'POST',
    headers: userAuthHeaders({ 'Content-Type': 'application/json' }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Sign in required');
  return data;
}

export function getDownloadUrl(trackId, format = 'mp3') {
  return `${API_BASE}/tracks/${trackId}/download?format=${encodeURIComponent(format)}`;
}

// --- PLAYLISTS ---
export async function fetchPlaylists() {
  const res = await fetch(`${API_BASE}/playlists`, {
    headers: userAuthHeaders(),
  });
  if (!res.ok) throw new Error('Failed to load playlists');
  const data = await res.json();
  return Array.isArray(data) ? data.map(normalizePlaylist) : [];
}

export async function fetchPlaylistById(id) {
  const res = await fetch(`${API_BASE}/playlists/${id}`);
  if (!res.ok) return null;
  const data = await res.json();
  return normalizePlaylist(data);
}

export async function createPlaylist(payload, asAdmin = false) {
  const token = asAdmin ? getAdminToken() : getUserToken();
  const res = await fetch(`${API_BASE}/playlists`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to create playlist');
  return normalizePlaylist(data);
}

export async function updatePlaylist(id, payload) {
  const res = await fetch(`${API_BASE}/playlists/${id}`, {
    method: 'PUT',
    headers: userAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update playlist');
  return normalizePlaylist(data);
}

export async function deletePlaylist(id, asAdmin = false) {
  const token = asAdmin ? getAdminToken() : getUserToken();
  const res = await fetch(`${API_BASE}/playlists/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return res.json();
}

// --- ADMIN ---
export async function adminLogin(email, password) {
  const res = await fetch(`${API_BASE}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Login failed');
  return data;
}

export async function fetchAdminStats() {
  const res = await fetch(`${API_BASE}/admin/stats`, {
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  if (!res.ok) throw new Error('Unauthorized');
  return res.json();
}

export async function adminCreateTrack(formData) {
  const res = await fetch(`${API_BASE}/admin/tracks`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getAdminToken()}` },
    body: formData,
  });
  const data = await parseResponse(res, 'Failed to add track');
  return normalizeTrack(data);
}

export async function adminUpdateTrack(id, formData) {
  const res = await fetch(`${API_BASE}/admin/tracks/${id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${getAdminToken()}` },
    body: formData,
  });
  const data = await parseResponse(res, 'Update failed');
  return normalizeTrack(data);
}

export async function adminPatchTrackStatus(id, payload) {
  const res = await fetch(`${API_BASE}/admin/tracks/${id}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getAdminToken()}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update status');
  return normalizeTrack(data);
}

export async function adminDeleteTrack(id) {
  const res = await fetch(`${API_BASE}/admin/tracks/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Delete failed');
  return data;
}

export async function trackVisitor(page = '/') {
  try {
    const visitorId = localStorage.getItem('izon_visitor_id') || '';
    const res = await fetch(`${API_BASE}/visitors/track`, {
      method: 'POST',
      headers: userAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        visitorId,
        page,
        referrer: document.referrer || '',
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.visitorId) localStorage.setItem('izon_visitor_id', data.visitorId);
    }
  } catch {}
}

export async function fetchAdminVisitors() {
  const res = await fetch(`${API_BASE}/admin/visitors`, {
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  if (!res.ok) throw new Error('Failed to load visitors');
  return res.json();
}

export async function adminDeleteVisitor(id) {
  const res = await fetch(`${API_BASE}/admin/visitors/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  return res.json();
}

export async function adminClearVisitors() {
  const res = await fetch(`${API_BASE}/admin/visitors`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  return res.json();
}

export async function fetchAdminUsers() {
  const res = await fetch(`${API_BASE}/admin/users`, {
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  if (!res.ok) throw new Error('Failed to load accounts');
  return res.json();
}

export async function adminToggleUserStatus(id, status) {
  const res = await fetch(`${API_BASE}/admin/users/${id}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getAdminToken()}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update account');
  return data;
}

export async function adminDeleteUser(id) {
  const res = await fetch(`${API_BASE}/admin/users/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  return res.json();
}

export async function fetchTrackComments(trackId) {
  const res = await fetch(`${API_BASE}/tracks/${trackId}/comments`);
  if (!res.ok) return [];
  return res.json();
}

export async function postTrackComment(trackId, message) {
  const res = await fetch(`${API_BASE}/tracks/${trackId}/comments`, {
    method: 'POST',
    headers: userAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ message }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to post comment');
  return data;
}

export async function sendFeedbackToAdmin(payload) {
  const res = await fetch(`${API_BASE}/feedback`, {
    method: 'POST',
    headers: userAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to send message');
  return data;
}

export async function fetchAdminFeedback() {
  const res = await fetch(`${API_BASE}/admin/feedback`, {
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  if (!res.ok) throw new Error('Failed to load messages');
  return res.json();
}

export async function adminUpdateFeedbackStatus(id, status) {
  const res = await fetch(`${API_BASE}/admin/feedback/${id}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getAdminToken()}`,
    },
    body: JSON.stringify({ status }),
  });
  return res.json();
}

export async function adminDeleteFeedback(id) {
  const res = await fetch(`${API_BASE}/admin/feedback/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${getAdminToken()}` },
  });
  return res.json();
}

export async function adminUpdateSettings(payload) {
  const res = await fetch(`${API_BASE}/admin/settings`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${getAdminToken()}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update settings');
  return data;
}

export function formatDuration(seconds = 0) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatNumber(n = 0) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
