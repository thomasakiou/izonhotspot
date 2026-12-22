import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import {
  AUDIO_FORMATS,
  GENRES,
  initDatabase,
  logActivity,
  mapTrackRow,
  pool,
} from './db.js';
import { generateCoverSvgBuffer } from './audioGen.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8020;

app.set('trust proxy', 1);

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@izonhotspot.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'izonadmin2026';
const activeAdminTokens = new Set(['izon-demo-admin-token']);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'connected' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Store uploaded audio and cover art in memory so we persist them directly in PostgreSQL
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

async function getUserFromRequest(req) {
  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.status
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND COALESCE(u.status, 'active') = 'active'`,
    [token]
  );
  return rows[0] || null;
}

async function requireUser(req, res, next) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return res.status(401).json({ error: 'Please sign in or create an account to perform this action.' });
    }
    req.user = user;
    next();
  } catch (err) {
    res.status(500).json({ error: 'Authentication check failed' });
  }
}

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (!token || !activeAdminTokens.has(token)) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in as admin.' });
  }
  next();
}

function getMimeType(format) {
  const map = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    flac: 'audio/flac',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
  };
  return map[format] || 'application/octet-stream';
}

// --- USER AUTH ---
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const userId = uuidv4();
    const passwordHash = hashPassword(password);
    await pool.query(
      'INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)',
      [userId, name.trim(), cleanEmail, passwordHash]
    );

    const token = uuidv4();
    await pool.query('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, userId]);
    await logActivity('user', `New member registered: ${name.trim()}`);

    res.status(201).json({
      token,
      user: { id: userId, name: name.trim(), email: cleanEmail, role: 'user' },
      likedTrackIds: [],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const { rows } = await pool.query(
      'SELECT id, name, email, password_hash, role, status FROM users WHERE email = $1',
      [cleanEmail]
    );
    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
    }

    const token = uuidv4();
    await pool.query('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, user.id]);
    const likesRes = await pool.query('SELECT track_id FROM user_likes WHERE user_id = $1', [user.id]);

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      likedTrackIds: likesRes.rows.map((r) => r.track_id),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim();
  if (token) {
    await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    const likesRes = await pool.query('SELECT track_id FROM user_likes WHERE user_id = $1', [user.id]);
    res.json({
      user,
      likedTrackIds: likesRes.rows.map((r) => r.track_id),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- VISITOR TRACKING ---
app.post('/api/visitors/track', async (req, res) => {
  try {
    const user = await getUserFromRequest(req);
    const { visitorId, page = '/', referrer = '' } = req.body || {};
    const forwarded = req.headers['x-forwarded-for'];
    const ip = (Array.isArray(forwarded) ? forwarded[0] : String(forwarded || req.ip || ''))
      .split(',')[0]
      .trim()
      .replace(/^::ffff:/, '');
    const ua = String(req.headers['user-agent'] || '').slice(0, 300);

    if (visitorId) {
      const { rows } = await pool.query(
        `UPDATE visitors
         SET visit_count = visit_count + 1,
             last_seen = NOW(),
             page = $1,
             ip_address = COALESCE(NULLIF($2, ''), ip_address),
             user_agent = COALESCE(NULLIF($3, ''), user_agent),
             user_id = COALESCE($4, user_id)
         WHERE id = $5
         RETURNING id`,
        [String(page).slice(0, 200), ip, ua, user?.id || null, visitorId]
      );
      if (rows[0]) {
        return res.json({ visitorId: rows[0].id });
      }
    }

    const newId = uuidv4();
    await pool.query(
      `INSERT INTO visitors (id, ip_address, user_agent, page, referrer, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [newId, ip, ua, String(page).slice(0, 200), String(referrer).slice(0, 300), user?.id || null]
    );
    res.status(201).json({ visitorId: newId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- PUBLIC META & SETTINGS ---
app.get('/api/meta', async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT value FROM settings WHERE key = 'site'");
    res.json({
      genres: GENRES,
      formats: AUDIO_FORMATS,
      settings: rows[0]?.value || {},
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- TRACKS (PUBLIC LISTING, STREAMING & DOWNLOAD) ---
app.get('/api/tracks', async (req, res) => {
  try {
    const { q = '', genre = '', featured = '', sort = 'trending', includeAll = 'false' } = req.query;

    const conditions = [];
    const params = [];

    if (includeAll !== 'true') {
      conditions.push("status = 'published'");
    }
    if (q.trim()) {
      params.push(`%${q.trim().toLowerCase()}%`);
      const idx = params.length;
      conditions.push(
        `(LOWER(title) LIKE $${idx} OR LOWER(artist) LIKE $${idx} OR LOWER(album) LIKE $${idx} OR LOWER(genre) LIKE $${idx})`
      );
    }
    if (genre && genre !== 'All') {
      params.push(genre);
      conditions.push(`genre = $${params.length}`);
    }
    if (featured === 'true') {
      conditions.push('featured = TRUE');
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderClause = 'ORDER BY (plays + downloads * 2) DESC';
    if (sort === 'recent') orderClause = 'ORDER BY created_at DESC';
    else if (sort === 'downloads') orderClause = 'ORDER BY downloads DESC';
    else if (sort === 'title') orderClause = 'ORDER BY title ASC';

    const { rows } = await pool.query(
      `SELECT id, title, artist, album, genre, year, duration, bpm, description, lyrics,
              original_format, available_formats, file_size_bytes, plays, downloads, likes,
              featured, status, uploaded_by, user_id, created_at, updated_at
       FROM tracks ${whereClause} ${orderClause}`,
      params
    );

    res.json(rows.map(mapTrackRow));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fallback SVG thumbnail for empty playlists (must be defined BEFORE /api/tracks/:id)
app.get('/api/tracks/default-cover', (req, res) => {
  const buf = generateCoverSvgBuffer({
    title: 'Izon Playlist',
    artist: 'Add Your Favourite Tracks',
    genre: 'Playlist',
    paletteIndex: 2,
  });
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.end(buf);
});

app.get('/api/tracks/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, title, artist, album, genre, year, duration, bpm, description, lyrics,
              original_format, available_formats, file_size_bytes, plays, downloads, likes,
              featured, status, uploaded_by, user_id, created_at, updated_at
       FROM tracks WHERE id = $1`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Track not found' });
    res.json(mapTrackRow(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stream audio directly from PostgreSQL with HTTP Range support
app.get('/api/tracks/:id/audio', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT audio_data, audio_mime FROM tracks WHERE id = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Audio not found' });

    const buf = rows[0].audio_data;
    const total = buf.length;
    const range = req.headers.range;

    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', rows[0].audio_mime || 'audio/wav');

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', chunkSize);
      return res.end(buf.subarray(start, end + 1));
    }

    res.setHeader('Content-Length', total);
    res.end(buf);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve cover art directly from PostgreSQL
app.get('/api/tracks/:id/cover', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT cover_data, cover_mime FROM tracks WHERE id = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Cover not found' });
    res.setHeader('Content-Type', rows[0].cover_mime || 'image/svg+xml');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(rows[0].cover_data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tracks/:id/play', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'UPDATE tracks SET plays = plays + 1 WHERE id = $1 RETURNING plays',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Track not found' });
    res.json({ plays: rows[0].plays });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/tracks/:id/download', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, title, artist, original_format, audio_data FROM tracks WHERE id = $1',
      [req.params.id]
    );
    const track = rows[0];
    if (!track) return res.status(404).json({ error: 'Track not found' });

    const requestedFormat = String(req.query.format || track.original_format || 'mp3').toLowerCase();
    const safeFormat = AUDIO_FORMATS.some((f) => f.id === requestedFormat)
      ? requestedFormat
      : track.original_format || 'wav';

    await pool.query('UPDATE tracks SET downloads = downloads + 1 WHERE id = $1', [track.id]);
    await logActivity('download', `Downloaded "${track.title}" in ${safeFormat.toUpperCase()}`);

    const cleanName = `${track.artist} - ${track.title}`.replace(/[^a-zA-Z0-9\s\-_().]/g, '');
    res.setHeader('Content-Type', getMimeType(safeFormat));
    res.setHeader('Content-Disposition', `attachment; filename="${cleanName}.${safeFormat}"`);
    res.setHeader('Content-Length', track.audio_data.length);
    res.end(track.audio_data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- TRACK COMMENTS ---
app.get('/api/tracks/:id/comments', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, track_id, user_id, author_name, message, created_at
       FROM track_comments
       WHERE track_id = $1
       ORDER BY created_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/tracks/:id/comments', requireUser, async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) return res.status(400).json({ error: 'Comment cannot be empty.' });

    const id = uuidv4();
    const { rows } = await pool.query(
      `INSERT INTO track_comments (id, track_id, user_id, author_name, message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, track_id, user_id, author_name, message, created_at`,
      [id, req.params.id, req.user.id, req.user.name, message.slice(0, 1000)]
    );
    await logActivity('comment', `${req.user.name} commented on a track`);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- USER FEEDBACK / SUPPORT TO ADMIN ---
app.post('/api/feedback', async (req, res) => {
  try {
    const user = await getUserFromRequest(req);
    const senderName = String(req.body?.senderName || user?.name || '').trim();
    const senderEmail = String(req.body?.senderEmail || user?.email || '').trim();
    const category = String(req.body?.category || 'General Feedback').trim();
    const message = String(req.body?.message || '').trim();

    if (!senderName || !message) {
      return res.status(400).json({ error: 'Your name and message are required.' });
    }

    const id = uuidv4();
    const { rows } = await pool.query(
      `INSERT INTO admin_feedback (id, user_id, sender_name, sender_email, category, message)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [id, user?.id || null, senderName.slice(0, 100), senderEmail.slice(0, 150), category.slice(0, 80), message.slice(0, 2000)]
    );
    await logActivity('feedback', `New ${category} message from ${senderName}`);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ACCOUNT-GATED ACTIONS: UPLOAD, LIKE, PLAYLISTS ---
app.post(
  '/api/tracks',
  requireUser,
  upload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const audioFile = req.files?.audio?.[0];
      const coverFile = req.files?.cover?.[0];

      if (!audioFile) {
        return res.status(400).json({ error: 'Audio file is required.' });
      }

      const {
        title,
        artist,
        album = 'Single',
        genre = GENRES[0],
        year = new Date().getFullYear(),
        duration = 180,
        bpm = 112,
        description = '',
        lyrics = '',
        availableFormats,
      } = req.body;

      if (!title?.trim() || !artist?.trim()) {
        return res.status(400).json({ error: 'Track title and artist name are required.' });
      }

      const ext = path.extname(audioFile.originalname).replace('.', '').toLowerCase() || 'mp3';
      let formats = ['mp3', 'wav', 'flac', 'ogg', 'm4a'];
      if (availableFormats) {
        try {
          const parsed = typeof availableFormats === 'string' ? JSON.parse(availableFormats) : availableFormats;
          if (Array.isArray(parsed) && parsed.length > 0) formats = parsed;
        } catch {
          formats = String(availableFormats)
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
        }
      }
      if (!formats.includes(ext)) formats.unshift(ext);

      const coverData = coverFile
        ? coverFile.buffer
        : generateCoverSvgBuffer({
            title: title.trim(),
            artist: artist.trim(),
            genre,
            paletteIndex: Math.floor(Math.random() * 6),
          });
      const coverMime = coverFile ? coverFile.mimetype || 'image/jpeg' : 'image/svg+xml';

      const settingsRes = await pool.query("SELECT value FROM settings WHERE key = 'site'");
      const requireApproval = Boolean(settingsRes.rows[0]?.value?.requireApproval);
      const status = requireApproval ? 'pending' : 'published';

      const id = uuidv4();
      const { rows } = await pool.query(
        `INSERT INTO tracks (
          id, title, artist, album, genre, year, duration, bpm, description, lyrics,
          audio_data, audio_mime, cover_data, cover_mime, original_format,
          available_formats, file_size_bytes, status, uploaded_by, user_id
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15,
          $16::jsonb, $17, $18, $19, $20
        ) RETURNING id, title, artist, album, genre, year, duration, bpm, description, lyrics,
                    original_format, available_formats, file_size_bytes, plays, downloads, likes,
                    featured, status, uploaded_by, user_id, created_at, updated_at`,
        [
          id,
          title.trim(),
          artist.trim(),
          album.trim() || 'Single',
          genre,
          Number(year) || new Date().getFullYear(),
          Number(duration) || 180,
          Number(bpm) || 112,
          description.trim(),
          lyrics.trim(),
          audioFile.buffer,
          audioFile.mimetype || getMimeType(ext),
          coverData,
          coverMime,
          ext,
          JSON.stringify(formats),
          audioFile.size,
          status,
          req.user.name,
          req.user.id,
        ]
      );

      await logActivity('upload', `${req.user.name} uploaded "${title.trim()}" by ${artist.trim()} (${status})`);
      res.status(201).json(mapTrackRow(rows[0]));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

app.post('/api/tracks/:id/like', requireUser, async (req, res) => {
  try {
    const trackId = req.params.id;
    const existing = await pool.query(
      'SELECT 1 FROM user_likes WHERE user_id = $1 AND track_id = $2',
      [req.user.id, trackId]
    );

    let liked = false;
    if (existing.rows.length > 0) {
      await pool.query('DELETE FROM user_likes WHERE user_id = $1 AND track_id = $2', [req.user.id, trackId]);
      await pool.query('UPDATE tracks SET likes = GREATEST(0, likes - 1) WHERE id = $1', [trackId]);
      liked = false;
    } else {
      await pool.query('INSERT INTO user_likes (user_id, track_id) VALUES ($1, $2)', [req.user.id, trackId]);
      await pool.query('UPDATE tracks SET likes = likes + 1 WHERE id = $1', [trackId]);
      liked = true;
    }

    const { rows } = await pool.query('SELECT likes FROM tracks WHERE id = $1', [trackId]);
    res.json({ liked, likes: rows[0]?.likes ?? 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- PLAYLISTS ---
app.get('/api/playlists', async (req, res) => {
  try {
    const user = await getUserFromRequest(req);
    let rows;
    if (user) {
      ({ rows } = await pool.query(
        'SELECT * FROM playlists WHERE is_curated = TRUE OR user_id = $1 ORDER BY created_at DESC',
        [user.id]
      ));
    } else {
      ({ rows } = await pool.query(
        'SELECT * FROM playlists WHERE is_curated = TRUE ORDER BY created_at DESC'
      ));
    }
    res.json(
      rows.map((r) => {
        const ids = r.track_ids || [];
        return {
          id: r.id,
          name: r.name,
          description: r.description,
          coverUrl: ids.length > 0 && r.cover_url ? r.cover_url : '/api/tracks/default-cover',
          trackIds: ids,
          isCurated: r.is_curated,
          userId: r.user_id,
          createdBy: r.created_by,
          createdAt: r.created_at,
        };
      })
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/playlists/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM playlists WHERE id = $1', [req.params.id]);
    const r = rows[0];
    if (!r) return res.status(404).json({ error: 'Playlist not found' });
    const ids = r.track_ids || [];
    res.json({
      id: r.id,
      name: r.name,
      description: r.description,
      coverUrl: ids.length > 0 && r.cover_url ? r.cover_url : '/api/tracks/default-cover',
      trackIds: ids,
      isCurated: r.is_curated,
      userId: r.user_id,
      createdBy: r.created_by,
      createdAt: r.created_at,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/playlists', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    const isAdmin = activeAdminTokens.has(token);
    const user = isAdmin ? null : await getUserFromRequest(req);

    if (!isAdmin && !user) {
      return res.status(401).json({ error: 'Please sign in or create an account to create playlists.' });
    }

    const { name, description = '', trackIds = [], isCurated = false } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Playlist name is required' });

    const firstId = Array.isArray(trackIds) && trackIds[0] ? trackIds[0] : null;
    const coverUrl = firstId ? `/api/tracks/${firstId}/cover` : '/api/tracks/default-cover';

    const id = uuidv4();
    const curatedFlag = isAdmin ? Boolean(isCurated) : false;
    const createdBy = isAdmin ? 'Admin' : user.name;

    const { rows } = await pool.query(
      `INSERT INTO playlists (id, name, description, cover_url, track_ids, is_curated, user_id, created_by)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8) RETURNING *`,
      [
        id,
        name.trim(),
        description.trim(),
        coverUrl,
        JSON.stringify(Array.isArray(trackIds) ? trackIds : []),
        curatedFlag,
        user?.id || null,
        createdBy,
      ]
    );

    await logActivity('playlist', `${createdBy} created playlist "${name.trim()}"`);
    const r = rows[0];
    res.status(201).json({
      id: r.id,
      name: r.name,
      description: r.description,
      coverUrl: r.cover_url,
      trackIds: r.track_ids,
      isCurated: r.is_curated,
      userId: r.user_id,
      createdBy: r.created_by,
      createdAt: r.created_at,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/playlists/:id', requireUser, async (req, res) => {
  try {
    const { rows: existing } = await pool.query('SELECT * FROM playlists WHERE id = $1', [req.params.id]);
    const pl = existing[0];
    if (!pl) return res.status(404).json({ error: 'Playlist not found' });
    if (pl.user_id && pl.user_id !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own playlists.' });
    }

    const name = req.body.name !== undefined ? req.body.name.trim() || pl.name : pl.name;
    const description = req.body.description !== undefined ? req.body.description.trim() : pl.description;
    const trackIds = Array.isArray(req.body.trackIds) ? req.body.trackIds : pl.track_ids;
    const coverUrl = trackIds[0] ? `/api/tracks/${trackIds[0]}/cover` : '/api/tracks/default-cover';

    const { rows } = await pool.query(
      `UPDATE playlists SET name = $1, description = $2, track_ids = $3::jsonb, cover_url = $4
       WHERE id = $5 RETURNING *`,
      [name, description, JSON.stringify(trackIds), coverUrl, pl.id]
    );

    const r = rows[0];
    res.json({
      id: r.id,
      name: r.name,
      description: r.description,
      coverUrl: r.cover_url,
      trackIds: r.track_ids,
      isCurated: r.is_curated,
      userId: r.user_id,
      createdBy: r.created_by,
      createdAt: r.created_at,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/playlists/:id', async (req, res) => {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.replace(/^Bearer\s+/i, '').trim();
    const isAdmin = activeAdminTokens.has(token);
    const user = isAdmin ? null : await getUserFromRequest(req);
    if (!isAdmin && !user) return res.status(401).json({ error: 'Unauthorized' });

    const { rows } = await pool.query('SELECT * FROM playlists WHERE id = $1', [req.params.id]);
    const pl = rows[0];
    if (!pl) return res.status(404).json({ error: 'Playlist not found' });
    if (!isAdmin && pl.user_id !== user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await pool.query('DELETE FROM playlists WHERE id = $1', [pl.id]);
    await logActivity('playlist', `Deleted playlist "${pl.name}"`);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN AUTH & MANAGEMENT ---
app.post('/api/admin/login', (req, res) => {
  const { email, password } = req.body || {};
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    const token = uuidv4();
    activeAdminTokens.add(token);
    return res.json({
      token,
      admin: { email: ADMIN_EMAIL, name: 'Izon Hotspot Admin' },
    });
  }
  return res.status(401).json({ error: 'Invalid admin email or password' });
});

app.get('/api/admin/stats', requireAdmin, async (req, res) => {
  try {
    const [tracksRes, playlistsRes, usersRes, visitorsRes, genreRes, actRes] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'published')::int AS published,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
          COUNT(*) FILTER (WHERE status = 'hidden')::int AS hidden,
          COALESCE(SUM(plays), 0)::int AS plays,
          COALESCE(SUM(downloads), 0)::int AS downloads,
          COALESCE(SUM(likes), 0)::int AS likes
        FROM tracks
      `),
      pool.query('SELECT COUNT(*)::int AS total FROM playlists'),
      pool.query('SELECT COUNT(*)::int AS total FROM users'),
      pool.query('SELECT COUNT(*)::int AS total, COALESCE(SUM(visit_count), 0)::int AS views FROM visitors'),
      pool.query('SELECT genre, COUNT(*)::int AS count FROM tracks GROUP BY genre'),
      pool.query('SELECT id, type, message, created_at AS timestamp FROM activity ORDER BY created_at DESC LIMIT 20'),
    ]);

    const t = tracksRes.rows[0];
    const genreCounts = {};
    for (const r of genreRes.rows) genreCounts[r.genre] = r.count;

    res.json({
      totalTracks: t.total,
      publishedTracks: t.published,
      pendingTracks: t.pending,
      hiddenTracks: t.hidden,
      totalPlaylists: playlistsRes.rows[0].total,
      totalUsers: usersRes.rows[0].total,
      totalVisitors: visitorsRes.rows[0].total,
      totalPageViews: visitorsRes.rows[0].views,
      totalPlays: t.plays,
      totalDownloads: t.downloads,
      totalLikes: t.likes,
      genreCounts,
      activity: actRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN VISITORS MANAGEMENT ---
app.get('/api/admin/visitors', requireAdmin, async (req, res) => {
  try {
    const [summaryRes, listRes] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_visitors,
          COALESCE(SUM(visit_count), 0)::int AS total_page_views,
          COUNT(*) FILTER (WHERE last_seen >= CURRENT_DATE)::int AS today_visitors
        FROM visitors
      `),
      pool.query(`
        SELECT v.id, v.ip_address, v.user_agent, v.page, v.referrer, v.visit_count,
               v.first_seen, v.last_seen, u.name AS user_name, u.email AS user_email
        FROM visitors v
        LEFT JOIN users u ON u.id = v.user_id
        ORDER BY v.last_seen DESC
        LIMIT 150
      `),
    ]);

    const s = summaryRes.rows[0];
    res.json({
      totalVisitors: s.total_visitors,
      totalPageViews: s.total_page_views,
      todayVisitors: s.today_visitors,
      visitors: listRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/visitors/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM visitors WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/visitors', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM visitors');
    await logActivity('system', 'Admin cleared visitor logs');
    res.json({ cleared: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN ACCOUNTS (USERS) MANAGEMENT ---
app.get('/api/admin/users', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT u.id, u.name, u.email, u.role, COALESCE(u.status, 'active') AS status, u.created_at,
             (SELECT COUNT(*)::int FROM tracks t WHERE t.user_id = u.id) AS tracks_count,
             (SELECT COUNT(*)::int FROM playlists p WHERE p.user_id = u.id) AS playlists_count,
             (SELECT COUNT(*)::int FROM user_likes l WHERE l.user_id = u.id) AS likes_count
      FROM users u
      ORDER BY u.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/admin/users/:id/status', requireAdmin, async (req, res) => {
  try {
    const nextStatus = req.body?.status === 'suspended' ? 'suspended' : 'active';
    const { rows } = await pool.query(
      'UPDATE users SET status = $1 WHERE id = $2 RETURNING id, name, email, status',
      [nextStatus, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Account not found' });
    if (nextStatus === 'suspended') {
      await pool.query('DELETE FROM sessions WHERE user_id = $1', [req.params.id]);
    }
    await logActivity('user', `Admin set account ${rows[0].email} to ${nextStatus}`);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/users/:id', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id, email', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Account not found' });
    await logActivity('user', `Admin deleted account ${rows[0].email}`);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ADMIN FEEDBACK & COMMENTS MODERATION ---
app.get('/api/admin/feedback', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM admin_feedback ORDER BY created_at DESC LIMIT 200'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/admin/feedback/:id/status', requireAdmin, async (req, res) => {
  try {
    const status = req.body?.status === 'resolved' ? 'resolved' : 'open';
    const { rows } = await pool.query(
      'UPDATE admin_feedback SET status = $1 WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Message not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/feedback/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM admin_feedback WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/comments/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM track_comments WHERE id = $1', [req.params.id]);
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post(
  '/api/admin/tracks',
  requireAdmin,
  upload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const audioFile = req.files?.audio?.[0];
      const coverFile = req.files?.cover?.[0];

      if (!audioFile) {
        return res.status(400).json({ error: 'Audio file is required.' });
      }

      const {
        title,
        artist,
        album = 'Single',
        genre = GENRES[0],
        year = new Date().getFullYear(),
        duration = 180,
        bpm = 112,
        description = '',
        lyrics = '',
        status = 'published',
        featured = 'false',
        availableFormats,
      } = req.body;

      if (!title?.trim() || !artist?.trim()) {
        return res.status(400).json({ error: 'Track title and artist name are required.' });
      }

      const ext = path.extname(audioFile.originalname).replace('.', '').toLowerCase() || 'mp3';
      let formats = ['mp3', 'wav', 'flac', 'ogg', 'm4a'];
      if (availableFormats) {
        try {
          const parsed = typeof availableFormats === 'string' ? JSON.parse(availableFormats) : availableFormats;
          if (Array.isArray(parsed) && parsed.length > 0) formats = parsed;
        } catch {}
      }
      if (!formats.includes(ext)) formats.unshift(ext);

      const coverData = coverFile
        ? coverFile.buffer
        : generateCoverSvgBuffer({
            title: title.trim(),
            artist: artist.trim(),
            genre,
            paletteIndex: Math.floor(Math.random() * 6),
          });
      const coverMime = coverFile ? coverFile.mimetype || 'image/jpeg' : 'image/svg+xml';

      const id = uuidv4();
      const { rows } = await pool.query(
        `INSERT INTO tracks (
          id, title, artist, album, genre, year, duration, bpm, description, lyrics,
          audio_data, audio_mime, cover_data, cover_mime, original_format,
          available_formats, file_size_bytes, featured, status, uploaded_by
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15,
          $16::jsonb, $17, $18, $19, 'Admin'
        ) RETURNING id, title, artist, album, genre, year, duration, bpm, description, lyrics,
                    original_format, available_formats, file_size_bytes, plays, downloads, likes,
                    featured, status, uploaded_by, user_id, created_at, updated_at`,
        [
          id,
          title.trim(),
          artist.trim(),
          album.trim() || 'Single',
          genre,
          Number(year) || new Date().getFullYear(),
          Number(duration) || 180,
          Number(bpm) || 112,
          description.trim(),
          lyrics.trim(),
          audioFile.buffer,
          audioFile.mimetype || getMimeType(ext),
          coverData,
          coverMime,
          ext,
          JSON.stringify(formats),
          audioFile.size,
          featured === true || featured === 'true',
          status,
        ]
      );

      await logActivity('upload', `Admin added "${title.trim()}" by ${artist.trim()}`);
      res.status(201).json(mapTrackRow(rows[0]));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

app.put(
  '/api/admin/tracks/:id',
  requireAdmin,
  upload.fields([
    { name: 'audio', maxCount: 1 },
    { name: 'cover', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const { rows: existing } = await pool.query('SELECT * FROM tracks WHERE id = $1', [req.params.id]);
      const track = existing[0];
      if (!track) return res.status(404).json({ error: 'Track not found' });

      const {
        title,
        artist,
        album,
        genre,
        year,
        bpm,
        description,
        lyrics,
        status,
        featured,
      } = req.body;

      const audioFile = req.files?.audio?.[0];
      const coverFile = req.files?.cover?.[0];

      const { rows } = await pool.query(
        `UPDATE tracks SET
          title = $1,
          artist = $2,
          album = $3,
          genre = $4,
          year = $5,
          bpm = $6,
          description = $7,
          lyrics = $8,
          status = $9,
          featured = $10,
          audio_data = COALESCE($11, audio_data),
          audio_mime = COALESCE($12, audio_mime),
          file_size_bytes = COALESCE($13, file_size_bytes),
          cover_data = COALESCE($14, cover_data),
          cover_mime = COALESCE($15, cover_mime),
          updated_at = NOW()
        WHERE id = $16
        RETURNING id, title, artist, album, genre, year, duration, bpm, description, lyrics,
                  original_format, available_formats, file_size_bytes, plays, downloads, likes,
                  featured, status, uploaded_by, user_id, created_at, updated_at`,
        [
          title !== undefined ? title.trim() : track.title,
          artist !== undefined ? artist.trim() : track.artist,
          album !== undefined ? album.trim() : track.album,
          genre !== undefined ? genre : track.genre,
          year !== undefined ? Number(year) || track.year : track.year,
          bpm !== undefined ? Number(bpm) || track.bpm : track.bpm,
          description !== undefined ? description : track.description,
          lyrics !== undefined ? lyrics : track.lyrics,
          status !== undefined ? status : track.status,
          featured !== undefined ? featured === true || featured === 'true' : track.featured,
          audioFile ? audioFile.buffer : null,
          audioFile ? audioFile.mimetype : null,
          audioFile ? audioFile.size : null,
          coverFile ? coverFile.buffer : null,
          coverFile ? coverFile.mimetype : null,
          track.id,
        ]
      );

      await logActivity('edit', `Admin updated "${rows[0].title}"`);
      res.json(mapTrackRow(rows[0]));
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
);

app.patch('/api/admin/tracks/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status, featured } = req.body;
    const { rows } = await pool.query(
      `UPDATE tracks SET
        status = COALESCE($1, status),
        featured = COALESCE($2, featured),
        updated_at = NOW()
      WHERE id = $3
      RETURNING id, title, artist, album, genre, year, duration, bpm, description, lyrics,
                original_format, available_formats, file_size_bytes, plays, downloads, likes,
                featured, status, uploaded_by, user_id, created_at, updated_at`,
      [status || null, featured !== undefined ? Boolean(featured) : null, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Track not found' });
    await logActivity('edit', `Admin updated status/featured for "${rows[0].title}"`);
    res.json(mapTrackRow(rows[0]));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/tracks/:id', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM tracks WHERE id = $1 RETURNING id, title, artist', [
      req.params.id,
    ]);
    if (!rows[0]) return res.status(404).json({ error: 'Track not found' });

    await logActivity('delete', `Admin deleted "${rows[0].title}" by ${rows[0].artist}`);
    res.json({ deleted: true, id: rows[0].id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query("SELECT value FROM settings WHERE key = 'site'");
    const current = rows[0]?.value || {};
    const updated = {
      ...current,
      ...(req.body.siteName !== undefined ? { siteName: req.body.siteName } : {}),
      ...(req.body.tagline !== undefined ? { tagline: req.body.tagline } : {}),
      ...(req.body.announcement !== undefined ? { announcement: req.body.announcement } : {}),
      ...(req.body.requireApproval !== undefined ? { requireApproval: Boolean(req.body.requireApproval) } : {}),
      ...(req.body.featuredTrackId !== undefined ? { featuredTrackId: req.body.featuredTrackId } : {}),
    };

    await pool.query(
      `INSERT INTO settings (key, value) VALUES ('site', $1::jsonb)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [JSON.stringify(updated)]
    );
    await logActivity('settings', 'Admin updated site settings');
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve built client in production (handles /izon-admin and all client routes)
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Izon Hotspot server connected to PostgreSQL izon_music_db on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to PostgreSQL izon_music_db:', err.message);
    process.exit(1);
  });
