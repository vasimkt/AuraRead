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

export type SleepTimerMode = 'off' | '15' | '30' | '45' | 'eoc';

interface OfflineBookPackage {
  book: BookDetail;
  localAudioByChapterId: Record<number, string>;
  downloadedAt: string;
}

interface AuraContextValue {
  apiBase: string;
  setApiBase: (url: string) => void;
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfile | null;
  isLoadingAuth: boolean;
  setSession: (access: string, refresh: string, user: UserProfile) => Promise<void>;
  updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  signOut: () => Promise<void>;
  apiFetch: <T>(path: string, init?: RequestInit) => Promise<T>;

  // Offline downloads
  offlineBooks: Record<number, OfflineBookPackage>;
  downloadBookOffline: (book: BookDetail) => Promise<void>;
  removeOfflineBook: (bookId: number) => Promise<void>;

  // Shared Audio Engine & Lock-Screen + Sleep Timer + Whispersync
  audioBook: BookDetail | null;
  audioChapterIdx: number;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  playbackRate: number;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  startAudioBook: (book: BookDetail, chapterIndex?: number, startSeconds?: number) => Promise<void>;
  togglePlayPause: () => void;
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
  const [offlineBooks, setOfflineBooks] = useState<Record<number, OfflineBookPackage>>({});

  // Audio player state
  const [audioBook, setAudioBook] = useState<BookDetail | null>(null);
  const [audioChapterIdx, setAudioChapterIdx] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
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

  // Load saved session & offline index
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setAccessToken(parsed.accessToken || null);
          setRefreshToken(parsed.refreshToken || null);
          setUser(parsed.user || null);
          if (parsed.apiBase) setApiBaseState(parsed.apiBase);
        }
        const offRaw = await AsyncStorage.getItem(OFFLINE_META_KEY);
        if (offRaw) {
          setOfflineBooks(JSON.parse(offRaw));
        }
      } finally {
        setIsLoadingAuth(false);
      }
    })();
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
    async (book: BookDetail) => {
      const localAudioByChapterId: Record<number, string> = {};
      if (Platform.OS !== 'web') {
        const offlineDir = new Directory(Paths.document, 'auraread-offline', `book-${book.id}`);
        offlineDir.create({ intermediates: true, idempotent: true });

        for (const ch of book.chapters) {
          if (ch.audio_url) {
            const audioUrl = ch.audio_url.startsWith('http') ? ch.audio_url : `${apiBase}${ch.audio_url}`;
            const destFile = new File(offlineDir, `ch_${ch.chapter_number}.wav`);
            const saved = await File.downloadFileAsync(audioUrl, destFile, { idempotent: true });
            localAudioByChapterId[ch.id] = saved.uri;
          }
        }
      }

      const nextMap: Record<number, OfflineBookPackage> = {
        ...offlineBooks,
        [book.id]: {
          book,
          localAudioByChapterId,
          downloadedAt: new Date().toISOString(),
        },
      };
      setOfflineBooks(nextMap);
      await AsyncStorage.setItem(OFFLINE_META_KEY, JSON.stringify(nextMap));

      if (accessToken) {
        await apiFetch(`/api/v1/library/${book.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            shelf_status: book.library?.shelf_status || 'reading',
            is_offline: true,
          }),
        }).catch(() => {});
      }
    },
    [accessToken, apiBase, apiFetch, offlineBooks]
  );

  const removeOfflineBook = useCallback(
    async (bookId: number) => {
      const copy = { ...offlineBooks };
      delete copy[bookId];
      setOfflineBooks(copy);
      await AsyncStorage.setItem(OFFLINE_META_KEY, JSON.stringify(copy));
      if (accessToken) {
        await apiFetch(`/api/v1/library/${bookId}`, {
          method: 'PUT',
          body: JSON.stringify({ shelf_status: 'saved', is_offline: false }),
        }).catch(() => {});
      }
    },
    [accessToken, apiFetch, offlineBooks]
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
      if (!accessToken) return;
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
    [apiBase, offlineBooks, playbackRate, player]
  );

  // Seek once loaded if resuming at timestamp
  useEffect(() => {
    if (status.isLoaded && pendingSeekRef.current > 0) {
      const target = pendingSeekRef.current;
      pendingSeekRef.current = 0;
      player.seekTo(target).catch(() => {});
    }
  }, [status.isLoaded, player]);

  // Handle End-of-Chapter sleep timer or advance automatically
  useEffect(() => {
    if (status.didJustFinish && audioBook) {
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
  }, [status.didJustFinish, audioBook, audioChapterIdx, sleepTimerMode, loadChapterSource, player]);

  // Countdown Sleep Timer (15m / 30m / 45m)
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
        setSession,
        updateUserProfile,
        signOut,
        apiFetch,
        offlineBooks,
        downloadBookOffline,
        removeOfflineBook,
        audioBook,
        audioChapterIdx,
        isPlaying: status.playing,
        currentTimeSec: status.currentTime,
        durationSec: status.duration,
        playbackRate,
        sleepTimerMode,
        sleepRemainingSec,
        startAudioBook,
        togglePlayPause,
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
