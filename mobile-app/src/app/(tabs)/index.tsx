import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { CoverArt } from '@/components/CoverArt';
import {
  BannerItem,
  BookSummary,
  CategoryItem,
  LibraryEntry,
} from '@/constants/api';
import { useAura } from '@/context/AuraContext';

export default function DiscoverScreen() {
  const { apiBase, accessToken, apiFetch } = useAura();
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<number | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [books, setBooks] = useState<BookSummary[]>([]);
  const [continueList, setContinueList] = useState<LibraryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const qParam = query.trim() ? `q=${encodeURIComponent(query.trim())}` : '';
      const catParam = selectedCat ? `category_id=${selectedCat}` : '';
      const qs = [qParam, catParam].filter(Boolean).join('&');

      const [cats, bans, bks] = await Promise.all([
        apiFetch<CategoryItem[]>('/api/v1/categories'),
        apiFetch<BannerItem[]>('/api/v1/banners'),
        apiFetch<BookSummary[]>(`/api/v1/books${qs ? `?${qs}` : ''}`),
      ]);
      setCategories(cats);
      setBanners(bans);
      setBooks(bks);

      if (accessToken) {
        const lib = await apiFetch<LibraryEntry[]>('/api/v1/library?shelf=reading');
        setContinueList(lib);
      } else {
        setContinueList([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to connect to AuraRead API');
    } finally {
      setLoading(false);
    }
  }, [accessToken, apiFetch, query, selectedCat]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const trendingBooks = books.filter((b) => b.is_trending);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} tintColor="#34d399" />}>
      {/* Instant Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color="#6ee7b7" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search title, author, narrator, tag..."
          placeholderTextColor="#6b7280"
          value={query}
          onChangeText={setQuery}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color="#9ca3af" />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <View style={styles.errCard}>
          <Text style={styles.errText}>{error}</Text>
          <Pressable onPress={() => router.push('/(tabs)/profile')}>
            <Text style={styles.errLink}>Configure API URL in Profile →</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Featured Banners Carousel */}
      {banners.length > 0 && !query ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bannerRow}>
          {banners.map((ban) => (
            <Pressable
              key={ban.id}
              onPress={() => ban.book_id && router.push({ pathname: '/book/[id]', params: { id: String(ban.book_id) } })}
              style={[styles.bannerCard, { borderColor: ban.accent_hex }]}>
              <Text style={[styles.bannerBadge, { color: ban.accent_hex }]}>FEATURED COLLECTION</Text>
              <Text style={styles.bannerTitle}>{ban.title}</Text>
              <Text numberOfLines={2} style={styles.bannerSub}>
                {ban.subtitle}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {/* Continue Reading / Listening Horizontal Shelf */}
      {continueList.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Continue Reading &amp; Listening</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {continueList.map((item) => (
              <Pressable
                key={item.book_id}
                onPress={() =>
                  router.push({
                    pathname: item.progress.last_mode === 'listen' ? '/player/[id]' : '/reader/[id]',
                    params: { id: String(item.book_id) },
                  })
                }
                style={styles.continueCard}>
                <CoverArt url={item.cover_url} apiBase={apiBase} title={item.title} width={76} height={104} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text numberOfLines={1} style={styles.contTitle}>
                    {item.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.contAuthor}>
                    {item.author}
                  </Text>
                  <View style={styles.modeTag}>
                    <Ionicons
                      name={item.progress.last_mode === 'listen' ? 'headset' : 'book'}
                      size={12}
                      color="#34d399"
                    />
                    <Text style={styles.modeTagText}>
                      {item.progress.last_mode === 'listen'
                        ? `Audio • ${item.progress.audio_position_seconds}s`
                        : `${Math.round(item.progress.scroll_percentage)}% read`}
                    </Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Category Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
        <Pressable
          onPress={() => setSelectedCat(null)}
          style={[styles.catChip, selectedCat === null && styles.catChipActive]}>
          <Text style={[styles.catText, selectedCat === null && styles.catTextActive]}>All Genres</Text>
        </Pressable>
        {categories.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => setSelectedCat(selectedCat === c.id ? null : c.id)}
            style={[styles.catChip, selectedCat === c.id && styles.catChipActive]}>
            <Text style={[styles.catText, selectedCat === c.id && styles.catTextActive]}>{c.name}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Trending Audiobooks */}
      {trendingBooks.length > 0 && !query ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Trending Audiobooks</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {trendingBooks.map((book) => (
              <Pressable
                key={book.id}
                onPress={() => router.push({ pathname: '/book/[id]', params: { id: String(book.id) } })}
                style={styles.trendCard}>
                <CoverArt
                  url={book.cover_url}
                  apiBase={apiBase}
                  title={book.title}
                  width={136}
                  height={188}
                  accentColor={book.category_color}
                />
                <Text numberOfLines={1} style={styles.trendTitle}>
                  {book.title}
                </Text>
                <Text numberOfLines={1} style={styles.trendAuthor}>
                  {book.narrator}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Catalog Feed */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {query ? `Search Results (${books.length})` : 'Browse Catalog'}
        </Text>
        {loading && books.length === 0 ? <ActivityIndicator color="#34d399" /> : null}
        {books.map((book) => (
          <Pressable
            key={book.id}
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: String(book.id) } })}
            style={styles.bookRow}>
            <CoverArt
              url={book.cover_url}
              apiBase={apiBase}
              title={book.title}
              width={74}
              height={102}
              accentColor={book.category_color}
            />
            <View style={styles.bookMeta}>
              <Text style={styles.catLabel}>{book.category_name}</Text>
              <Text style={styles.bookTitle}>{book.title}</Text>
              <Text style={styles.bookAuthor}>
                {book.author} • Narrated by {book.narrator}
              </Text>
              <View style={styles.badgeRow}>
                <Text style={styles.ratingText}>★ {book.average_rating || 'New'}</Text>
                {book.has_ebook ? <Text style={styles.formatPill}>E-Book</Text> : null}
                {book.has_audiobook ? <Text style={styles.formatPillAudio}>Audio ({book.chapter_count} ch)</Text> : null}
              </View>
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050d0a' },
  content: { padding: 14, gap: 16, paddingBottom: 30 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0c1d17',
    borderWidth: 1,
    borderColor: '#1a4234',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, color: '#ecfdf5', fontSize: 14 },

  errCard: { backgroundColor: '#3f1219', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#f43f5e' },
  errText: { color: '#fecdd3', fontSize: 12 },
  errLink: { color: '#34d399', fontSize: 12, fontWeight: '700', marginTop: 4 },

  bannerRow: { gap: 12 },
  bannerCard: {
    width: 280,
    backgroundColor: '#0a1b15',
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 15,
    gap: 5,
  },
  bannerBadge: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  bannerTitle: { color: '#ffffff', fontSize: 16, fontWeight: '900' },
  bannerSub: { color: '#9ca3af', fontSize: 12 },

  section: { gap: 10 },
  sectionTitle: { color: '#ecfdf5', fontSize: 17, fontWeight: '800' },
  hRow: { gap: 12 },
  continueCard: {
    width: 245,
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#0c1f18',
    borderWidth: 1,
    borderColor: '#1c4435',
    borderRadius: 14,
    padding: 10,
    alignItems: 'center',
  },
  contTitle: { color: '#ecfdf5', fontSize: 14, fontWeight: '800' },
  contAuthor: { color: '#9ca3af', fontSize: 12 },
  modeTag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  modeTagText: { color: '#34d399', fontSize: 11, fontWeight: '700' },

  catRow: { gap: 8 },
  catChip: {
    backgroundColor: '#0c1d17',
    borderWidth: 1,
    borderColor: '#1c4234',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  catChipActive: { backgroundColor: '#10b981', borderColor: '#10b981' },
  catText: { color: '#9ca3af', fontSize: 12, fontWeight: '700' },
  catTextActive: { color: '#032016' },

  trendCard: { width: 136, gap: 5 },
  trendTitle: { color: '#ecfdf5', fontSize: 13, fontWeight: '800' },
  trendAuthor: { color: '#9ca3af', fontSize: 11 },

  bookRow: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#0a1a14',
    borderWidth: 1,
    borderColor: '#183b2e',
    borderRadius: 15,
    padding: 11,
  },
  bookMeta: { flex: 1, justifyContent: 'center', gap: 3 },
  catLabel: { color: '#34d399', fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  bookTitle: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
  bookAuthor: { color: '#9ca3af', fontSize: 12 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4, alignItems: 'center' },
  ratingText: { color: '#fbbf24', fontSize: 12, fontWeight: '800' },
  formatPill: {
    color: '#a7f3d0',
    backgroundColor: '#064e3b',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  formatPillAudio: {
    color: '#bae6fd',
    backgroundColor: '#0c4a6e',
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
});
