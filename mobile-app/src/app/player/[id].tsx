import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AudioWaveBars, SpinningDisc } from '@/components/AnimatedVisualizer';
import { CoverArt } from '@/components/CoverArt';
import { PurpleWaveHeader } from '@/components/PurpleWaveHeader';
import { BookDetail } from '@/constants/api';
import { AURA_THEME } from '@/constants/theme';
import { SleepTimerMode, useAura } from '@/context/AuraContext';

const SPEEDS = [0.75, 1.0, 1.25, 1.5, 2.0];
const SLEEP_MODES: { key: SleepTimerMode; label: string }[] = [
  { key: 'off', label: 'Off' },
  { key: '15', label: '15m' },
  { key: '30', label: '30m' },
  { key: '45', label: '45m' },
  { key: 'eoc', label: 'End Ch' },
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
    repeatChapter,
    sleepTimerMode,
    sleepRemainingSec,
    eqSettings,
    startAudioBook,
    togglePlayPause,
    toggleRepeatChapter,
    seekBy,
    seekTo,
    changePlaybackRate,
    setSleepTimer,
    selectAudioChapter,
    syncProgressToServer,
  } = useAura();

  const [trackWidth, setTrackWidth] = useState(280);

  useEffect(() => {
    if (!audioBook || audioBook.id !== bookId) {
      (async () => {
        if (offlineBooks[bookId]) {
          await startAudioBook(offlineBooks[bookId].book, 0, 0);
          return;
        }
        try {
          const detail = await apiFetch<BookDetail>(`/api/v1/books/${bookId}`);
          const idx = Math.max(
            0,
            detail.chapters.findIndex((c) => c.id === detail.progress?.chapter_id)
          );
          await startAudioBook(detail, idx, detail.progress?.audio_position_seconds || 0);
        } catch {
          // Handled by fallback view
        }
      })();
    }
  }, [apiFetch, audioBook, bookId, offlineBooks, startAudioBook]);

  if (!audioBook) {
    return (
      <View style={styles.screen}>
        <PurpleWaveHeader title="Player" onBack={() => router.back()} compact />
        <View style={styles.center}>
          <Text style={styles.loadingText}>Loading Audiobook Stream...</Text>
        </View>
      </View>
    );
  }

  const chapter = audioBook.chapters[audioChapterIdx];
  const totalDur = durationSec || chapter?.duration_seconds || 1;
  const progressPct = Math.min(100, (currentTimeSec / totalDur) * 100);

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
    <View style={styles.screen}>
      <PurpleWaveHeader
        title="Player"
        subtitle={offlineBooks[audioBook.id] ? 'Offline Ready' : 'Streaming Audio'}
        onBack={() => router.back()}
        rightIcon="settings"
        onRightPress={() => router.push('/equalizer')}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Floating Spinning Cover Disc matching reference Player screen */}
        <View style={styles.coverStage}>
          <SpinningDisc active={isPlaying} size={186}>
            <CoverArt
              url={audioBook.cover_url}
              apiBase={apiBase}
              title={audioBook.title}
              width={186}
              height={186}
              variant="circle"
              ringColor={AURA_THEME.white}
              accentColor={audioBook.category_color || AURA_THEME.purpleMid}
            />
          </SpinningDisc>

          <Text style={styles.title}>{audioBook.title}</Text>
          <Text style={styles.author}>
            {audioBook.author} • {audioBook.narrator}
          </Text>
          <View style={styles.chWaveRow}>
            <AudioWaveBars active={isPlaying} bars={6} color={AURA_THEME.purpleMid} maxHeight={18} />
            <Text style={styles.chapterTitle}>{chapter?.title}</Text>
          </View>
        </View>

        {/* Repeat & Quick Controls */}
        <View style={styles.quickActionRow}>
          <Pressable
            onPress={toggleRepeatChapter}
            style={[styles.miniPillBtn, repeatChapter && styles.miniPillBtnActive]}>
            <Ionicons
              name="repeat"
              size={16}
              color={repeatChapter ? AURA_THEME.white : AURA_THEME.purpleMid}
            />
            <Text style={[styles.miniPillText, repeatChapter && { color: AURA_THEME.white }]}>
              Repeat
            </Text>
          </Pressable>

          <Pressable onPress={() => router.push('/equalizer')} style={styles.miniPillBtn}>
            <Ionicons name="options" size={16} color={AURA_THEME.purpleMid} />
            <Text style={styles.miniPillText}>EQ: {eqSettings.preset}</Text>
          </Pressable>
        </View>

        {/* Interactive Progress Bar */}
        <View style={styles.progressWrap}>
          <Pressable
            onLayout={(e: LayoutChangeEvent) => setTrackWidth(e.nativeEvent.layout.width)}
            onPress={(e) => {
              const x = e.nativeEvent.locationX;
              const ratio = Math.max(0, Math.min(1, x / Math.max(1, trackWidth)));
              seekTo(ratio * totalDur);
            }}
            style={styles.trackHit}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${progressPct}%` }]} />
            </View>
          </Pressable>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{fmtTime(currentTimeSec)}</Text>
            <Text style={styles.timeText}>{fmtTime(totalDur)}</Text>
          </View>
        </View>

        {/* Transport Controls (Lime-Green Main Play/Pause matching screenshot) */}
        <View style={styles.transportRow}>
          <Pressable
            style={styles.skipBtn}
            disabled={audioChapterIdx <= 0}
            onPress={() => selectAudioChapter(audioChapterIdx - 1)}>
            <Ionicons
              name="play-skip-back"
              size={24}
              color={audioChapterIdx <= 0 ? AURA_THEME.inkFaint : AURA_THEME.purpleMid}
            />
          </Pressable>

          <Pressable style={styles.seekBtn} onPress={() => seekBy(-15)}>
            <Ionicons name="play-back" size={17} color={AURA_THEME.purpleMid} />
            <Text style={styles.seekText}>15s</Text>
          </Pressable>

          <Pressable style={styles.playMainBtn} onPress={togglePlayPause}>
            <Ionicons name={isPlaying ? 'pause' : 'play'} size={34} color={AURA_THEME.white} />
          </Pressable>

          <Pressable style={styles.seekBtn} onPress={() => seekBy(30)}>
            <Text style={styles.seekText}>30s</Text>
            <Ionicons name="play-forward" size={17} color={AURA_THEME.purpleMid} />
          </Pressable>

          <Pressable
            style={styles.skipBtn}
            disabled={audioChapterIdx >= audioBook.chapters.length - 1}
            onPress={() => selectAudioChapter(audioChapterIdx + 1)}>
            <Ionicons
              name="play-skip-forward"
              size={24}
              color={
                audioChapterIdx >= audioBook.chapters.length - 1
                  ? AURA_THEME.inkFaint
                  : AURA_THEME.purpleMid
              }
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

        {/* Whispersync Switch to E-Book */}
        {audioBook.has_ebook || audioBook.chapters.some((c) => c.content_text) ? (
          <Pressable style={styles.whisperBtn} onPress={switchToEbook}>
            <Ionicons name="book" size={18} color={AURA_THEME.white} />
            <Text style={styles.whisperBtnText}>Whispersync • Switch to E-Book Mode</Text>
          </Pressable>
        ) : null}

        {/* Audio Chapters */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>AUDIO CHAPTERS</Text>
          {audioBook.chapters.map((ch, idx) => (
            <Pressable
              key={ch.id}
              onPress={() => selectAudioChapter(idx)}
              style={[styles.chRow, idx === audioChapterIdx && styles.chRowActive]}>
              <Text style={[styles.chName, idx === audioChapterIdx && { color: AURA_THEME.purpleMid }]}>
                {ch.chapter_number}. {ch.title}
              </Text>
              <Text style={styles.chDur}>{ch.duration_seconds}s</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AURA_THEME.white },
  content: { paddingHorizontal: 18, paddingBottom: 36, gap: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: AURA_THEME.purpleMid, fontSize: 15, fontWeight: '800' },

  coverStage: { alignItems: 'center', gap: 6, marginTop: -8 },
  title: { color: AURA_THEME.ink, fontSize: 21, fontWeight: '900', marginTop: 6, textAlign: 'center' },
  author: { color: AURA_THEME.inkMuted, fontSize: 13, fontWeight: '600' },
  chWaveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  chapterTitle: { color: AURA_THEME.purpleMid, fontSize: 13.5, fontWeight: '800' },

  quickActionRow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  miniPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: AURA_THEME.purpleTint,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
  },
  miniPillBtnActive: {
    backgroundColor: AURA_THEME.purpleMid,
  },
  miniPillText: { color: AURA_THEME.purpleDark, fontSize: 12, fontWeight: '800' },

  progressWrap: { gap: 4 },
  trackHit: { paddingVertical: 8 },
  track: { height: 6, backgroundColor: AURA_THEME.purpleTint, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: AURA_THEME.purpleMid },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  timeText: { color: AURA_THEME.inkMuted, fontSize: 12, fontWeight: '700' },

  transportRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  skipBtn: { padding: 8 },
  seekBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
  },
  seekText: { color: AURA_THEME.purpleDark, fontSize: 12, fontWeight: '800' },
  playMainBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: AURA_THEME.lime,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: AURA_THEME.limeDark,
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },

  card: {
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  sectionLabel: { color: AURA_THEME.purpleMid, fontSize: 11, fontWeight: '900', letterSpacing: 0.7 },
  timerCountdown: { color: AURA_THEME.coral, fontSize: 12, fontWeight: '800' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipActive: { backgroundColor: AURA_THEME.purpleMid, borderColor: AURA_THEME.purpleMid },
  chipText: { color: AURA_THEME.inkMuted, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: AURA_THEME.white },

  whisperBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: AURA_THEME.purpleMid,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whisperBtnText: { color: AURA_THEME.white, fontSize: 13.5, fontWeight: '900' },

  chRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: AURA_THEME.border,
  },
  chRowActive: { backgroundColor: AURA_THEME.purpleTint, paddingHorizontal: 10, borderRadius: 10 },
  chName: { color: AURA_THEME.ink, fontSize: 13, fontWeight: '700', flex: 1 },
  chDur: { color: AURA_THEME.inkMuted, fontSize: 12 },
});
