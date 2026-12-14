import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { AnimatedProgressRing, AudioWaveBars } from '@/components/AnimatedVisualizer';
import { CoverArt } from '@/components/CoverArt';
import { PurpleWaveHeader } from '@/components/PurpleWaveHeader';
import {
  BannerItem,
  BookDetail,
  BookSummary,
  CategoryItem,
  LibraryEntry,
} from '@/constants/api';
import { AURA_THEME, DISC_RING_COLORS, GENRE_GRADIENTS } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

type DiscoverTab = 'playlist' | 'covers' | 'genres' | 'authors';

export default function DiscoverScreen() {
  const {
    apiBase,
    accessToken,
    apiFetch,
    offlineBooks,
    downloadTasks,
    downloadBookOffline,
    audioBook,
    isPlaying,
    togglePlayPause,
    startAudioBook,
    hasSeenWelcome,
    isLoadingAuth,
  } = useAura();

  const [subTab, setSubTab] = useState<DiscoverTab>('playlist');
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<number | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [books, setBooks] = useState<BookSummary[]>([]);
  const [continueList, setContinueList] = useState<LibraryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoadingAuth && !hasSeenWelcome) {
      router.replace('/welcome');
    }
  }, [hasSeenWelcome, isLoadingAuth]);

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
      // Fallback to offline books so Discover still works offline
      const offList = Object.values(offlineBooks).map((p) => p.book);
      if (offList.length > 0) setBooks(offList);
    } finally {
      setLoading(false);
    }
  }, [accessToken, apiFetch, offlineBooks, query, selectedCat]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  const authorGroups = useMemo(() => {
    const map = new Map<string, BookSummary[]>();
    for (const b of books) {
      const list = map.get(b.author) || [];
      list.push(b);
      map.set(b.author, list);
    }
    return Array.from(map.entries());
  }, [books]);

  const quickPlayBook = async (bookId: number) => {
    if (audioBook?.id === bookId) {
      togglePlayPause();
      return;
    }
    try {
      const detail = offlineBooks[bookId]?.book || (await apiFetch<BookDetail>(`/api/v1/books/${bookId}`));
      await startAudioBook(detail, 0, detail.progress?.audio_position_seconds || 0);
    } catch {
      router.push({ pathname: '/book/[id]', params: { id: String(bookId) } });
    }
  };

  const quickDownloadBook = async (bookId: number) => {
    try {
      const detail = offlineBooks[bookId]?.book || (await apiFetch<BookDetail>(`/api/v1/books/${bookId}`));
      await downloadBookOffline(detail, 'both');
    } catch {
      router.push({ pathname: '/book/[id]', params: { id: String(bookId) } });
    }
  };

  return (
    <View style={styles.screen}>
      <PurpleWaveHeader
        title="AuraRead"
        subtitle="Audiobooks • E-Books • Offline"
        secondRightIcon="mic"
        onSecondRightPress={() => router.push('/identify')}
        rightIcon="options"
        onRightPress={() => router.push('/equalizer')}
        activeSubTab={subTab}
        onSelectSubTab={(k) => setSubTab(k as DiscoverTab)}
        subTabs={[
          { key: 'playlist', label: 'Playlist' },
          { key: 'covers', label: 'Covers' },
          { key: 'genres', label: 'Genres' },
          { key: 'authors', label: 'Authors' },
        ]}
        compact
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadData} tintColor={AURA_THEME.purpleMid} />
        }>
        {/* Search + Voice Identify + Reels Shortcut */}
        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={AURA_THEME.purpleMid} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search books, authors, narrators..."
              placeholderTextColor={AURA_THEME.inkFaint}
              value={query}
              onChangeText={setQuery}
            />
            {query ? (
              <Pressable onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={18} color={AURA_THEME.inkMuted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable onPress={() => router.push('/identify')} style={styles.micPill}>
            <Ionicons name="mic" size={18} color={AURA_THEME.white} />
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errCard}>
            <Text style={styles.errText}>{error}</Text>
            <Pressable onPress={() => router.push('/(tabs)/profile')}>
              <Text style={styles.errLink}>Configure API Server in Profile →</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Active Filter Pill */}
        {selectedCat !== null ? (
          <View style={styles.filterBanner}>
            <Text style={styles.filterBannerText}>
              Genre: {categories.find((c) => c.id === selectedCat)?.name || 'Filtered'}
            </Text>
            <Pressable onPress={() => setSelectedCat(null)}>
              <Text style={styles.filterClear}>Clear Filter</Text>
            </Pressable>
          </View>
        ) : null}

        {subTab === 'genres' ? (
          <View style={styles.genresGrid}>
            <Pressable
              onPress={() => {
                setSelectedCat(null);
                setSubTab('playlist');
              }}
              style={styles.genreCard}>
              <Svg style={StyleSheet.absoluteFill} viewBox="0 0 320 110" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="allG" x1="0%" y1="0%" x2="100%" y2="100%">
                    <Stop offset="0%" stopColor={AURA_THEME.purpleDark} />
                    <Stop offset="100%" stopColor={AURA_THEME.purpleLight} />
                  </LinearGradient>
                </Defs>
                <Rect width="320" height="110" rx="18" fill="url(#allG)" />
                <Path d="M0,75 Q90,25 180,68 T320,45 L320,110 L0,110 Z" fill="rgba(255,255,255,0.12)" />
              </Svg>
              <Text style={styles.genreTitle}>All Books &amp; Audio</Text>
              <Text style={styles.genreSub}>Full AuraRead Library</Text>
            </Pressable>

            {categories.map((c, idx) => {
              const [c1, c2] = GENRE_GRADIENTS[idx % GENRE_GRADIENTS.length];
              return (
                <Animated.View key={c.id} entering={FadeInDown.delay(idx * 60).springify()}>
                  <Pressable
                    onPress={() => {
                      setSelectedCat(c.id);
                      setSubTab('playlist');
                    }}
                    style={styles.genreCard}>
                    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 320 110" preserveAspectRatio="none">
                      <Defs>
                        <LinearGradient id={`g-${c.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                          <Stop offset="0%" stopColor={c1} />
                          <Stop offset="100%" stopColor={c2} />
                        </LinearGradient>
                      </Defs>
                      <Rect width="320" height="110" rx="18" fill={`url(#g-${c.id})`} />
                      <Path
                        d="M-10,80 Q80,30 165,72 T330,48 L330,110 L-10,110 Z"
                        fill="rgba(255,255,255,0.12)"
                      />
                    </Svg>
                    <Text style={styles.genreTitle}>{c.name}</Text>
                    <Text style={styles.genreSub}>Tap to explore audiobooks &amp; e-books →</Text>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        ) : subTab === 'covers' ? (
          <View style={styles.albumsGrid}>
            {books.map((book, idx) => (
              <Animated.View
                key={book.id}
                entering={FadeInDown.delay(idx * 55).springify()}
                style={styles.albumCell}>
                <Pressable
                  onPress={() => router.push({ pathname: '/book/[id]', params: { id: String(book.id) } })}
                  style={styles.albumTouch}>
                  <CoverArt
                    url={book.cover_url}
                    apiBase={apiBase}
                    title={book.title}
                    width={136}
                    height={136}
                    variant="circle"
                    ringColor={DISC_RING_COLORS[idx % DISC_RING_COLORS.length]}
                    accentColor={book.category_color || AURA_THEME.purpleMid}
                  />
                  <Text numberOfLines={1} style={styles.albumTitle}>
                    {book.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.albumAuthor}>
                    {book.author}
                  </Text>
                </Pressable>
              </Animated.View>
            ))}
          </View>
        ) : subTab === 'authors' ? (
          <View style={styles.section}>
            {authorGroups.map(([author, list], idx) => (
              <Animated.View
                key={author}
                entering={FadeInDown.delay(idx * 60)}
                style={styles.authorCard}>
                <View style={styles.authorHdr}>
                  <View style={styles.authorAvatar}>
                    <Text style={styles.authorInitial}>{author.slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.authorName}>{author}</Text>
                    <Text style={styles.authorCount}>
                      {list.length} {list.length === 1 ? 'title' : 'titles'} available
                    </Text>
                  </View>
                </View>
                {list.map((b) => (
                  <Pressable
                    key={b.id}
                    onPress={() => router.push({ pathname: '/book/[id]', params: { id: String(b.id) } })}
                    style={styles.authorBookRow}>
                    <CoverArt
                      url={b.cover_url}
                      apiBase={apiBase}
                      title={b.title}
                      width={44}
                      height={44}
                      variant="circle"
                    />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.rowTitle}>
                        {b.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.rowSub}>
                        {b.narrator} • {b.chapter_count} ch
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={AURA_THEME.inkFaint} />
                  </Pressable>
                ))}
              </Animated.View>
            ))}
          </View>
        ) : (
          <>
            {/* Interactive Reels / Story Teaser Banner */}
            <Pressable onPress={() => router.push('/(tabs)/reels')} style={styles.reelsPromo}>
              <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 92" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="reelsPromoGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor={AURA_THEME.purpleDark} />
                    <Stop offset="100%" stopColor={AURA_THEME.purpleLight} />
                  </LinearGradient>
                </Defs>
                <Rect width="360" height="92" rx="18" fill="url(#reelsPromoGrad)" />
                <Path d="M210,0 Q260,65 360,25 L360,92 L180,92 Z" fill="rgba(255,255,255,0.1)" />
              </Svg>
              <View style={styles.reelsPromoIcon}>
                <Ionicons name="videocam" size={22} color={AURA_THEME.purpleDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.reelsPromoTitle}>Aura Book Reels • Video Story Feed</Text>
                <Text style={styles.reelsPromoSub}>
                  Swipe animated book previews, live audio clips &amp; 1-tap offline downloads
                </Text>
              </View>
              <AudioWaveBars active bars={4} color={AURA_THEME.lime} maxHeight={20} />
            </Pressable>

            {/* Featured Collections Carousel */}
            {banners.length > 0 && !query ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.bannerRow}>
                {banners.map((ban) => (
                  <Pressable
                    key={ban.id}
                    onPress={() =>
                      ban.book_id &&
                      router.push({ pathname: '/book/[id]', params: { id: String(ban.book_id) } })
                    }
                    style={styles.bannerCard}>
                    <Text style={styles.bannerBadge}>FEATURED COLLECTION</Text>
                    <Text style={styles.bannerTitle}>{ban.title}</Text>
                    <Text numberOfLines={2} style={styles.bannerSub}>
                      {ban.subtitle}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            {/* Continue Shelf */}
            {continueList.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Continue Reading &amp; Listening</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hRow}>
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
                      <CoverArt
                        url={item.cover_url}
                        apiBase={apiBase}
                        title={item.title}
                        width={58}
                        height={58}
                        variant="circle"
                        ringColor={AURA_THEME.lime}
                      />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text numberOfLines={1} style={styles.rowTitle}>
                          {item.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.rowSub}>
                          {item.author}
                        </Text>
                        <Text style={styles.modeTagText}>
                          {item.progress.last_mode === 'listen'
                            ? `Audio • ${item.progress.audio_position_seconds}s`
                            : `${Math.round(item.progress.scroll_percentage)}% read`}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {/* Playlist-style Audiobook & E-Book Rows */}
            <View style={styles.section}>
              <View style={styles.sectionHdr}>
                <Text style={styles.sectionTitle}>
                  {query ? `Search Results (${books.length})` : 'Audiobooks & E-Books'}
                </Text>
                <Pressable onPress={() => router.push('/(tabs)/downloads')}>
                  <Text style={styles.sectionLink}>Downloader →</Text>
                </Pressable>
              </View>

              {loading && books.length === 0 ? (
                <ActivityIndicator color={AURA_THEME.purpleMid} style={{ marginTop: 20 }} />
              ) : null}

              {books.map((book, idx) => {
                const isActivePlaying = audioBook?.id === book.id && isPlaying;
                const isSavedOffline = Boolean(offlineBooks[book.id]);
                const task = downloadTasks[book.id];
                const isDownloading = task?.status === 'downloading';

                return (
                  <Animated.View
                    key={book.id}
                    entering={FadeInDown.delay(idx * 45).springify()}
                    style={[styles.playlistRow, isActivePlaying && styles.playlistRowActive]}>
                    <Pressable
                      onPress={() =>
                        router.push({ pathname: '/book/[id]', params: { id: String(book.id) } })
                      }
                      style={styles.playlistMain}>
                      <CoverArt
                        url={book.cover_url}
                        apiBase={apiBase}
                        title={book.title}
                        width={54}
                        height={54}
                        variant="circle"
                        ringColor={isActivePlaying ? AURA_THEME.lime : AURA_THEME.purpleTint}
                        accentColor={book.category_color || AURA_THEME.purpleMid}
                      />
                      <View style={styles.rowMeta}>
                        <Text numberOfLines={1} style={styles.rowTitle}>
                          {book.title}
                        </Text>
                        <View style={styles.rowMetaLine}>
                          <Text numberOfLines={1} style={styles.rowSub}>
                            {book.author}
                          </Text>
                          <View style={styles.limeDot} />
                          <Text style={styles.rowDur}>{book.chapter_count} ch</Text>
                          {book.has_ebook ? <Text style={styles.miniPill}>E-Book</Text> : null}
                        </View>
                      </View>
                    </Pressable>

                    {/* 1-Tap Offline Downloader Button */}
                    <Pressable
                      onPress={() => quickDownloadBook(book.id)}
                      style={styles.dlBtn}
                      hitSlop={6}>
                      {isDownloading ? (
                        <AnimatedProgressRing
                          progress={task.progress}
                          size={30}
                          strokeWidth={3}
                          color={AURA_THEME.purpleMid}
                          trackColor={AURA_THEME.purpleTint}
                        />
                      ) : (
                        <Ionicons
                          name={isSavedOffline ? 'cloud-done' : 'cloud-download-outline'}
                          size={19}
                          color={isSavedOffline ? AURA_THEME.limeDark : AURA_THEME.purpleMid}
                        />
                      )}
                    </Pressable>

                    {/* Play / Pause Disc Action */}
                    <Pressable
                      onPress={() => quickPlayBook(book.id)}
                      style={[styles.circlePlayBtn, isActivePlaying && styles.circlePlayBtnActive]}>
                      <Ionicons
                        name={isActivePlaying ? 'pause' : 'play'}
                        size={16}
                        color={AURA_THEME.white}
                      />
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AURA_THEME.lavenderBg },
  scroll: { flex: 1 },
  content: { padding: 14, gap: 14, paddingBottom: 28 },

  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  searchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    elevation: 2,
    shadowColor: AURA_THEME.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 6,
  },
  searchInput: { flex: 1, color: AURA_THEME.ink, fontSize: 13.5, fontWeight: '600' },
  micPill: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AURA_THEME.purpleMid,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },

  errCard: {
    backgroundColor: '#FFF1F2',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: AURA_THEME.rose,
  },
  errText: { color: '#9F1239', fontSize: 12, fontWeight: '600' },
  errLink: { color: AURA_THEME.purpleMid, fontSize: 12, fontWeight: '800', marginTop: 4 },

  filterBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: AURA_THEME.purpleTint,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  filterBannerText: { color: AURA_THEME.purpleDark, fontSize: 12.5, fontWeight: '800' },
  filterClear: { color: AURA_THEME.coral, fontSize: 12, fontWeight: '800' },

  reelsPromo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    padding: 14,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: AURA_THEME.purpleMid,
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
  reelsPromoIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AURA_THEME.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reelsPromoTitle: { color: AURA_THEME.white, fontSize: 14, fontWeight: '900' },
  reelsPromoSub: { color: 'rgba(255,255,255,0.82)', fontSize: 11.5, marginTop: 2 },

  bannerRow: { gap: 12 },
  bannerCard: {
    width: 260,
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 18,
    padding: 14,
    gap: 4,
    elevation: 2,
  },
  bannerBadge: { color: AURA_THEME.coral, fontSize: 10, fontWeight: '900', letterSpacing: 0.9 },
  bannerTitle: { color: AURA_THEME.ink, fontSize: 15.5, fontWeight: '900' },
  bannerSub: { color: AURA_THEME.inkMuted, fontSize: 12 },

  section: { gap: 10 },
  sectionHdr: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: AURA_THEME.ink, fontSize: 16.5, fontWeight: '900' },
  sectionLink: { color: AURA_THEME.purpleMid, fontSize: 12.5, fontWeight: '800' },
  hRow: { gap: 10 },
  continueCard: {
    width: 225,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AURA_THEME.white,
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  modeTagText: { color: AURA_THEME.purpleMid, fontSize: 11, fontWeight: '800' },

  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AURA_THEME.white,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  playlistRowActive: {
    backgroundColor: AURA_THEME.purpleTint,
    borderColor: AURA_THEME.purpleSoft,
  },
  playlistMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
  rowMeta: { flex: 1, gap: 3 },
  rowTitle: { color: AURA_THEME.ink, fontSize: 14.5, fontWeight: '800' },
  rowMetaLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowSub: { color: AURA_THEME.inkMuted, fontSize: 12, maxWidth: 125 },
  limeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: AURA_THEME.limeDark },
  rowDur: { color: AURA_THEME.inkMuted, fontSize: 11.5, fontWeight: '700' },
  miniPill: {
    color: AURA_THEME.purpleMid,
    backgroundColor: AURA_THEME.purpleTint,
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  dlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AURA_THEME.lavenderBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circlePlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AURA_THEME.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circlePlayBtnActive: {
    backgroundColor: AURA_THEME.limeDark,
  },

  albumsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 18,
    paddingTop: 6,
  },
  albumCell: { width: '48%', alignItems: 'center' },
  albumTouch: { alignItems: 'center', gap: 7, width: '100%' },
  albumTitle: { color: AURA_THEME.ink, fontSize: 14, fontWeight: '800', textAlign: 'center' },
  albumAuthor: { color: AURA_THEME.inkMuted, fontSize: 12, textAlign: 'center' },

  genresGrid: { gap: 12, paddingTop: 4 },
  genreCard: {
    height: 102,
    borderRadius: 18,
    justifyContent: 'center',
    paddingHorizontal: 22,
    overflow: 'hidden',
    elevation: 4,
  },
  genreTitle: { color: AURA_THEME.white, fontSize: 22, fontWeight: '900' },
  genreSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600', marginTop: 3 },

  authorCard: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 18,
    padding: 13,
    gap: 10,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  authorHdr: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: AURA_THEME.purpleMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorInitial: { color: AURA_THEME.white, fontSize: 17, fontWeight: '900' },
  authorName: { color: AURA_THEME.ink, fontSize: 15, fontWeight: '900' },
  authorCount: { color: AURA_THEME.inkMuted, fontSize: 12 },
  authorBookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: AURA_THEME.lavenderBg,
  },
});
