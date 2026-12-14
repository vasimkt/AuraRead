import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AnimatedProgressRing } from '@/components/AnimatedVisualizer';
import { CoverArt } from '@/components/CoverArt';
import { PurpleWaveHeader } from '@/components/PurpleWaveHeader';
import { BookDetail } from '@/constants/api';
import { AURA_THEME } from '@/constants/theme';
import { DownloadMode, useAura } from '@/context/AuraContext';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookId = Number(id);
  const {
    apiBase,
    apiFetch,
    accessToken,
    offlineBooks,
    downloadTasks,
    downloadBookOffline,
    removeOfflineBook,
    startAudioBook,
    likedBookIds,
    toggleLikeBook,
  } = useAura();

  const [book, setBook] = useState<BookDetail | null>(() => offlineBooks[bookId]?.book || null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const fetchBook = useCallback(async () => {
    if (bookId < 0 && offlineBooks[bookId]) {
      setBook(offlineBooks[bookId].book);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<BookDetail>(`/api/v1/books/${bookId}`);
      setBook(data);
    } catch {
      if (offlineBooks[bookId]) setBook(offlineBooks[bookId].book);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, bookId, offlineBooks]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchBook();
    });
    return () => {
      active = false;
    };
  }, [fetchBook]);

  if (loading && !book) {
    return (
      <View style={styles.screen}>
        <PurpleWaveHeader title="Book Details" onBack={() => router.back()} compact />
        <View style={styles.center}>
          <ActivityIndicator color={AURA_THEME.purpleMid} size="large" />
        </View>
      </View>
    );
  }

  if (!book) {
    return (
      <View style={styles.screen}>
        <PurpleWaveHeader title="Book Details" onBack={() => router.back()} compact />
        <View style={styles.center}>
          <Text style={styles.err}>Unable to load book details.</Text>
        </View>
      </View>
    );
  }

  const offlinePkg = offlineBooks[book.id];
  const isOffline = Boolean(offlinePkg);
  const dlTask = downloadTasks[book.id];
  const isDownloading = dlTask?.status === 'downloading';
  const isLiked = likedBookIds.includes(book.id);

  const handleDownload = async (mode: DownloadMode) => {
    await downloadBookOffline(book, mode);
  };

  const handleListen = async (chIndex?: number) => {
    const targetIdx =
      typeof chIndex === 'number'
        ? chIndex
        : Math.max(
            0,
            book.chapters.findIndex((c) => c.id === book.progress?.chapter_id)
          );
    const startSec = typeof chIndex === 'number' ? 0 : book.progress?.audio_position_seconds || 0;
    await startAudioBook(book, targetIdx, startSec);
    router.push({ pathname: '/player/[id]', params: { id: String(book.id) } });
  };

  const handleReviewSubmit = async () => {
    if (book.id < 0) return;
    if (!accessToken) {
      router.push('/auth');
      return;
    }
    if (!comment.trim()) return;
    await apiFetch(`/api/v1/books/${book.id}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    });
    setComment('');
    fetchBook();
  };

  return (
    <View style={styles.screen}>
      <PurpleWaveHeader
        title="Book Studio"
        subtitle={book.category_name}
        onBack={() => router.back()}
        secondRightIcon={isLiked ? 'heart' : 'heart-outline'}
        onSecondRightPress={() => toggleLikeBook(book.id)}
        rightIcon="options"
        onRightPress={() => router.push('/equalizer')}
        compact
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Hero Card */}
        <Animated.View entering={FadeInDown.springify()} style={styles.heroCard}>
          <CoverArt
            url={book.cover_url}
            apiBase={apiBase}
            title={book.title}
            width={114}
            height={154}
            accentColor={book.category_color || AURA_THEME.purpleMid}
          />
          <View style={styles.heroMeta}>
            <Text style={styles.cat}>{book.category_name}</Text>
            <Text style={styles.title}>{book.title}</Text>
            <Text style={styles.author}>By {book.author}</Text>
            <Text style={styles.narrator}>Narrated by {book.narrator}</Text>
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={13} color={AURA_THEME.amber} />
              <Text style={styles.rating}>
                {book.average_rating || 'New'} ({book.review_count} reviews)
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Whispersync Banner */}
        {book.progress ? (
          <View style={styles.whisperBanner}>
            <Ionicons name="sync" size={16} color={AURA_THEME.purpleMid} />
            <Text style={styles.whisperText}>
              Whispersync: Last {book.progress.last_mode === 'listen' ? 'listened' : 'read'} at{' '}
              {Math.round(book.progress.scroll_percentage)}% • {book.progress.audio_position_seconds}s
            </Text>
          </View>
        ) : null}

        {/* Primary Dual Mode CTAs */}
        <View style={styles.ctaRow}>
          {book.has_ebook || book.chapters.some((c) => c.content_text) ? (
            <Pressable
              style={styles.readBtn}
              onPress={() => router.push({ pathname: '/reader/[id]', params: { id: String(book.id) } })}>
              <Ionicons name="book" size={18} color={AURA_THEME.white} />
              <Text style={styles.readBtnText}>Read E-Book</Text>
            </Pressable>
          ) : null}

          {book.has_audiobook || book.chapters.some((c) => c.audio_url) ? (
            <Pressable style={styles.listenBtn} onPress={() => handleListen()}>
              <Ionicons name="headset" size={18} color={AURA_THEME.ink} />
              <Text style={styles.listenBtnText}>Listen Audio</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Offline Downloader Box (Audiobook + E-Book) */}
        <View style={styles.card}>
          <View style={styles.dlHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionLabel}>OFFLINE DOWNLOADER</Text>
              <Text style={styles.dlStatusSub}>
                {isDownloading
                  ? dlTask.currentItem
                  : isOffline
                    ? `Saved offline (${offlinePkg.mode.toUpperCase()}) • ${Math.max(1, Math.round(offlinePkg.totalBytes / 1024))} KB`
                    : 'Download Audiobook audio files & E-Book text for offline use'}
              </Text>
            </View>
            {isDownloading ? (
              <AnimatedProgressRing
                progress={dlTask.progress}
                size={44}
                strokeWidth={4}
                color={AURA_THEME.purpleMid}
                trackColor={AURA_THEME.purpleTint}
              />
            ) : isOffline ? (
              <Pressable onPress={() => removeOfflineBook(book.id)} style={styles.removeDlBtn}>
                <Ionicons name="trash-outline" size={16} color={AURA_THEME.rose} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.dlButtonsRow}>
            <Pressable
              disabled={isDownloading}
              onPress={() => handleDownload('both')}
              style={[styles.dlModeBtn, styles.dlModePrimary]}>
              <Ionicons name="cloud-download" size={15} color={AURA_THEME.white} />
              <Text style={styles.dlModePrimaryText}>Audio + Book</Text>
            </Pressable>
            <Pressable
              disabled={isDownloading}
              onPress={() => handleDownload('audio')}
              style={styles.dlModeBtn}>
              <Ionicons name="headset-outline" size={15} color={AURA_THEME.purpleMid} />
              <Text style={styles.dlModeText}>Audio Only</Text>
            </Pressable>
            <Pressable
              disabled={isDownloading}
              onPress={() => handleDownload('ebook')}
              style={styles.dlModeBtn}>
              <Ionicons name="document-text-outline" size={15} color={AURA_THEME.purpleMid} />
              <Text style={styles.dlModeText}>Book Only</Text>
            </Pressable>
          </View>
        </View>

        {accessToken && book.id > 0 ? (
          <Pressable
            style={styles.libraryBtn}
            onPress={() =>
              apiFetch(`/api/v1/library/${book.id}`, {
                method: 'PUT',
                body: JSON.stringify({ shelf_status: 'saved', is_offline: isOffline }),
              }).then(fetchBook)
            }>
            <Ionicons name="bookmark" size={16} color={AURA_THEME.purpleMid} />
            <Text style={styles.libraryBtnText}>
              {book.library ? `In My Collection (${book.library.shelf_status})` : 'Save to My Collection'}
            </Text>
          </Pressable>
        ) : null}

        {/* Synopsis */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>SYNOPSIS</Text>
          <Text style={styles.desc}>{book.description}</Text>
        </View>

        {/* Chapters */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>CHAPTERS ({book.chapters.length})</Text>
          {book.chapters.map((ch, idx) => (
            <View key={ch.id} style={styles.chapterRow}>
              <Pressable
                style={{ flex: 1 }}
                onPress={() =>
                  router.push({
                    pathname: '/reader/[id]',
                    params: { id: String(book.id), chapterIdx: String(idx) },
                  })
                }>
                <Text style={styles.chTitle}>
                  {ch.chapter_number}. {ch.title}
                </Text>
                <Text style={styles.chSub}>Tap to read • {ch.duration_seconds}s audio</Text>
              </Pressable>
              {ch.audio_url ? (
                <Pressable onPress={() => handleListen(idx)} style={styles.chPlay}>
                  <Ionicons name="play" size={15} color={AURA_THEME.white} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>

        {/* Reviews */}
        {book.id > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>READER REVIEWS</Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRating(n)}>
                  <Text style={{ fontSize: 22, color: n <= rating ? AURA_THEME.amber : AURA_THEME.border }}>
                    ★
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Write your review..."
              placeholderTextColor={AURA_THEME.inkFaint}
              value={comment}
              onChangeText={setComment}
            />
            <Pressable style={styles.submitReviewBtn} onPress={handleReviewSubmit}>
              <Text style={styles.submitReviewText}>Post Review</Text>
            </Pressable>

            {book.reviews.map((r) => (
              <View key={r.id} style={styles.reviewItem}>
                <Text style={styles.revHdr}>
                  {r.reviewer_name} • {'★'.repeat(r.rating)}
                </Text>
                <Text style={styles.revBody}>{r.comment}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AURA_THEME.lavenderBg },
  content: { padding: 14, gap: 13, paddingBottom: 34 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  err: { color: AURA_THEME.rose, fontWeight: '700' },

  heroCard: {
    flexDirection: 'row',
    gap: 14,
    backgroundColor: AURA_THEME.white,
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  heroMeta: { flex: 1, justifyContent: 'center', gap: 4 },
  cat: { color: AURA_THEME.purpleMid, fontSize: 10.5, fontWeight: '900', textTransform: 'uppercase' },
  title: { color: AURA_THEME.ink, fontSize: 20, fontWeight: '900' },
  author: { color: AURA_THEME.inkMuted, fontSize: 13.5, fontWeight: '700' },
  narrator: { color: AURA_THEME.inkFaint, fontSize: 12 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  rating: { color: AURA_THEME.ink, fontSize: 12.5, fontWeight: '800' },

  whisperBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AURA_THEME.purpleTint,
    borderRadius: 14,
    padding: 11,
  },
  whisperText: { color: AURA_THEME.purpleDark, fontSize: 12, fontWeight: '800', flex: 1 },

  ctaRow: { flexDirection: 'row', gap: 10 },
  readBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: AURA_THEME.purpleMid,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  readBtnText: { color: AURA_THEME.white, fontWeight: '900', fontSize: 14 },
  listenBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: AURA_THEME.lime,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  listenBtnText: { color: AURA_THEME.ink, fontWeight: '900', fontSize: 14 },

  card: {
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 18,
    padding: 14,
    gap: 10,
  },
  sectionLabel: { color: AURA_THEME.purpleMid, fontSize: 11, fontWeight: '900', letterSpacing: 0.7 },

  dlHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dlStatusSub: { color: AURA_THEME.inkMuted, fontSize: 12, marginTop: 2 },
  removeDlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dlButtonsRow: { flexDirection: 'row', gap: 8 },
  dlModeBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dlModePrimary: {
    backgroundColor: AURA_THEME.purpleMid,
    borderColor: AURA_THEME.purpleMid,
  },
  dlModePrimaryText: { color: AURA_THEME.white, fontSize: 11.5, fontWeight: '800' },
  dlModeText: { color: AURA_THEME.purpleDark, fontSize: 11.5, fontWeight: '800' },

  libraryBtn: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryBtnText: { color: AURA_THEME.purpleDark, fontSize: 13, fontWeight: '800' },
  desc: { color: AURA_THEME.inkMuted, fontSize: 13.5, lineHeight: 20 },

  chapterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: AURA_THEME.lavenderBg,
  },
  chTitle: { color: AURA_THEME.ink, fontSize: 13.5, fontWeight: '800' },
  chSub: { color: AURA_THEME.inkMuted, fontSize: 11.5, marginTop: 2 },
  chPlay: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AURA_THEME.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },

  starRow: { flexDirection: 'row', gap: 6 },
  input: {
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: AURA_THEME.ink,
    fontSize: 13,
  },
  submitReviewBtn: {
    backgroundColor: AURA_THEME.purpleMid,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: 'center',
  },
  submitReviewText: { color: AURA_THEME.white, fontWeight: '900', fontSize: 13 },
  reviewItem: { borderTopWidth: 1, borderTopColor: AURA_THEME.lavenderBg, paddingTop: 8, gap: 3 },
  revHdr: { color: AURA_THEME.purpleDark, fontSize: 12, fontWeight: '800' },
  revBody: { color: AURA_THEME.inkMuted, fontSize: 12.5 },
});
