import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAura } from '@/context/AuraContext';

export function MiniPlayerBar() {
  const { audioBook, audioChapterIdx, isPlaying, togglePlayPause, currentTimeSec, durationSec } =
    useAura();

  if (!audioBook) return null;
  const chapter = audioBook.chapters[audioChapterIdx];
  const pct = durationSec > 0 ? Math.min(100, (currentTimeSec / durationSec) * 100) : 0;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/player/[id]', params: { id: String(audioBook.id) } })}
      style={styles.bar}>
      <View style={[styles.progressLine, { width: `${pct}%` }]} />
      <View style={styles.row}>
        <View style={styles.iconBadge}>
          <Ionicons name="headset" size={18} color="#34d399" />
        </View>
        <View style={styles.meta}>
          <Text numberOfLines={1} style={styles.title}>
            {audioBook.title}
          </Text>
          <Text numberOfLines={1} style={styles.sub}>
            {chapter?.title || 'Playing Audiobook'}
          </Text>
        </View>
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            togglePlayPause();
          }}
          style={styles.playBtn}>
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={20} color="#032016" />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: '#0c221b',
    borderTopWidth: 1,
    borderTopColor: '#1d4d3e',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  progressLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 2.5,
    backgroundColor: '#10b981',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#071712',
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: { flex: 1 },
  title: { color: '#ecfdf5', fontSize: 13, fontWeight: '800' },
  sub: { color: '#9ca3af', fontSize: 11 },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
