import pg from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { generateCoverSvgBuffer, generateIzonWavBuffer } from './audioGen.js';

const { Pool } = pg;

export const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.PGHOST || 'localhost',
        port: Number(process.env.PGPORT || 5432),
        database: process.env.PGDATABASE || 'izon_music_db',
        user: process.env.PGUSER || 'postgres',
        password: process.env.PGPASSWORD || 'postgres',
      }
);

export const GENRES = [
  'Owigiri',
  'Izon Highlife',
  'Egbelegbele',
  'Ijaw Gospel',
  'Afro-Izon Fusion',
  'Agene',
  'Storytelling & Folk',
];

export const AUDIO_FORMATS = [
  { id: 'mp3', label: 'MP3', quality: '320 kbps', badge: 'Popular' },
  { id: 'wav', label: 'WAV', quality: '16-bit Lossless', badge: 'Studio' },
  { id: 'flac', label: 'FLAC', quality: '24-bit Lossless', badge: 'Hi-Res' },
  { id: 'ogg', label: 'OGG', quality: '256 kbps Vorbis', badge: 'Web' },
  { id: 'm4a', label: 'M4A', quality: '256 kbps AAC', badge: 'Apple/Mobile' },
];

const SEED_TRACKS = [
  {
    title: 'Ebiere (Beautiful One)',
    artist: 'Perewari & The Niger Delta Band',
    album: 'Rivers of Gold',
    genre: 'Owigiri',
    year: 2025,
    bpm: 118,
    rootHz: 261.63,
    style: 'owigiri',
    plays: 14820,
    downloads: 4310,
    likes: 1290,
    featured: true,
    description: 'A jubilant Izon Owigiri celebration song honoring beauty, resilience, and riverine heritage.',
    lyrics: 'Ebiere oh, tari mi bo...\nFrom the creeks to the open sea,\nDance to the talking drum, our Izon spirit is free.',
  },
  {
    title: 'Owigiri Night Dance',
    artist: 'Chief Timipreye',
    album: 'Moonlight in Izonland',
    genre: 'Owigiri',
    year: 2024,
    bpm: 124,
    rootHz: 293.66,
    style: 'owigiri',
    plays: 11240,
    downloads: 3580,
    likes: 940,
    featured: false,
    description: 'Classic high-energy Izon Owigiri groove driven by agogo bells and talking drum.',
    lyrics: 'Play the drum till morning light,\nIzon people gather under the stars tonight.',
  },
  {
    title: 'Tamarau Mi (Thank You God)',
    artist: 'Preye Orokpo',
    album: 'Grace on the Waters',
    genre: 'Ijaw Gospel',
    year: 2025,
    bpm: 96,
    rootHz: 220.0,
    style: 'gospel',
    plays: 18450,
    downloads: 6120,
    likes: 2150,
    featured: true,
    description: 'Soulful Izon worship anthem blending choir harmonies with gentle highlife guitars.',
    lyrics: 'Tamarau mi, mi bo mo,\nYour grace carries our canoes through every storm.',
  },
  {
    title: 'Creekside Highlife',
    artist: 'Bomo Sounds',
    album: 'Delta Breeze',
    genre: 'Izon Highlife',
    year: 2024,
    bpm: 108,
    rootHz: 246.94,
    style: 'owigiri',
    plays: 9320,
    downloads: 2890,
    likes: 760,
    featured: false,
    description: 'Smooth palm-wine and electric guitar highlife straight from the Niger Delta.',
    lyrics: 'Paddle slow along the tide,\nWith good music and friends by our side.',
  },
  {
    title: 'Egbelegbele War Drum',
    artist: 'Kala-Izon Ensemble',
    album: 'Ancestral Echoes',
    genre: 'Egbelegbele',
    year: 2023,
    bpm: 132,
    rootHz: 196.0,
    style: 'owigiri',
    plays: 7650,
    downloads: 2140,
    likes: 610,
    featured: false,
    description: 'Ceremonial masquerade percussion and royal chants of the Izon nation.',
    lyrics: 'Hear the ancient drum call the brave,\nHonor the elders who paved the way.',
  },
  {
    title: 'Yenagoa Sunset',
    artist: 'Doupere Vibes',
    album: 'New Delta Wave',
    genre: 'Afro-Izon Fusion',
    year: 2026,
    bpm: 114,
    rootHz: 277.18,
    style: 'afro',
    plays: 16200,
    downloads: 5040,
    likes: 1680,
    featured: true,
    description: 'Modern Afrobeats meets traditional Izon percussion and melodic hooks.',
    lyrics: 'Golden sky over Yenagoa town,\nTurn the bass up, we never backing down.',
  },
  {
    title: 'Keni Keni (One by One)',
    artist: 'Mama Timi',
    album: 'Tales by the Mangrove',
    genre: 'Storytelling & Folk',
    year: 2024,
    bpm: 100,
    rootHz: 233.08,
    style: 'gospel',
    plays: 5410,
    downloads: 1730,
    likes: 490,
    featured: false,
    description: 'Acoustic folk storytelling teaching unity and patience across all Izon communities.',
    lyrics: 'Keni keni, step by step we build the home,\nNo matter how far across the sea we roam.',
  },
  {
    title: 'Agene River Cruise',
    artist: 'Owei & The Paddlers',
    album: 'Forcados Rhythm',
    genre: 'Agene',
    year: 2025,
    bpm: 120,
    rootHz: 311.13,
    style: 'owigiri',
    plays: 6890,
    downloads: 1980,
    likes: 530,
    featured: false,
    description: 'Upbeat Agene dance rhythm celebrating fishing festivals and community feasts.',
    lyrics: 'Row together, sing together,\nIzon spirit shines in any weather.',
  },
  {
    title: 'Amayanabo Praise',
    artist: 'Singing Sisters of Izon',
    album: 'Kingdom Worship',
    genre: 'Ijaw Gospel',
    year: 2025,
    bpm: 98,
    rootHz: 261.63,
    style: 'gospel',
    plays: 8940,
    downloads: 3120,
    likes: 880,
    featured: false,
    description: 'Uplifting brass-backed gospel chorus sung in rich Izon harmony.',
    lyrics: 'Lift your voice across the bay,\nGive thanks for another blessed day.',
  },
  {
    title: 'Delta Gold',
    artist: 'Tari Flow',
    album: 'Izon Rising',
    genre: 'Afro-Izon Fusion',
    year: 2026,
    bpm: 116,
    rootHz: 293.66,
    style: 'afro',
    plays: 12750,
    downloads: 4190,
    likes: 1410,
    featured: false,
    description: 'Crisp Afro-fusion anthem spotlighting young Izon producers and vocalists.',
    lyrics: 'We are the pulse of the Niger Delta,\nShining bright like Delta gold.',
  },
];

export async function initDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS visitors (
      id UUID PRIMARY KEY,
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      page TEXT NOT NULL DEFAULT '/',
      referrer TEXT NOT NULL DEFAULT '',
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      visit_count INTEGER NOT NULL DEFAULT 1,
      first_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS tracks (
      id UUID PRIMARY KEY,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      album TEXT NOT NULL DEFAULT 'Single',
      genre TEXT NOT NULL,
      year INTEGER NOT NULL DEFAULT 2026,
      duration INTEGER NOT NULL DEFAULT 20,
      bpm INTEGER NOT NULL DEFAULT 112,
      description TEXT NOT NULL DEFAULT '',
      lyrics TEXT NOT NULL DEFAULT '',
      audio_data BYTEA NOT NULL,
      audio_mime TEXT NOT NULL,
      cover_data BYTEA NOT NULL,
      cover_mime TEXT NOT NULL,
      original_format TEXT NOT NULL,
      available_formats JSONB NOT NULL,
      file_size_bytes INTEGER NOT NULL,
      plays INTEGER NOT NULL DEFAULT 0,
      downloads INTEGER NOT NULL DEFAULT 0,
      likes INTEGER NOT NULL DEFAULT 0,
      featured BOOLEAN NOT NULL DEFAULT FALSE,
      status TEXT NOT NULL DEFAULT 'published',
      uploaded_by TEXT NOT NULL DEFAULT 'Community Artist',
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS user_likes (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      track_id UUID NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, track_id)
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      cover_url TEXT NOT NULL DEFAULT '',
      track_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_curated BOOLEAN NOT NULL DEFAULT FALSE,
      user_id UUID REFERENCES users(id) ON DELETE CASCADE,
      created_by TEXT NOT NULL DEFAULT 'Listener',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity (
      id UUID PRIMARY KEY,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS track_comments (
      id UUID PRIMARY KEY,
      track_id UUID NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      author_name TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS admin_feedback (
      id UUID PRIMARY KEY,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      sender_name TEXT NOT NULL,
      sender_email TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General Feedback',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM tracks');
  if (rows[0].count === 0) {
    const seededIds = [];
    for (let idx = 0; idx < SEED_TRACKS.length; idx++) {
      const seed = SEED_TRACKS[idx];
      const id = uuidv4();
      seededIds.push(id);

      const { buffer: audioBuf, durationSec, sizeBytes } = generateIzonWavBuffer({
        bpm: seed.bpm,
        rootHz: seed.rootHz,
        durationSec: 20,
        style: seed.style,
        seed: idx + 1,
      });

      const coverBuf = generateCoverSvgBuffer({
        title: seed.title,
        artist: seed.artist,
        genre: seed.genre,
        paletteIndex: idx,
      });

      await pool.query(
        `INSERT INTO tracks (
          id, title, artist, album, genre, year, duration, bpm, description, lyrics,
          audio_data, audio_mime, cover_data, cover_mime, original_format,
          available_formats, file_size_bytes, plays, downloads, likes, featured,
          status, uploaded_by, created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15,
          $16::jsonb, $17, $18, $19, $20, $21,
          $22, $23, $24
        )`,
        [
          id,
          seed.title,
          seed.artist,
          seed.album,
          seed.genre,
          seed.year,
          durationSec,
          seed.bpm,
          seed.description,
          seed.lyrics,
          audioBuf,
          'audio/wav',
          coverBuf,
          'image/svg+xml',
          'wav',
          JSON.stringify(['mp3', 'wav', 'flac', 'ogg', 'm4a']),
          sizeBytes,
          seed.plays,
          seed.downloads,
          seed.likes,
          seed.featured,
          'published',
          'Izon Hotspot Curators',
          new Date(Date.now() - (SEED_TRACKS.length - idx) * 86400000).toISOString(),
        ]
      );
    }

    const curatedPlaylists = [
      {
        name: 'Owigiri Classics & Dance',
        description: 'High-energy Owigiri & Agene rhythms uniting the Izon nation.',
        coverUrl: `/api/tracks/${seededIds[0]}/cover`,
        trackIds: [seededIds[0], seededIds[1], seededIds[7]],
      },
      {
        name: 'Sunday Ijaw Gospel',
        description: 'Uplifting Izon worship songs for peace and praise.',
        coverUrl: `/api/tracks/${seededIds[2]}/cover`,
        trackIds: [seededIds[2], seededIds[8], seededIds[6]],
      },
      {
        name: 'Afro-Izon New Wave',
        description: 'Fresh Niger Delta Afro-fusion and modern highlife hits.',
        coverUrl: `/api/tracks/${seededIds[5]}/cover`,
        trackIds: [seededIds[5], seededIds[9], seededIds[3]],
      },
    ];

    for (const pl of curatedPlaylists) {
      await pool.query(
        `INSERT INTO playlists (id, name, description, cover_url, track_ids, is_curated, created_by)
         VALUES ($1, $2, $3, $4, $5::jsonb, TRUE, 'Admin')`,
        [uuidv4(), pl.name, pl.description, pl.coverUrl, JSON.stringify(pl.trackIds)]
      );
    }

    const defaultSettings = {
      siteName: 'Izon Hotspot',
      tagline: 'One Unified Home for Izon & Ijaw Music — Stream, Upload & Download',
      announcement: 'Welcome to Izon Hotspot! Stream freely anytime — create a free account to upload, like & build playlists.',
      requireApproval: false,
      featuredTrackId: seededIds[0],
    };

    await pool.query(
      `INSERT INTO settings (key, value) VALUES ('site', $1::jsonb)
       ON CONFLICT (key) DO NOTHING`,
      [JSON.stringify(defaultSettings)]
    );

    await logActivity('system', 'PostgreSQL database izon_music_db initialized with 10 unified Izon tracks');
  }
}

export async function logActivity(type, message) {
  await pool.query(
    'INSERT INTO activity (id, type, message) VALUES ($1, $2, $3)',
    [uuidv4(), type, message]
  );
}

export function mapTrackRow(row) {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    album: row.album,
    genre: row.genre,
    year: row.year,
    duration: row.duration,
    bpm: row.bpm,
    description: row.description,
    lyrics: row.lyrics,
    audioUrl: `/api/tracks/${row.id}/audio`,
    coverUrl: `/api/tracks/${row.id}/cover?v=${new Date(row.updated_at || row.created_at || Date.now()).getTime()}`,
    originalFormat: row.original_format,
    availableFormats: row.available_formats,
    fileSizeBytes: row.file_size_bytes,
    plays: row.plays,
    downloads: row.downloads,
    likes: row.likes,
    featured: row.featured,
    status: row.status,
    uploadedBy: row.uploaded_by,
    userId: row.user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
