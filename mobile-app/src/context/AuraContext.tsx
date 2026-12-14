import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import {
  BookDetail,
  getDefaultApiBase,
  UserProfile,
} from '@/constants/api';

const SESSION_KEY = '@auraread/session_v1';
const OFFLINE_META_KEY = '@auraread/offline_books_v1';
const EQ_PREF_KEY = '@auraread/eq_prefs_v1';
const LIKES_KEY = '@auraread/liked_books_v1';
const WELCOME_KEY = '@auraread/welcome_seen_v1';

export type SleepTimerMode = 'off' | '15' | '30' | '45' | 'eoc';
export type DownloadMode = 'both' | 'audio' | 'ebook';
export type EqPresetName = 'Voice Boost' | 'Studio' | 'Deep Bass' | 'Night' | 'Custom';

export const EQ_PRESETS: Record<Exclude<EqPresetName, 'Custom'>, { bands: number[]; bass: number; virtualizer: number }> = {
  'Voice Boost': { bands: [-2, 1, 5, 4, 2], bass: 30, virtualizer: 45 },
  Studio: { bands: [1, 2, 1, 3, 2], bass: 45, virtualizer: 60 },
  'Deep Bass': { bands: [6, 4, 0, 1, 2], bass: 85, virtualizer: 55 },
  Night: { bands: [-4, -1, 3, 2, -2], bass: 20, virtualizer: 30 },
};

export interface OfflineBookPackage {
  book: BookDetail;
  localAudioByChapterId: Record<number, string>;
  localEbookPath?: string;
  localCoverPath?: string;
  mode: DownloadMode;
  totalBytes: number;
  downloadedAt: string;
  isCustomImport?: boolean;
}

export interface DownloadTaskState {
  bookId: number;
  title: string;
  progress: number; // 0..100
  status: 'downloading' | 'completed' | 'error';
  currentItem: string;
  mode: DownloadMode;
  error?: string;
}

interface EqSettings {
  preset: EqPresetName;
  bands: number[]; // 5 bands (-8 to +8 dB)
  bassBoost: number; // 0..100
  virtualizer: number; // 0..100
}

interface AuraContextValue {
  apiBase: string;
  setApiBase: (url: string) => void;
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfile | null;
  isLoadingAuth: boolean;
  hasSeenWelcome: boolean;
  markWelcomeSeen: () => Promise<void>;
  setSession: (access: string, refresh: string, user: UserProfile) => Promise<void>;
  updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  signOut: () => Promise<void>;
  apiFetch: <T>(path: string, init?: RequestInit) => Promise<T>;

  // Offline Downloader Engine
  offlineBooks: Record<number, OfflineBookPackage>;
  downloadTasks: Record<number, DownloadTaskState>;
  downloadBookOffline: (book: BookDetail, mode?: DownloadMode) => Promise<void>;
  importBookFromUrl: (params: {
    title: string;
    author: string;
    url: string;
    kind: 'audio' | 'ebook';
  }) => Promise<BookDetail>;
  removeOfflineBook: (bookId: number) => Promise<void>;
  clearAllOfflineBooks: () => Promise<void>;

  // Social / Likes
  likedBookIds: number[];
  toggleLikeBook: (bookId: number) => Promise<void>;

  // Audio FX & Equalizer
  eqSettings: EqSettings;
  applyEqPreset: (preset: Exclude<EqPresetName, 'Custom'>) => void;
  setEqBand: (index: number, db: number) => void;
  setBassBoost: (val: number) => void;
  setVirtualizer: (val: number) => void;

  // Shared Audio Engine & Lock-Screen + Sleep Timer + Whispersync
  audioBook: BookDetail | null;
  audioChapterIdx: number;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  playbackRate: number;
  repeatChapter: boolean;
  volume: number;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  startAudioBook: (book: BookDetail, chapterIndex?: number, startSeconds?: number) => Promise<void>;
  togglePlayPause: () => void;
  toggleRepeatChapter: () => void;
  setPlayerVolume: (vol: number) => void;
  seekBy: (deltaSeconds: number) => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  changePlaybackRate: (rate: number) => void;
  setSleepTimer: (mode: SleepTimerMode) => void;
  selectAudioChapter: (chapterIndex: number) => Promise<void>;
  syncProgressToServer: (
    bookId: number,
    chapterId: number | null,
    pageNumber: number,
    scrollPct: number,
    audioSec: number,
    lastMode: 'read' | 'listen'
  ) => Promise<void>;
}

const AuraContext = createContext<AuraContextValue | null>(null);

export function AuraProvider({ children }: { children: React.ReactNode }) {
  const [apiBase, setApiBaseState] = useState<string>(getDefaultApiBase);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [hasSeenWelcome, setHasSeenWelcome] = useState<boolean>(true);
  const [offlineBooks, setOfflineBooks] = useState<Record<number, OfflineBookPackage>>({});
  const [downloadTasks, setDownloadTasks] = useState<Record<number, DownloadTaskState>>({});
  const [likedBookIds, setLikedBookIds] = useState<number[]>([]);
  const [eqSettings, setEqSettings] = useState<EqSettings>({
    preset: 'Voice Boost',
    bands: EQ_PRESETS['Voice Boost'].bands,
    bassBoost: EQ_PRESETS['Voice Boost'].bass,
    virtualizer: EQ_PRESETS['Voice Boost'].virtualizer,
  });

  // Audio player state
  const [audioBook, setAudioBook] = useState<BookDetail | null>(null);
  const [audioChapterIdx, setAudioChapterIdx] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [repeatChapter, setRepeatChapter] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1.0);
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>('off');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const pendingSeekRef = useRef<number>(0);

  // Configure background audio & silent mode once
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => {});
  }, []);

  // Load saved session, welcome flag, EQ, likes & offline index
  useEffect(() => {
    (async () => {
      try {
        const [raw, offRaw, eqRaw, likesRaw, welcomeRaw] = await Promise.all([
          AsyncStorage.getItem(SESSION_KEY),
          AsyncStorage.getItem(OFFLINE_META_KEY),
          AsyncStorage.getItem(EQ_PREF_KEY),
          AsyncStorage.getItem(LIKES_KEY),
          AsyncStorage.getItem(WELCOME_KEY),
        ]);
        if (raw) {
          const parsed = JSON.parse(raw);
          setAccessToken(parsed.accessToken || null);
          setRefreshToken(parsed.refreshToken || null);
          setUser(parsed.user || null);
          if (parsed.apiBase) setApiBaseState(parsed.apiBase);
        }
        if (offRaw) setOfflineBooks(JSON.parse(offRaw));
        if (eqRaw) setEqSettings(JSON.parse(eqRaw));
        if (likesRaw) setLikedBookIds(JSON.parse(likesRaw));
        setHasSeenWelcome(welcomeRaw === '1');
      } finally {
        setIsLoadingAuth(false);
      }
    })();
  }, []);

  const markWelcomeSeen = useCallback(async () => {
    setHasSeenWelcome(true);
    await AsyncStorage.setItem(WELCOME_KEY, '1');
  }, []);

  const setApiBase = useCallback((url: string) => {
    setApiBaseState(url.trim().replace(/\/+$/, ''));
  }, []);

  const persistSession = useCallback(
    async (access: string | null, refresh: string | null, u: UserProfile | null, base: string) => {
      await AsyncStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ accessToken: access, refreshToken: refresh, user: u, apiBase: base })
      );
    },
    []
  );

  const setSession = useCallback(
    async (access: string, refresh: string, u: UserProfile) => {
      setAccessToken(access);
      setRefreshToken(refresh);
      setUser(u);
      await persistSession(access, refresh, u, apiBase);
    },
    [apiBase, persistSession]
  );

  const signOut = useCallback(async () => {
    setAccessToken(null);
    setRefreshToken(null);
    setUser(null);
    await AsyncStorage.removeItem(SESSION_KEY);
  }, []);

  const apiFetch = useCallback(
    async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
      const doFetch = async (tokenOverride?: string | null) => {
        const headers = new Headers(init.headers);
        const tk = tokenOverride ?? accessToken;
        if (tk) headers.set('Authorization', `Bearer ${tk}`);
        if (init.body && !headers.has('Content-Type') && !(init.body instanceof FormData)) {
          headers.set('Content-Type', 'application/json');
        }
        return fetch(`${apiBase}${path}`, { ...init, headers });
      };

      let res = await doFetch();
      if (res.status === 401 && refreshToken) {
        const refRes = await fetch(`${apiBase}/api/v1/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (refRes.ok) {
          const refreshed = await refRes.json();
          await setSession(refreshed.access_token, refreshed.refresh_token, refreshed.user);
          res = await doFetch(refreshed.access_token);
        } else {
          await signOut();
        }
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `API Error (${res.status})`);
      }
      return res.json();
    },
    [accessToken, apiBase, refreshToken, setSession, signOut]
  );

  const updateUserProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!accessToken) {
        if (user) {
          const updated = { ...user, ...patch };
          setUser(updated);
        }
        return;
      }
      const updated = await apiFetch<UserProfile>('/api/v1/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUser(updated);
      await persistSession(accessToken, refreshToken, updated, apiBase);
    },
    [accessToken, apiBase, apiFetch, persistSession, refreshToken, user]
  );

  const downloadBookOffline = useCallback(
    async (book: BookDetail, mode: DownloadMode = 'both') => {
      const updateTask = (patch: Partial<DownloadTaskState>) => {
        setDownloadTasks((prev) => {
          const existing = prev[book.id];
          return {
            ...prev,
            [book.id]: {
              bookId: book.id,
              title: book.title,
              progress: patch.progress ?? existing?.progress ?? 0,
              status: patch.status ?? existing?.status ?? 'downloading',
              currentItem: patch.currentItem ?? existing?.currentItem ?? 'Preparing download...',
              mode: patch.mode ?? existing?.mode ?? mode,
              error: patch.error,
            },
          };
        });
      };

      updateTask({ progress: 4, status: 'downloading', currentItem: 'Initializing offline bundle...' });

      try {
        const localAudioByChapterId: Record<number, string> = {};
        let localEbookPath: string | undefined;
        let localCoverPath: string | undefined;
        let totalBytes = 0;

        if (Platform.OS !== 'web') {
          const offlineDir = new Directory(Paths.document, 'auraread-offline', `book-${book.id}`);
          offlineDir.create({ intermediates: true, idempotent: true });

          // 1. Save full E-Book chapters text locally
          if (mode === 'both' || mode === 'ebook') {
            updateTask({ progress: 12, currentItem: 'Saving e-book chapters locally...' });
            const ebookFile = new File(offlineDir, 'ebook.json');
            ebookFile.write(JSON.stringify(book));
            localEbookPath = ebookFile.uri;
            totalBytes += ebookFile.size || JSON.stringify(book).length;
          }

          // 2. Download cover artwork locally
          if (book.cover_url) {
            try {
              const coverUrl = book.cover_url.startsWith('http') ? book.cover_url : `${apiBase}${book.cover_url}`;
              const ext = coverUrl.toLowerCase().endsWith('.svg') ? 'svg' : 'jpg';
              const coverDest = new File(offlineDir, `cover.${ext}`);
              const savedCover = await File.downloadFileAsync(coverUrl, coverDest, { idempotent: true });
              localCoverPath = savedCover.uri;
              totalBytes += savedCover.size || 0;
            } catch {
              // Cover optional offline
            }
          }

          // 3. Download audiobook chapters with real progress
          if (mode === 'both' || mode === 'audio') {
            const audioChapters = book.chapters.filter((ch) => Boolean(ch.audio_url));
            for (let i = 0; i < audioChapters.length; i++) {
              const ch = audioChapters[i];
              const audioUrl = ch.audio_url!.startsWith('http') ? ch.audio_url! : `${apiBase}${ch.audio_url!}`;
              const extMatch = audioUrl.split('?')[0].match(/\.(mp3|wav|m4a|ogg|aac)$/i);
              const ext = extMatch ? extMatch[1].toLowerCase() : 'wav';
              const destFile = new File(offlineDir, `ch_${ch.chapter_number}.${ext}`);

              const basePct = 15 + (i / Math.max(1, audioChapters.length)) * 80;
              const slicePct = 80 / Math.max(1, audioChapters.length);
              updateTask({
                progress: Math.round(basePct),
                currentItem: `Audio Ch ${ch.chapter_number}/${audioChapters.length}: ${ch.title}`,
              });

              const saved = await File.downloadFileAsync(audioUrl, destFile, {
                idempotent: true,
                onProgress: ({ bytesWritten, totalBytes: expected }) => {
                  if (expected > 0) {
                    const ratio = Math.min(1, bytesWritten / expected);
                    updateTask({
                      progress: Math.min(98, Math.round(basePct + ratio * slicePct)),
                      currentItem: `Audio Ch ${ch.chapter_number}/${audioChapters.length} (${Math.round(ratio * 100)}%)`,
                    });
                  }
                },
              });
              localAudioByChapterId[ch.id] = saved.uri;
              totalBytes += saved.size || 0;
            }
          }
        }

        const existing = offlineBooks[book.id];
        const mergedAudio = {
          ...(existing?.localAudioByChapterId || {}),
          ...localAudioByChapterId,
        };
        const mergedMode: DownloadMode =
          existing && existing.mode !== mode ? 'both' : mode;

        const nextPkg: OfflineBookPackage = {
          book,
          localAudioByChapterId: mergedAudio,
          localEbookPath: localEbookPath || existing?.localEbookPath,
          localCoverPath: localCoverPath || existing?.localCoverPath,
          mode: mergedMode,
          totalBytes: totalBytes || existing?.totalBytes || 128000,
          downloadedAt: new Date().toISOString(),
          isCustomImport: existing?.isCustomImport,
        };

        setOfflineBooks((prev) => {
          const nextMap = { ...prev, [book.id]: nextPkg };
          AsyncStorage.setItem(OFFLINE_META_KEY, JSON.stringify(nextMap)).catch(() => {});
          return nextMap;
        });

        updateTask({ progress: 100, status: 'completed', currentItem: 'Saved offline ✓' });

        if (accessToken && book.id > 0) {
          await apiFetch(`/api/v1/library/${book.id}`, {
            method: 'PUT',
            body: JSON.stringify({
              shelf_status: book.library?.shelf_status || 'reading',
              is_offline: true,
            }),
          }).catch(() => {});
        }
      } catch (err: unknown) {
        updateTask({
          status: 'error',
          currentItem: 'Download failed',
          error: err instanceof Error ? err.message : 'Unable to download',
        });
        throw err;
      }
    },
    [accessToken, apiBase, apiFetch, offlineBooks]
  );

  const importBookFromUrl = useCallback(
    async ({
      title,
      author,
      url,
      kind,
    }: {
      title: string;
      author: string;
      url: string;
      kind: 'audio' | 'ebook';
    }): Promise<BookDetail> => {
      const cleanUrl = url.trim();
      if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
        throw new Error('Enter a valid http:// or https:// media or text URL');
      }
      const bookId = -Math.floor(Date.now() / 1000);
      const chapterId = bookId * 10 - 1;
      const cleanTitle = title.trim() || 'Imported Aura Title';
      const cleanAuthor = author.trim() || 'Direct URL Download';

      const offlineDir =
        Platform.OS !== 'web'
          ? new Directory(Paths.document, 'auraread-offline', `book-${bookId}`)
          : null;
      offlineDir?.create({ intermediates: true, idempotent: true });

      let totalBytes = 0;
      const localAudioByChapterId: Record<number, string> = {};
      let contentText = `Downloaded from ${cleanUrl}`;

      setDownloadTasks((prev) => ({
        ...prev,
        [bookId]: {
          bookId,
          title: cleanTitle,
          progress: 15,
          status: 'downloading',
          currentItem: `Downloading ${kind === 'audio' ? 'Audiobook' : 'E-Book'}...`,
          mode: kind,
        },
      }));

      try {
        if (kind === 'ebook') {
          const res = await fetch(cleanUrl);
          if (!res.ok) throw new Error(`HTTP ${res.status} while fetching e-book`);
          contentText = await res.text();
          if (offlineDir) {
            const txtFile = new File(offlineDir, 'imported.txt');
            txtFile.write(contentText);
            totalBytes = txtFile.size || contentText.length;
          } else {
            totalBytes = contentText.length;
          }
        } else if (offlineDir) {
          const extMatch = cleanUrl.split('?')[0].match(/\.(mp3|wav|m4a|ogg|aac)$/i);
          const ext = extMatch ? extMatch[1].toLowerCase() : 'mp3';
          const destFile = new File(offlineDir, `ch_1.${ext}`);
          const saved = await File.downloadFileAsync(cleanUrl, destFile, {
            idempotent: true,
            onProgress: ({ bytesWritten, totalBytes: expected }) => {
              if (expected > 0) {
                const pct = Math.max(15, Math.min(95, Math.round((bytesWritten / expected) * 100)));
                setDownloadTasks((prev) => ({
                  ...prev,
                  [bookId]: {
                    ...prev[bookId],
                    progress: pct,
                    currentItem: `Downloading audio (${pct}%)...`,
                  },
                }));
              }
            },
          });
          localAudioByChapterId[chapterId] = saved.uri;
          totalBytes = saved.size || 0;
        }

        const customBook: BookDetail = {
          id: bookId,
          title: cleanTitle,
          author: cleanAuthor,
          narrator: kind === 'audio' ? cleanAuthor : 'Aura Reader',
          category_id: null,
          category_name: 'Downloaded',
          category_color: '#4C36C2',
          language: 'English',
          tags: ['offline', 'url-import'],
          description: `Offline ${kind === 'audio' ? 'audiobook' : 'e-book'} downloaded directly from ${cleanUrl}.`,
          cover_url: null,
          total_pages: Math.max(1, Math.ceil(contentText.length / 1200)),
          total_duration_seconds: 180,
          has_ebook: kind === 'ebook',
          has_audiobook: kind === 'audio',
          is_featured: false,
          is_trending: false,
          average_rating: 5.0,
          review_count: 0,
          chapter_count: 1,
          chapters: [
            {
              id: chapterId,
              chapter_number: 1,
              title: kind === 'audio' ? `${cleanTitle} — Full Audio` : `${cleanTitle} — Full Text`,
              content_text: contentText,
              audio_url: kind === 'audio' ? cleanUrl : null,
              duration_seconds: 180,
            },
          ],
          reviews: [],
          progress: null,
          library: { shelf_status: 'reading', is_offline: true },
        };

        const pkg: OfflineBookPackage = {
          book: customBook,
          localAudioByChapterId,
          mode: kind,
          totalBytes,
          downloadedAt: new Date().toISOString(),
          isCustomImport: true,
        };

        setOfflineBooks((prev) => {
          const nextMap = { ...prev, [bookId]: pkg };
          AsyncStorage.setItem(OFFLINE_META_KEY, JSON.stringify(nextMap)).catch(() => {});
          return nextMap;
        });

        setDownloadTasks((prev) => ({
          ...prev,
          [bookId]: {
            bookId,
            title: cleanTitle,
            progress: 100,
            status: 'completed',
            currentItem: 'Ready offline ✓',
            mode: kind,
          },
        }));

        return customBook;
      } catch (err: unknown) {
        setDownloadTasks((prev) => ({
          ...prev,
          [bookId]: {
            bookId,
            title: cleanTitle,
            progress: 0,
            status: 'error',
            currentItem: 'Download failed',
            mode: kind,
            error: err instanceof Error ? err.message : 'Failed to download URL',
          },
        }));
        throw err;
      }
    },
    []
  );

  const removeOfflineBook = useCallback(
    async (bookId: number) => {
      if (Platform.OS !== 'web') {
        try {
          const offlineDir = new Directory(Paths.document, 'auraread-offline', `book-${bookId}`);
          if (offlineDir.exists) {
            offlineDir.delete();
          }
        } catch {
          // Ignore fs cleanup errors
        }
      }
      setOfflineBooks((prev) => {
        const copy = { ...prev };
        delete copy[bookId];
        AsyncStorage.setItem(OFFLINE_META_KEY, JSON.stringify(copy)).catch(() => {});
        return copy;
      });
      setDownloadTasks((prev) => {
        const copy = { ...prev };
        delete copy[bookId];
        return copy;
      });
      if (accessToken && bookId > 0) {
        await apiFetch(`/api/v1/library/${bookId}`, {
          method: 'PUT',
          body: JSON.stringify({ shelf_status: 'saved', is_offline: false }),
        }).catch(() => {});
      }
    },
    [accessToken, apiFetch]
  );

  const clearAllOfflineBooks = useCallback(async () => {
    if (Platform.OS !== 'web') {
      try {
        const rootDir = new Directory(Paths.document, 'auraread-offline');
        if (rootDir.exists) {
          rootDir.delete();
        }
      } catch {
        // Ignore fs cleanup errors
      }
    }
    setOfflineBooks({});
    setDownloadTasks({});
    await AsyncStorage.removeItem(OFFLINE_META_KEY);
  }, []);

  const toggleLikeBook = useCallback(async (bookId: number) => {
    setLikedBookIds((prev) => {
      const next = prev.includes(bookId) ? prev.filter((id) => id !== bookId) : [...prev, bookId];
      AsyncStorage.setItem(LIKES_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const persistEq = useCallback((next: EqSettings) => {
    setEqSettings(next);
    AsyncStorage.setItem(EQ_PREF_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const applyEqPreset = useCallback(
    (preset: Exclude<EqPresetName, 'Custom'>) => {
      const cfg = EQ_PRESETS[preset];
      persistEq({
        preset,
        bands: [...cfg.bands],
        bassBoost: cfg.bass,
        virtualizer: cfg.virtualizer,
      });
    },
    [persistEq]
  );

  const setEqBand = useCallback(
    (index: number, db: number) => {
      const clamped = Math.max(-8, Math.min(8, Math.round(db)));
      const nextBands = [...eqSettings.bands];
      nextBands[index] = clamped;
      persistEq({ ...eqSettings, preset: 'Custom', bands: nextBands });
    },
    [eqSettings, persistEq]
  );

  const setBassBoost = useCallback(
    (val: number) => {
      persistEq({ ...eqSettings, preset: 'Custom', bassBoost: Math.max(0, Math.min(100, Math.round(val))) });
    },
    [eqSettings, persistEq]
  );

  const setVirtualizer = useCallback(
    (val: number) => {
      persistEq({ ...eqSettings, preset: 'Custom', virtualizer: Math.max(0, Math.min(100, Math.round(val))) });
    },
    [eqSettings, persistEq]
  );

  const syncProgressToServer = useCallback(
    async (
      bookId: number,
      chapterId: number | null,
      pageNumber: number,
      scrollPct: number,
      audioSec: number,
      lastMode: 'read' | 'listen'
    ) => {
      if (!accessToken || bookId <= 0) return;
      await apiFetch(`/api/v1/progress/${bookId}`, {
        method: 'PUT',
        body: JSON.stringify({
          chapter_id: chapterId,
          page_number: Math.max(1, pageNumber),
          scroll_percentage: Math.max(0, Math.min(100, scrollPct)),
          audio_position_seconds: Math.max(0, Math.floor(audioSec)),
          last_mode: lastMode,
        }),
      }).catch(() => {});
    },
    [accessToken, apiFetch]
  );

  const loadChapterSource = useCallback(
    (book: BookDetail, chapterIdx: number, startSec = 0) => {
      const ch = book.chapters[chapterIdx];
      if (!ch || !ch.audio_url) return;
      const offlinePkg = offlineBooks[book.id];
      const localUri = offlinePkg?.localAudioByChapterId?.[ch.id];
      const uri = localUri || (ch.audio_url.startsWith('http') ? ch.audio_url : `${apiBase}${ch.audio_url}`);

      pendingSeekRef.current = startSec;
      player.replace({ uri });
      player.setPlaybackRate(playbackRate);
      player.loop = repeatChapter;
      player.volume = volume;
      if (Platform.OS !== 'web') {
        try {
          player.setActiveForLockScreen(
            true,
            {
              title: `${book.title} — ${ch.title}`,
              artist: book.narrator,
              albumTitle: book.author,
            },
            { showSeekBackward: true, showSeekForward: true }
          );
        } catch {
          // Lock-screen metadata optional on web/emulators without media session
        }
      }
      player.play();
    },
    [apiBase, offlineBooks, playbackRate, player, repeatChapter, volume]
  );

  useEffect(() => {
    if (status.isLoaded && pendingSeekRef.current > 0) {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = 0;
      player.seekTo(target).catch(() => {});
    }
  }, [status.isLoaded, player]);

  useEffect(() => {
    if (status.didJustFinish && audioBook && !repeatChapter) {
      if (sleepTimerMode === 'eoc') {
        player.pause();
        setSleepTimerMode('off');
        setSleepRemainingSec(null);
        return;
      }
      const nextIdx = audioChapterIdx + 1;
      if (nextIdx < audioBook.chapters.length) {
        setAudioChapterIdx(nextIdx);
        loadChapterSource(audioBook, nextIdx, 0);
      }
    }
  }, [status.didJustFinish, audioBook, audioChapterIdx, sleepTimerMode, loadChapterSource, player, repeatChapter]);

  useEffect(() => {
    if (sleepRemainingSec === null || sleepRemainingSec <= 0) return;
    const t = setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          player.pause();
          setSleepTimerMode('off');
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [sleepRemainingSec, player]);

  const startAudioBook = useCallback(
    async (book: BookDetail, chapterIndex = 0, startSeconds = 0) => {
      setAudioBook(book);
      setAudioChapterIdx(chapterIndex);
      loadChapterSource(book, chapterIndex, startSeconds);
    },
    [loadChapterSource]
  );

  const togglePlayPause = useCallback(() => {
    if (status.playing) {
      player.pause();
      if (audioBook) {
        const ch = audioBook.chapters[audioChapterIdx];
        syncProgressToServer(
          audioBook.id,
          ch?.id ?? null,
          1,
          0,
          status.currentTime,
          'listen'
        );
      }
    } else {
      player.play();
    }
  }, [audioBook, audioChapterIdx, player, status.currentTime, status.playing, syncProgressToServer]);

  const toggleRepeatChapter = useCallback(() => {
    setRepeatChapter((prev) => {
      const next = !prev;
      player.loop = next;
      return next;
    });
  }, [player]);

  const setPlayerVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      setVolume(clamped);
      player.volume = clamped;
    },
    [player]
  );

  const seekBy = useCallback(
    async (deltaSeconds: number) => {
      const target = Math.max(0, Math.min(status.duration || 9999, status.currentTime + deltaSeconds));
      await player.seekTo(target);
    },
    [player, status.currentTime, status.duration]
  );

  const seekTo = useCallback(
    async (seconds: number) => {
      await player.seekTo(Math.max(0, seconds));
    },
    [player]
  );

  const changePlaybackRate = useCallback(
    (rate: number) => {
      setPlaybackRate(rate);
      player.setPlaybackRate(rate);
    },
    [player]
  );

  const setSleepTimer = useCallback((mode: SleepTimerMode) => {
    setSleepTimerMode(mode);
    if (mode === 'off' || mode === 'eoc') {
      setSleepRemainingSec(null);
    } else {
      setSleepRemainingSec(Number(mode) * 60);
    }
  }, []);

  const selectAudioChapter = useCallback(
    async (idx: number) => {
      if (!audioBook || !audioBook.chapters[idx]) return;
      setAudioChapterIdx(idx);
      loadChapterSource(audioBook, idx, 0);
    },
    [audioBook, loadChapterSource]
  );

  return (
    <AuraContext.Provider
      value={{
        apiBase,
        setApiBase,
        accessToken,
        refreshToken,
        user,
        isLoadingAuth,
        hasSeenWelcome,
        markWelcomeSeen,
        setSession,
        updateUserProfile,
        signOut,
        apiFetch,
        offlineBooks,
        downloadTasks,
        downloadBookOffline,
        importBookFromUrl,
        removeOfflineBook,
        clearAllOfflineBooks,
        likedBookIds,
        toggleLikeBook,
        eqSettings,
        applyEqPreset,
        setEqBand,
        setBassBoost,
        setVirtualizer,
        audioBook,
        audioChapterIdx,
        isPlaying: status.playing,
        currentTimeSec: status.currentTime,
        durationSec: status.duration,
        playbackRate,
        repeatChapter,
        volume,
        sleepTimerMode,
        sleepRemainingSec,
        startAudioBook,
        togglePlayPause,
        toggleRepeatChapter,
        setPlayerVolume,
        seekBy,
        seekTo,
        changePlaybackRate,
        setSleepTimer,
        selectAudioChapter,
        syncProgressToServer,
      }}>
      {children}
    </AuraContext.Provider>
  );
}

export function useAura(): AuraContextValue {
  const ctx = useContext(AuraContext);
  if (!ctx) throw new Error('useAura must be used inside AuraProvider');
  return ctx;
}
