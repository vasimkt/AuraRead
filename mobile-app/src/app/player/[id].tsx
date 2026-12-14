import React, { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { CoverArt } from '@/components/CoverArt';
import { BookDetail } from '@/constants/api';
import { SleepTimerMode, useAura } from '@/context/AuraContext';

const SPEEDS = [0.75, 1.0, 1.25, 1.5, 2.0];
const SLEEP_MODES: Array<{ key: SleepTimerMode; label: string }> = [
  { key: 'off', label: 'Off' },
  { key: '15', label: '15m' },
  { key: '30', label: '30m' },
  { key: '45', label: '45m' },
  { key: 'eoc', label: 'End of Ch' },
];

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function AudiobookPlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookId = Number(id);
  const {
    apiBase,
    apiFetch,
    offlineBooks,
    audioBook,
    audioChapterIdx,
    isPlaying,
    currentTimeSec,
    durationSec,
    playbackRate,
    sleepTimerMode,
    sleepRemainingSec,
    startAudioBook,
    togglePlayPause,
    seekBy,
    changePlaybackRate,
    setSleepTimer,
    selectAudioChapter,
    syncProgressToServer,
  } = useAura();

  useEffect(() => {
    if (!audioBook || audioBook.id !== bookId) {
      (async () => {
        try {
          const detail = await apiFetch<BookDetail>(`/api/v1/books/${bookId}`);
          const idx = Math.max(
            0,
            detail.chapters.findIndex((c) => c.id === detail.progress?.chapter_id)
          );
          await startAudioBook(detail, idx, detail.progress?.audio_position_seconds || 0);
        } catch {
          if (offlineBooks[bookId]) {
            await startAudioBook(offlineBooks[bookId].book, 0, 0);
          }
        }
      })();
    }
  }, [apiFetch, audioBook, bookId, offlineBooks, startAudioBook]);

  if (!audioBook) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText}>Loading Audiobook Stream...</Text>
      </View>
    );
  }

  const chapter = audioBook.chapters[audioChapterIdx];
  const progressPct = durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  const switchToEbook = async () => {
    await syncProgressToServer(
      audioBook.id,
      chapter?.id ?? null,
      audioChapterIdx + 1,
      ((audioChapterIdx + 1) / Math.max(1, audioBook.chapters.length)) * 100,
      currentTimeSec,
      'listen'
    );
    router.replace({
      pathname: '/reader/[id]',
      params: { id: String(audioBook.id), chapterIdx: String(audioChapterIdx) },
    });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Cover + Title */}
      <View style={styles.coverStage}>
        <CoverArt
          url={audioBook.cover_url}
          apiBase={apiBase}
          title={audioBook.title}
          width={210}
          height={290}
          accentColor={audioBook.category_color}
        />
        <Text style={styles.title}>{audioBook.title}</Text>
        <Text style={styles.author}>
          {audioBook.author} • Narrated by {audioBook.narrator}
        </Text>
        <Text style={styles.chapterTitle}>{chapter?.title}</Text>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressWrap}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progressPct}%` }]} />
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.timeText}>{fmtTime(currentTimeSec)}</Text>
          <Text style={styles.timeText}>{fmtTime(durationSec || chapter?.duration_seconds || 0)}</Text>
        </View>
      </View>

      {/* Primary Transport Controls */}
      <View style={styles.transportRow}>
        <Pressable
          style={styles.skipBtn}
          disabled={audioChapterIdx <= 0}
          onPress={() => selectAudioChapter(audioChapterIdx - 1)}>
          <Ionicons name="play-skip-back" size={22} color={audioChapterIdx <= 0 ? '#4b5563' : '#ecfdf5'} />
        </Pressable>

        <Pressable style={styles.seekBtn} onPress={() => seekBy(-15)}>
          <Ionicons name="play-back" size={18} color="#ecfdf5" />
          <Text style={styles.seekText}>-15s</Text>
        </Pressable>

        <Pressable style={styles.playMainBtn} onPress={togglePlayPause}>
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={32} color="#032016" />
        </Pressable>

        <Pressable style={styles.seekBtn} onPress={() => seekBy(30)}>
          <Ionicons name="play-forward" size={18} color="#ecfdf5" />
          <Text style={styles.seekText}>+30s</Text>
        </Pressable>

        <Pressable
          style={styles.skipBtn}
          disabled={audioChapterIdx >= audioBook.chapters.length - 1}
          onPress={() => selectAudioChapter(audioChapterIdx + 1)}>
          <Ionicons
            name="play-skip-forward"
            size={22}
            color={audioChapterIdx >= audioBook.chapters.length - 1 ? '#4b5563' : '#ecfdf5'}
          />
        </Pressable>
      </View>

      {/* Speed & Sleep Timer */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>PLAYBACK SPEED</Text>
        <View style={styles.chipRow}>
          {SPEEDS.map((r) => (
            <Pressable
              key={r}
              onPress={() => changePlaybackRate(r)}
              style={[styles.chip, playbackRate === r && styles.chipActive]}>
              <Text style={[styles.chipText, playbackRate === r && styles.chipTextActive]}>{r}x</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Text style={styles.sectionLabel}>SLEEP TIMER</Text>
          {sleepRemainingSec !== null ? (
            <Text style={styles.timerCountdown}>{fmtTime(sleepRemainingSec)} left</Text>
          ) : null}
        </View>
        <View style={styles.chipRow}>
          {SLEEP_MODES.map((m) => (
            <Pressable
              key={m.key}
              onPress={() => setSleepTimer(m.key)}
              style={[styles.chip, sleepTimerMode === m.key && styles.chipActive]}>
              <Text style={[styles.chipText, sleepTimerMode === m.key && styles.chipTextActive]}>
                {m.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Whispersync Switch to Reading */}
      <Pressable style={styles.whisperBtn} onPress={switchToEbook}>
        <Ionicons name="book" size={18} color="#a7f3d0" />
        <Text style={styles.whisperBtnText}>Whispersync • Switch to E-Book Mode</Text>
      </Pressable>

      {/* Chapters Selector */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>AUDIO CHAPTERS</Text>
        {audioBook.chapters.map((ch, idx) => (
          <Pressable
            key={ch.id}
            onPress={() => selectAudioChapter(idx)}
            style={[styles.chRow, idx === audioChapterIdx && styles.chRowActive]}>
            <Text style={[styles.chName, idx === audioChapterIdx && { color: '#34d399' }]}>
              {ch.chapter_number}. {ch.title}
            </Text>
            <Text style={styles.chDur}>{ch.duration_seconds}s</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050d0a' },
  content: { padding: 18, gap: 18, paddingBottom: 34 },
  center: { flex: 1, backgroundColor: '#050d0a', alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: '#6ee7b7', fontSize: 15, fontWeight: '700' },

  coverStage: { alignItems: 'center', gap: 6 },
  title: { color: '#ffffff', fontSize: 22, fontWeight: '900', marginTop: 10 },
  author: { color: '#9ca3af', fontSize: 13 },
  chapterTitle: { color: '#34d399', fontSize: 14, fontWeight: '800' },

  progressWrap: { gap: 6 },
  track: { height: 6, backgroundColor: '#122c23', borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#10b981' },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  timeText: { color: '#9ca3af', fontSize: 12, fontWeight: '700' },

  transportRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  skipBtn: { padding: 10 },
  seekBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0c2019',
    borderWidth: 1,
    borderColor: '#1f4d3d',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 12,
  },
  seekText: { color: '#ecfdf5', fontSize: 12, fontWeight: '800' },
  playMainBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
  },

  card: {
    backgroundColor: '#0a1914',
    borderWidth: 1,
    borderColor: '#183a2d',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  sectionLabel: { color: '#34d399', fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  timerCountdown: { color: '#fbbf24', fontSize: 12, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#07130f',
    borderWidth: 1,
    borderColor: '#1c4637',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  chipActive: { backgroundColor: '#10b981', borderColor: '#10b981' },
  chipText: { color: '#9ca3af', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#032016' },

  whisperBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#09241b',
    borderWidth: 1,
    borderColor: '#10b981',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whisperBtnText: { color: '#d1fae5', fontSize: 13, fontWeight: '800' },

  chRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#122c23',
  },
  chRowActive: { backgroundColor: 'rgba(16, 185, 129, 0.08)', paddingHorizontal: 8, borderRadius: 8 },
  chName: { color: '#ecfdf5', fontSize: 13, fontWeight: '700' },
  chDur: { color: '#9ca3af', fontSize: 12 },
});
