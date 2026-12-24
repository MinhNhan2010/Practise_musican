import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo:
        u?.providerData?.map((p) => ({ providerId: p.providerId, email: p.email })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getStandaloneSignInUrl(): string {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
  }
  return standaloneUrl.toString();
}

export interface SignInOutcome {
  ok: boolean;
  needsExternalBrowser?: boolean;
  message?: string;
}

export async function triggerGoogleSignIn(): Promise<SignInOutcome> {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return { ok: false, message: 'Đang chuyển sang địa chỉ localhost để đăng nhập…' };
  }

  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
    return { ok: true };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain'
    ) {
      return {
        ok: false,
        needsExternalBrowser: true,
        message:
          code === 'auth/unauthorized-domain'
            ? 'Tên miền này chưa được cho phép đăng nhập hoặc đang cập nhật. Vui lòng thử lại sau ít giây hoặc mở ở tab trình duyệt riêng.'
            : 'Cửa sổ đăng nhập bị chặn hoặc đã đóng. Bạn có thể mở liên kết ở tab riêng để đăng nhập.',
      };
    }
    return {
      ok: false,
      message: 'Không thể đăng nhập bằng Google lúc này. Vui lòng thử lại.',
    };
  }
}

export function serializeSongClient(song: {
  title: string;
  artist: string;
  sourceType: 'youtube' | 'upload' | 'catalog';
  youtubeId: string;
  youtubeUrl: string;
  key: string;
  bpm: number;
  beatsPerBar: number;
  totalBars: number;
  durationSec: number;
  capoText: string;
  mainLoopStart: number;
  mainLoopEnd: number;
  recommendedStyles: unknown[];
  chordsSummary: unknown[];
  beatsSimple: string[][];
  beatsFull: string[][];
  exercises: unknown[];
  analyzedAt: string;
  isPublic?: boolean;
  ownerId: string;
  createdAt?: string;
}) {
  const totalBars = Math.max(1, Math.min(400, Math.round(Number(song.totalBars) || 32)));
  const rawStart = Math.max(1, Math.round(Number(song.mainLoopStart) || 1));
  const mainLoopStart = Math.min(totalBars, rawStart);
  const mainLoopEnd = Math.min(totalBars, Math.max(mainLoopStart, Math.round(Number(song.mainLoopEnd) || mainLoopStart)));
  const rawBeats = Math.round(Number(song.beatsPerBar) || 4);
  const beatsPerBar = rawBeats === 3 || rawBeats === 6 ? rawBeats : 4;
  const safeYoutubeUrl =
    song.youtubeUrl && /^https:\/\/(www\.)?(youtube\.com|youtu\.be)\/\S+$/.test(song.youtubeUrl)
      ? song.youtubeUrl.slice(0, 300)
      : '';

  return {
    title: song.title.slice(0, 200),
    artist: (song.artist || 'Không rõ nghệ sĩ').slice(0, 120),
    sourceType: song.sourceType,
    youtubeId: song.sourceType === 'youtube' ? (song.youtubeId || '').slice(0, 11) : (song.youtubeId || '').slice(0, 32),
    youtubeUrl: safeYoutubeUrl,
    key: song.key.slice(0, 12),
    bpm: Math.max(30, Math.min(300, Number(song.bpm) || 90)),
    beatsPerBar,
    totalBars,
    durationSec: Math.max(1, Math.min(3600, Math.round(Number(song.durationSec) || 120))),
    capoText: song.capoText.slice(0, 80),
    mainLoopStart,
    mainLoopEnd,
    recommendedStylesJson: JSON.stringify(song.recommendedStyles || []).slice(0, 4000),
    chordsSummaryJson: JSON.stringify(song.chordsSummary || []).slice(0, 4000),
    beatsSimpleJson: JSON.stringify(song.beatsSimple || []).slice(0, 20000),
    beatsFullJson: JSON.stringify(song.beatsFull || []).slice(0, 20000),
    exercisesJson: JSON.stringify(song.exercises || []).slice(0, 4000),
    analyzedAt: (song.analyzedAt || new Date().toISOString().slice(0, 16).replace('T', ' ')).slice(0, 40),
    isPublic: Boolean(song.isPublic),
    ownerId: song.ownerId,
    createdAt: (song.createdAt || new Date().toISOString()).slice(0, 40),
  };
}
