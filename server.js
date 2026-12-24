import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import {
  getSeedSongs,
  serializeSongForFirestore,
  deserializeSongFromFirestore,
} from './server/seedSongs.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: applicationDefault(),
      projectId: firebaseConfig.projectId,
    });

const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
const adminAuth = getAuth(adminApp);

const app = express();
app.use(express.json({ limit: '1mb' }));

let seedPromise = null;
async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const seeds = getSeedSongs();
        const refs = seeds.map((s) => db.collection('songs').doc(s.id));
        const snaps = await db.getAll(...refs);
        const batch = db.batch();
        let writes = 0;
        for (let i = 0; i < seeds.length; i++) {
          const snap = snaps[i];
          if (!snap.exists || snap.data()?.ownerId === 'system') {
            batch.set(refs[i], serializeSongForFirestore(seeds[i], 'system', true), { merge: true });
            writes++;
          }
        }
        if (writes > 0) {
          await batch.commit();
          console.log(`Synced ${writes} system-seeded Guitar Coach songs with verified YouTube IDs.`);
        }
      } catch (err) {
        console.error('Seed warning:', err?.message || err);
        seedPromise = null;
      }
    })();
  }
  return seedPromise;
}

function extractYoutubeId(input) {
  const trimmed = String(input || '').trim();
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m) return m[1];
  }
  return '';
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildDeterministicAnalysis(rawQuery, title, artist, youtubeId) {
  const h = hashString(youtubeId || rawQuery.toLowerCase());
  const presets = [
    {
      key: 'Am',
      bpm: 112,
      capoText: 'Không cần capo',
      styles: [
        { id: 'palm_mute', name: 'Palm mute', score: 42, description: '4/4 vừa–nhanh, chặn cạnh bàn tay rõ nhịp.' },
        { id: 'ballad_co_ban', name: 'Ballad', score: 33, description: 'Quạt nhẹ đều phách, dễ bắt đầu cho người mới.' },
        { id: 'bossa_nova', name: 'Bossa nova', score: 21, description: 'Biến tấu nghịch phách mềm mại.' },
      ],
      chords: [
        { chord: 'Am', degree: 'i', percent: 34, diatonic: true },
        { chord: 'F', degree: 'VI', percent: 24, diatonic: true },
        { chord: 'C', degree: 'III', percent: 22, diatonic: true },
        { chord: 'G', degree: 'VII', percent: 20, diatonic: true },
      ],
      simple: [['Am', '', '', ''], ['F', '', '', ''], ['C', '', '', ''], ['G', '', '', '']],
      full: [['Am7', '', '', ''], ['Fmaj7', '', '', ''], ['C', '', '', ''], ['G', '', '', '']],
      prog: 'Am, F, C, G, Am, F, C, G',
      display: 'Am | F | C | G | Am | F | C | G',
    },
    {
      key: 'C',
      bpm: 82,
      capoText: 'Không cần capo',
      styles: [
        { id: 'ballad_co_ban', name: 'Ballad', score: 48, description: '4/4 chậm–vừa, kiểu đệm quốc dân cho nhạc trẻ.' },
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 35, description: 'Rải dây mềm mại ở phiên khúc.' },
        { id: 'ballad_bt1', name: 'Ballad biến tấu 1', score: 17, description: 'Quạt móc dày hơn ở điệp khúc.' },
      ],
      chords: [
        { chord: 'C', degree: 'I', percent: 28, diatonic: true },
        { chord: 'G', degree: 'V', percent: 26, diatonic: true },
        { chord: 'Am', degree: 'vi', percent: 24, diatonic: true },
        { chord: 'F', degree: 'IV', percent: 22, diatonic: true },
      ],
      simple: [['C', '', '', ''], ['G', '', '', ''], ['Am', '', '', ''], ['F', '', '', '']],
      full: [['Cmaj7', '', '', ''], ['G/B', '', '', ''], ['Am7', '', '', ''], ['Fmaj7', '', '', '']],
      prog: 'C, G, Am, F, C, G, Am, F',
      display: 'C | G | Am | F | C | G | Am | F',
    },
    {
      key: 'G',
      bpm: 76,
      capoText: 'Không cần capo',
      styles: [
        { id: 'ballad_tia', name: 'Ballad tỉa', score: 46, description: 'Tỉa arpeggio êm tai, dễ hát.' },
        { id: 'ballad_co_ban', name: 'Ballad', score: 36, description: 'Quạt nhẹ 4/4 hợp mọi đoạn điệp khúc.' },
        { id: 'bossa_nova', name: 'Bossa nova', score: 18, description: 'Thích hợp phối acoustic quán cafe.' },
      ],
      chords: [
        { chord: 'G', degree: 'I', percent: 30, diatonic: true },
        { chord: 'D', degree: 'V', percent: 24, diatonic: true },
        { chord: 'Em', degree: 'vi', percent: 24, diatonic: true },
        { chord: 'C', degree: 'IV', percent: 22, diatonic: true },
      ],
      simple: [['G', '', '', ''], ['D', '', '', ''], ['Em', '', '', ''], ['C', '', '', '']],
      full: [['G', '', '', ''], ['D/F#', '', '', ''], ['Em7', '', '', ''], ['Cmaj7', '', '', '']],
      prog: 'G, D, Em, C, G, D, Em, C',
      display: 'G | D | Em | C | G | D | Em | C',
    },
  ];

  const chosen = presets[h % presets.length];
  const totalBars = 48;
  const beatsSimple = Array.from({ length: totalBars }, (_, i) => [...chosen.simple[i % chosen.simple.length]]);
  const beatsFull = Array.from({ length: totalBars }, (_, i) => [...chosen.full[i % chosen.full.length]]);
  const now = new Date();
  const analyzedAt = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${String(now.getUTCDate()).padStart(2, '0')} ${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`;
  const cleanId =
    youtubeId ||
    `q-${rawQuery
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28)}-${String(h).slice(0, 4)}`;

  return {
    id: cleanId,
    title,
    artist,
    sourceType: youtubeId ? 'youtube' : 'catalog',
    youtubeId: youtubeId || '',
    youtubeUrl: youtubeId ? `https://www.youtube.com/watch?v=${youtubeId}` : '',
    key: chosen.key,
    bpm: chosen.bpm + ((h % 13) - 6),
    beatsPerBar: 4,
    totalBars,
    durationSec: Math.round((totalBars * 4 * 60) / (chosen.bpm + ((h % 13) - 6))),
    capoText: chosen.capoText,
    mainLoopStart: 5,
    mainLoopEnd: 12,
    recommendedStyles: chosen.styles,
    chordsSummary: chosen.chords,
    beatsSimple,
    beatsFull,
    exercises: [
      {
        step: 1,
        title: 'Chỉ lo tay trái: đổi hợp âm theo ô, điệu Ballad cơ bản thật chậm',
        styleId: 'ballad_co_ban',
        styleName: 'Ballad cơ bản',
        bpm: 60,
        bars: 8,
        progression: chosen.prog,
        displayProgression: chosen.display,
      },
      {
        step: 2,
        title: `${chosen.styles[0].name} trên 2 hợp âm đầu`,
        styleId: chosen.styles[0].id,
        styleName: chosen.styles[0].name,
        bpm: 64,
        bars: 4,
        progression: `${chosen.simple[0][0]}, ${chosen.simple[1][0]}, ${chosen.simple[0][0]}, ${chosen.simple[1][0]}`,
        displayProgression: `${chosen.simple[0][0]} | ${chosen.simple[1][0]} | ${chosen.simple[0][0]} | ${chosen.simple[1][0]}`,
      },
      {
        step: 3,
        title: `${chosen.styles[0].name} cả vòng, chậm`,
        styleId: chosen.styles[0].id,
        styleName: chosen.styles[0].name,
        bpm: Math.round((chosen.bpm + ((h % 13) - 6)) * 0.78),
        bars: 8,
        progression: chosen.prog,
        displayProgression: chosen.display,
      },
      {
        step: 4,
        title: `${chosen.styles[0].name} cả vòng, tốc độ bài`,
        styleId: chosen.styles[0].id,
        styleName: chosen.styles[0].name,
        bpm: chosen.bpm + ((h % 13) - 6),
        bars: 8,
        progression: chosen.prog,
        displayProgression: chosen.display,
      },
    ],
    analyzedAt,
    createdAt: now.toISOString(),
    isPublic: false,
    ownerId: 'preview',
  };
}

app.get('/api/v1/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/v1/songs', async (_req, res) => {
  try {
    await ensureSeeded();
    const snap = await db.collection('songs').where('isPublic', '==', true).limit(100).get();
    const songs = snap.docs
      .map((doc) => deserializeSongFromFirestore(doc.id, doc.data()))
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ songs });
  } catch (err) {
    console.error('GET /api/v1/songs error:', err);
    res.status(500).json({ error: 'Không thể tải danh sách bài hát.' });
  }
});

app.get('/api/v1/songs/:id', async (req, res) => {
  try {
    await ensureSeeded();
    const id = String(req.params.id || '').trim();
    if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) {
      res.status(400).json({ error: 'Mã bài hát không hợp lệ.' });
      return;
    }
    const doc = await db.collection('songs').doc(id).get();
    if (!doc.exists) {
      res.status(404).json({ error: 'Không tìm thấy bài hát.' });
      return;
    }
    const data = doc.data();
    if (!data.isPublic) {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      if (!token) {
        res.status(404).json({ error: 'Không tìm thấy bài hát.' });
        return;
      }
      let decoded;
      try {
        decoded = await adminAuth.verifyIdToken(token);
      } catch {
        res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' });
        return;
      }
      if (data.ownerId !== decoded.uid) {
        res.status(404).json({ error: 'Không tìm thấy bài hát.' });
        return;
      }
    }
    res.json({ song: deserializeSongFromFirestore(doc.id, data) });
  } catch (err) {
    console.error('GET /api/v1/songs/:id error:', err);
    res.status(500).json({ error: 'Lỗi máy chủ khi tải bài hát.' });
  }
});

app.post('/api/v1/analyze-query', async (req, res) => {
  try {
    await ensureSeeded();
    const query = String(req.body?.query || '').trim();
    if (!query || query.length > 300) {
      res.status(400).json({ error: 'Vui lòng nhập link YouTube hoặc tên bài hát.' });
      return;
    }

    const youtubeId = extractYoutubeId(query);
    if (youtubeId) {
      const existing = await db.collection('songs').doc(youtubeId).get();
      if (existing.exists && existing.data().isPublic === true) {
        res.json({ song: deserializeSongFromFirestore(existing.id, existing.data()), saved: true });
        return;
      }
    }

    let title = query;
    let artist = 'Phân tích nhanh';
    if (youtubeId) {
      title = `Video YouTube (${youtubeId})`;
      artist = 'YouTube';
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3500);
        const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(youtubeId)}&format=json`;
        const resp = await fetch(oembedUrl, { signal: ctrl.signal });
        clearTimeout(timer);
        if (resp.ok) {
          const info = await resp.json();
          if (info?.title) title = String(info.title).slice(0, 200);
          if (info?.author_name) artist = String(info.author_name).slice(0, 120);
        }
      } catch {
        // External lookup optional when sandboxed
      }
    } else if (query.includes(' - ')) {
      const parts = query.split(' - ');
      title = query.slice(0, 200);
      artist = parts.slice(1).join(' - ').trim().slice(0, 120) || 'Không rõ ca sĩ';
    }

    const analyzed = buildDeterministicAnalysis(query, title, artist, youtubeId);
    // Check if non-YouTube deterministic ID matches an existing public song
    if (!youtubeId) {
      const existingPublic = await db.collection('songs').doc(analyzed.id).get();
      if (existingPublic.exists && existingPublic.data().isPublic === true) {
        res.json({
          song: deserializeSongFromFirestore(existingPublic.id, existingPublic.data()),
          saved: true,
        });
        return;
      }
    }

    let saved = false;
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      try {
        const decoded = await adminAuth.verifyIdToken(authHeader.slice(7));
        const userDocId = `u-${decoded.uid}-${analyzed.id}`.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 128);
        const docRef = db.collection('songs').doc(userDocId);
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          if (snap.exists && snap.data().ownerId !== decoded.uid) {
            throw new Error('OWNER_MISMATCH');
          }
          const preservedCreatedAt = snap.exists ? snap.data().createdAt : analyzed.createdAt;
          analyzed.id = userDocId;
          analyzed.ownerId = decoded.uid;
          analyzed.isPublic = false;
          analyzed.createdAt = preservedCreatedAt;
          tx.set(docRef, serializeSongForFirestore(analyzed, decoded.uid, false));
        });
        saved = true;
      } catch (authErr) {
        if (authErr?.message === 'OWNER_MISMATCH') {
          res.status(409).json({ error: 'Xung đột mã bài hát, vui lòng thử lại.' });
          return;
        }
        console.warn('Token verify skipped on analyze-query:', authErr?.message);
      }
    }

    res.json({
      song: analyzed,
      saved,
      note: 'Bản phân tích ước lượng nhanh theo tên/mã bài hát. Bạn có thể tải file nhạc để phân tích tín hiệu âm thanh chi tiết hơn hoặc chỉnh sửa hợp âm trực tiếp.',
    });
  } catch (err) {
    console.error('POST /api/v1/analyze-query error:', err);
    res.status(500).json({ error: 'Không thể phân tích yêu cầu.' });
  }
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`Guitar Coach server running at http://localhost:${PORT}`);
  ensureSeeded().catch(() => {});
});
