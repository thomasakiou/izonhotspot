/**
 * Generates a playable 16-bit PCM WAV Buffer with an Izon-inspired musical groove
 * (pentatonic highlife melody, talking drum pitch sweep, agogo bell, and warm bass).
 */
export function generateIzonWavBuffer(options = {}) {
  const {
    bpm = 112,
    rootHz = 261.63,
    durationSec = 20,
    style = 'owigiri',
    seed = 1,
  } = options;

  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  const scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];
  const beatSec = 60 / bpm;
  const sixteenthSec = beatSec / 4;

  const melodyPattern = [];
  for (let i = 0; i < 16; i++) {
    const idx = (i * 3 + seed * 5 + (i % 4 === 0 ? 0 : 2)) % scale.length;
    melodyPattern.push(scale[idx]);
  }

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const step = Math.floor(t / sixteenthSec);
    const stepTime = t % sixteenthSec;
    const beatTime = t % beatSec;

    let masterEnv = 1;
    if (t < 0.4) masterEnv = t / 0.4;
    else if (t > durationSec - 1.2) masterEnv = Math.max(0, (durationSec - t) / 1.2);

    const noteFreq = rootHz * melodyPattern[step % melodyPattern.length];
    const pluckEnv = Math.exp(-stepTime * (style === 'gospel' ? 4.5 : 9.0));
    const melody =
      (Math.sin(2 * Math.PI * noteFreq * t) * 0.65 +
        Math.sin(2 * Math.PI * noteFreq * 2 * t) * 0.25 +
        Math.sin(2 * Math.PI * noteFreq * 3 * t) * 0.1) *
      pluckEnv *
      0.32;

    const bassFreq = (rootHz / 2) * (step % 16 < 8 ? 1 : 3 / 4);
    const bassEnv = Math.exp(-(t % (beatSec * 2)) * 3.5);
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * bassEnv * 0.28;

    const kickEnv = Math.exp(-beatTime * 18);
    const kickFreq = 58 + 75 * Math.exp(-beatTime * 28);
    const kick = Math.sin(2 * Math.PI * kickFreq * beatTime) * kickEnv * 0.35;

    const bellSteps = [0, 3, 6, 8, 11, 14];
    let bell = 0;
    if (bellSteps.includes(step % 16)) {
      const bellFreq = step % 8 === 0 ? 880 : 1174.66;
      const bellEnv = Math.exp(-stepTime * 22);
      bell = Math.sin(2 * Math.PI * bellFreq * t) * bellEnv * 0.12;
    }

    let pad = 0;
    if (style === 'gospel' || style === 'afro') {
      pad =
        (Math.sin(2 * Math.PI * (rootHz * 0.5) * t) +
          Math.sin(2 * Math.PI * (rootHz * 0.625) * t) +
          Math.sin(2 * Math.PI * (rootHz * 0.75) * t)) *
        0.06;
    }

    let sample = (melody + bass + kick + bell + pad) * masterEnv;
    sample = Math.max(-0.95, Math.min(0.95, sample));
    buffer.writeInt16LE(Math.floor(sample * 32767), 44 + i * 2);
  }

  return { buffer, durationSec, sizeBytes: buffer.length };
}

/**
 * Generates an SVG cover art Buffer for a track or playlist.
 */
export function generateCoverSvgBuffer({ title, artist, genre, paletteIndex = 0 }) {
  const palettes = [
    ['#0f172a', '#10b981', '#f59e0b'],
    ['#1e1b4b', '#ec4899', '#f97316'],
    ['#042f2e', '#14b8a6', '#eab308'],
    ['#31102f', '#f43f5e', '#fbbf24'],
    ['#0c1a2e', '#38bdf8', '#22c55e'],
    ['#27170e', '#ea580c', '#facc15'],
  ];
  const [bg, c1, c2] = palettes[paletteIndex % palettes.length];
  const safeTitle = escapeXml(title.slice(0, 26));
  const safeArtist = escapeXml(artist.slice(0, 28));
  const safeGenre = escapeXml((genre || 'IZON').toUpperCase());

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="55%" stop-color="${c1}" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="${c2}" stop-opacity="0.88"/>
    </linearGradient>
    <radialGradient id="orb" cx="75%" cy="25%" r="55%">
      <stop offset="0%" stop-color="${c2}" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="500" height="500" fill="url(#g)"/>
  <rect width="500" height="500" fill="url(#orb)"/>
  <g opacity="0.16" stroke="#ffffff" fill="none" stroke-width="2">
    <circle cx="250" cy="210" r="140"/>
    <circle cx="250" cy="210" r="105"/>
    <circle cx="250" cy="210" r="70"/>
    <path d="M0 360 Q125 320 250 360 T500 360"/>
    <path d="M0 385 Q125 345 250 385 T500 385"/>
  </g>
  <rect x="32" y="32" rx="14" ry="14" width="146" height="30" fill="#000000" fill-opacity="0.45"/>
  <text x="48" y="52" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" fill="${c2}" letter-spacing="1.5">${safeGenre}</text>
  <text x="36" y="405" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="800" fill="#ffffff">${safeTitle}</text>
  <text x="36" y="442" font-family="system-ui, -apple-system, sans-serif" font-size="19" font-weight="500" fill="#e2e8f0">${safeArtist}</text>
  <text x="36" y="472" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" fill="${c2}" letter-spacing="2">IZON HOTSPOT</text>
</svg>`;

  return Buffer.from(svg, 'utf8');
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
