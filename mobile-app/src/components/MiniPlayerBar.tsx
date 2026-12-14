import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AudioWaveBars } from '@/components/AnimatedVisualizer';
import { CoverArt } from '@/components/CoverArt';
import { AURA_THEME } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

export function MiniPlayerBar() {
  const {
    apiBase,
    audioBook,
    audioChapterIdx,
    isPlaying,
    togglePlayPause,
    currentTimeSec,
    durationSec,
  } = useAura();

  if (!audioBook) return null;
  const chapter = audioBook.chapters[audioChapterIdx];
  const pct = durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/player/[id]', params: { id: String(audioBook.id) } })}
      style={styles.bar}>
      <View style={[styles.progressLine, { width: `${pct}%` }]} />
      <View style={styles.row}>
        <CoverArt
          url={audioBook.cover_url}
          apiBase={apiBase}
          title={audioBook.title}
          width={40}
          height={40}
          variant="circle"
          ringColor={AURA_THEME.purpleLight}
        />
        <View style={styles.meta}>
          <Text numberOfLines={1} style={styles.title}>
            {audioBook.title}
          </Text>
          <View style={styles.subRow}>
            <AudioWaveBars active={isPlaying} bars={4} color={AURA_THEME.purpleMid} maxHeight={12} />
            <Text numberOfLines={1} style={styles.sub}>
              {chapter?.title || 'Playing Audiobook'}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            router.push('/equalizer');
          }}
          style={styles.fxBtn}>
          <Ionicons name="options" size={17} color={AURA_THEME.purpleMid} />
        </Pressable>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            togglePlayPause();
          }}
          style={styles.playBtn}>
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={19} color={AURA_THEME.white} />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: AURA_THEME.white,
    borderTopWidth: 1,
    borderTopColor: AURA_THEME.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    elevation: 8,
    shadowColor: AURA_THEME.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 },
  },
  progressLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 3,
    backgroundColor: AURA_THEME.lime,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  meta: { flex: 1, gap: 2 },
  title: { color: AURA_THEME.ink, fontSize: 13.5, fontWeight: '800' },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sub: { color: AURA_THEME.inkMuted, fontSize: 11, flex: 1 },
  fxBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AURA_THEME.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: AURA_THEME.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
