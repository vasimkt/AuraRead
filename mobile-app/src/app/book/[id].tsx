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
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { CoverArt } from '@/components/CoverArt';
import { BookDetail } from '@/constants/api';
import { useAura } from '@/context/AuraContext';

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookId = Number(id);
  const {
    apiBase,
    apiFetch,
    accessToken,
    offlineBooks,
    downloadBookOffline,
    removeOfflineBook,
    startAudioBook,
  } = useAura();

  const [book, setBook] = useState<BookDetail | null>(() => offlineBooks[bookId]?.book || null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const fetchBook = useCallback(async () => {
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
    fetchBook();
  }, [fetchBook]);

  if (loading && !book) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#34d399" />
      </View>
    );
  }

  if (!book) {
    return (
      <View style={styles.center}>
        <Text style={styles.err}>Unable to load book details.</Text>
      </View>
    );
  }

  const isOffline = Boolean(offlineBooks[book.id]);

  const handleToggleOffline = async () => {
    setDownloading(true);
    try {
      if (isOffline) {
        await removeOfflineBook(book.id);
      } else {
        await downloadBookOffline(book);
      }
    } finally {
      setDownloading(false);
    }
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
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Hero Metadata */}
      <View style={styles.heroRow}>
        <CoverArt
          url={book.cover_url}
          apiBase={apiBase}
          title={book.title}
          width={122}
          height={170}
          accentColor={book.category_color}
        />
        <View style={styles.heroMeta}>
          <Text style={styles.cat}>{book.category_name}</Text>
          <Text style={styles.title}>{book.title}</Text>
          <Text style={styles.author}>By {book.author}</Text>
          <Text style={styles.narrator}>Narrated by {book.narrator}</Text>
          <Text style={styles.rating}>
            ★ {book.average_rating || 'New'} ({book.review_count} reviews)
          </Text>
        </View>
      </View>

      {/* Whispersync Banner */}
      {book.progress ? (
        <View style={styles.whisperBanner}>
          <Ionicons name="sync" size={16} color="#34d399" />
          <Text style={styles.whisperText}>
            Whispersync: Last {book.progress.last_mode === 'listen' ? 'listened' : 'read'} at{' '}
            {Math.round(book.progress.scroll_percentage)}% • {book.progress.audio_position_seconds}s
          </Text>
        </View>
      ) : null}

      {/* Dual Mode CTAs */}
      <View style={styles.ctaRow}>
        <Pressable
          style={styles.readBtn}
          onPress={() => router.push({ pathname: '/reader/[id]', params: { id: String(book.id) } })}>
          <Ionicons name="book" size={18} color="#032016" />
          <Text style={styles.readBtnText}>Read E-Book</Text>
        </Pressable>

        <Pressable style={styles.listenBtn} onPress={() => handleListen()}>
          <Ionicons name="headset" size={18} color="#082f49" />
          <Text style={styles.listenBtnText}>Listen Audio</Text>
        </Pressable>
      </View>

      <View style={styles.actionRow}>
        <Pressable style={styles.secBtn} onPress={handleToggleOffline}>
          <Ionicons name={isOffline ? 'cloud-done' : 'cloud-download'} size={16} color="#a7f3d0" />
          <Text style={styles.secBtnText}>
            {downloading ? 'Downloading...' : isOffline ? 'Saved Offline ✓' : 'Download Offline'}
          </Text>
        </Pressable>

        {accessToken ? (
          <Pressable
            style={styles.secBtn}
            onPress={() =>
              apiFetch(`/api/v1/library/${book.id}`, {
                method: 'PUT',
                body: JSON.stringify({ shelf_status: 'saved', is_offline: isOffline }),
              }).then(fetchBook)
            }>
            <Ionicons name="bookmark" size={16} color="#a7f3d0" />
            <Text style={styles.secBtnText}>
              {book.library ? `In Library (${book.library.shelf_status})` : 'Add to Library'}
            </Text>
          </Pressable>
        ) : null}
      </View>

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
                <Ionicons name="play" size={14} color="#34d399" />
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>

      {/* Reviews */}
      <View style={styles.card}>
        <Text style={styles.sectionLabel}>READER REVIEWS</Text>
        <View style={styles.starRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => setRating(n)}>
              <Text style={{ fontSize: 22, color: n <= rating ? '#fbbf24' : '#374151' }}>★</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          style={styles.input}
          placeholder="Write your review..."
          placeholderTextColor="#6b7280"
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050d0a' },
  content: { padding: 16, gap: 14, paddingBottom: 34 },
  center: { flex: 1, backgroundColor: '#050d0a', alignItems: 'center', justifyContent: 'center' },
  err: { color: '#fca5a5' },

  heroRow: { flexDirection: 'row', gap: 14 },
  heroMeta: { flex: 1, justifyContent: 'center', gap: 4 },
  cat: { color: '#34d399', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  title: { color: '#ffffff', fontSize: 22, fontWeight: '900' },
  author: { color: '#d1fae5', fontSize: 14, fontWeight: '700' },
  narrator: { color: '#9ca3af', fontSize: 12 },
  rating: { color: '#fbbf24', fontSize: 13, fontWeight: '700', marginTop: 4 },

  whisperBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#09241b',
    borderWidth: 1,
    borderColor: '#10b981',
    borderRadius: 12,
    padding: 10,
  },
  whisperText: { color: '#a7f3d0', fontSize: 12, fontWeight: '700' },

  ctaRow: { flexDirection: 'row', gap: 10 },
  readBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#10b981',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readBtnText: { color: '#032016', fontWeight: '900', fontSize: 14 },
  listenBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#38bdf8',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listenBtnText: { color: '#082f49', fontWeight: '900', fontSize: 14 },

  actionRow: { flexDirection: 'row', gap: 10 },
  secBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#0c2019',
    borderWidth: 1,
    borderColor: '#1f4d3d',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secBtnText: { color: '#d1fae5', fontSize: 12, fontWeight: '700' },

  card: {
    backgroundColor: '#0a1914',
    borderWidth: 1,
    borderColor: '#183a2d',
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  sectionLabel: { color: '#34d399', fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  desc: { color: '#d1d5db', fontSize: 13.5, lineHeight: 20 },

  chapterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#122c23',
  },
  chTitle: { color: '#ecfdf5', fontSize: 13.5, fontWeight: '700' },
  chSub: { color: '#9ca3af', fontSize: 11, marginTop: 2 },
  chPlay: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#0e2d23',
    alignItems: 'center',
    justifyContent: 'center',
  },

  starRow: { flexDirection: 'row', gap: 6 },
  input: {
    backgroundColor: '#050d0a',
    borderWidth: 1,
    borderColor: '#1e4b3b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#ffffff',
    fontSize: 13,
  },
  submitReviewBtn: {
    backgroundColor: '#10b981',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  submitReviewText: { color: '#032016', fontWeight: '800', fontSize: 13 },
  reviewItem: { borderTopWidth: 1, borderTopColor: '#122c23', paddingTop: 8, gap: 3 },
  revHdr: { color: '#fde68a', fontSize: 12, fontWeight: '700' },
  revBody: { color: '#d1d5db', fontSize: 12.5 },
});
