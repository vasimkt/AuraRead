import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  FadeInUp,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import {
  AnimatedProgressRing,
  AudioWaveBars,
  ScrollingTickerText,
} from '@/components/AnimatedVisualizer';
import { CoverArt } from '@/components/CoverArt';
import { BookDetail, BookSummary } from '@/constants/api';
import { AURA_THEME, GENRE_GRADIENTS } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

interface ReelQuote {
  hook: string;
  excerpt: string;
}

const FALLBACK_REELS: BookSummary[] = [
  {
    id: 1,
    title: 'Meditations',
    author: 'Marcus Aurelius',
    narrator: 'Aura Studio Voice',
    category_id: 1,
    category_name: 'Philosophy',
    category_color: '#4C36C2',
    language: 'English',
    tags: ['stoic', 'mindset', 'classic'],
    description:
      'You have power over your mind — not outside events. Realize this, and you will find strength.',
    cover_url: null,
    total_pages: 184,
    total_duration_seconds: 14400,
    has_ebook: true,
    has_audiobook: true,
    is_featured: true,
    is_trending: true,
    average_rating: 4.9,
    review_count: 1420,
    chapter_count: 12,
  },
  {
    id: 2,
    title: 'The Art of War',
    author: 'Sun Tzu',
    narrator: 'Marcus Sterling',
    category_id: 2,
    category_name: 'Strategy',
    category_color: '#6A56E8',
    language: 'English',
    tags: ['strategy', 'leadership', 'focus'],
    description:
      'In the midst of chaos, there is also opportunity. Supreme excellence consists in breaking resistance without fighting.',
    cover_url: null,
    total_pages: 120,
    total_duration_seconds: 7200,
    has_ebook: true,
    has_audiobook: true,
    is_featured: true,
    is_trending: true,
    average_rating: 4.8,
    review_count: 980,
    chapter_count: 13,
  },
  {
    id: 3,
    title: 'The Time Machine',
    author: 'H. G. Wells',
    narrator: 'Clara Vance',
    category_id: 3,
    category_name: 'Sci-Fi',
    category_color: '#372588',
    language: 'English',
    tags: ['scifi', 'adventure', 'classic'],
    description:
      'Time is only a kind of space. Watch the centuries unfold in seconds as the brass lever locks forward.',
    cover_url: null,
    total_pages: 156,
    total_duration_seconds: 11800,
    has_ebook: true,
    has_audiobook: true,
    is_featured: false,
    is_trending: true,
    average_rating: 4.7,
    review_count: 740,
    chapter_count: 10,
  },
];

function getReelHook(book: BookSummary, index: number): ReelQuote {
  const hooks = [
    'Chapter Highlight • Listen While Scrolling',
    'Trending 999K Book Reel • Story Clip',
    'Immersive Audiobook Preview • Studio Mix',
    'Top Reader Pick • Instant Offline Sync',
  ];
  return {
    hook: hooks[index % hooks.length],
    excerpt:
      book.description ||
      `Dive into ${book.title} by ${book.author}. Tap Listen for full Dolby-style narration or Save Offline.`,
  };
}

function formatDuration(sec: number): string {
  const hrs = Math.floor(sec / 3600);
  const mins = Math.max(1, Math.floor((sec % 3600) / 60));
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

interface ReelCardProps {
  book: BookSummary;
  index: number;
  height: number;
  isActive: boolean;
  apiBase: string;
  isLiked: boolean;
  isOffline: boolean;
  downloadProgress?: number;
  isDownloading: boolean;
  isThisPlaying: boolean;
  onToggleLike: () => void;
  onDownload: () => void;
  onPreviewAudio: () => void;
  onOpenPlayer: () => void;
  onOpenReader: () => void;
  onOpenDetail: () => void;
}

function ReelCard({
  book,
  index,
  height,
  isActive,
  apiBase,
  isLiked,
  isOffline,
  downloadProgress,
  isDownloading,
  isThisPlaying,
  onToggleLike,
  onDownload,
  onPreviewAudio,
  onOpenPlayer,
  onOpenReader,
  onOpenDetail,
}: ReelCardProps) {
  const insets = useSafeAreaInsets();
  const [gradStart, gradEnd] = GENRE_GRADIENTS[index % GENRE_GRADIENTS.length];
  const quote = useMemo(() => getReelHook(book, index), [book, index]);

  // Ken Burns slow cinema motion for active reel
  const coverScale = useSharedValue(1);
  const coverFloat = useSharedValue(0);

  useEffect(() => {
    if (isActive) {
      coverScale.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 4800, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.98, { duration: 4800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
      coverFloat.value = withRepeat(
        withSequence(
          withTiming(-10, { duration: 3200, easing: Easing.inOut(Easing.ease) }),
          withTiming(6, { duration: 3200, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      cancelAnimation(coverScale);
      cancelAnimation(coverFloat);
      coverScale.value = withTiming(1, { duration: 250 });
      coverFloat.value = withTiming(0, { duration: 250 });
    }
    return () => {
      cancelAnimation(coverScale);
      cancelAnimation(coverFloat);
    };
  }, [coverFloat, coverScale, isActive]);

  const motionStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: coverFloat.value }, { scale: coverScale.value }],
  }));

  return (
    <View style={[styles.reelSlide, { height }]}>
      {/* Animated multi-stop SVG video-like background */}
      <Svg pointerEvents="none" style={StyleSheet.absoluteFill} viewBox="0 0 400 800" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`reelGrad_${index}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={gradStart} />
            <Stop offset="55%" stopColor={AURA_THEME.purpleDark} />
            <Stop offset="100%" stopColor={gradEnd} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="800" fill={`url(#reelGrad_${index})`} />
        <Path
          d="M-40,180 C60,90 150,200 260,110 C340,45 410,95 440,60 L440,360 C340,310 250,410 140,330 C40,260 -10,330 -40,310 Z"
          fill="rgba(255,255,255,0.06)"
        />
        <Path
          d="M-40,560 C60,480 180,570 280,490 C360,425 410,480 440,450 L440,820 L-40,820 Z"
          fill="rgba(16, 10, 44, 0.34)"
        />
      </Svg>

      {/* Top Reel Header Overlay */}
      <View style={[styles.topOverlay, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <View style={styles.reelBadge}>
          <View style={[styles.liveDot, isThisPlaying && styles.liveDotActive]} />
          <Text style={styles.reelBadgeText}>BOOK REELS • {book.category_name.toUpperCase()}</Text>
        </View>
        <Pressable onPress={() => router.push('/identify')} style={styles.topIconBtn}>
          <Ionicons name="mic-outline" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Center Animated Cover & Cinema Quote Card */}
      <View style={styles.centerStage}>
        <Animated.View style={[styles.coverStageWrap, motionStyle]}>
          <Pressable onPress={onPreviewAudio} style={styles.coverRingOuter}>
            <CoverArt
              url={book.cover_url}
              apiBase={apiBase}
              title={book.title}
              width={196}
              height={196}
              variant="circle"
              ringColor={isThisPlaying ? AURA_THEME.lime : 'rgba(255,255,255,0.65)'}
              accentColor={book.category_color || AURA_THEME.purpleMid}
            />
            <View style={[styles.centerPlayBadge, isThisPlaying && styles.centerPlayBadgeActive]}>
              <Ionicons
                name={isThisPlaying ? 'pause' : 'play'}
                size={22}
                color={isThisPlaying ? AURA_THEME.purpleDark : '#FFFFFF'}
              />
            </View>
          </Pressable>
        </Animated.View>

        <View style={styles.waveCluster}>
          <AudioWaveBars
            active={isActive && (isThisPlaying || true)}
            bars={11}
            color={isThisPlaying ? AURA_THEME.lime : 'rgba(255,255,255,0.75)'}
            maxHeight={30}
          />
          <Text style={styles.previewLabel}>
            {isThisPlaying ? 'PLAYING AUDIO STORY PREVIEW' : 'TAP COVER TO PREVIEW AUDIO'}
          </Text>
        </View>

        <Animated.View entering={FadeInUp.duration(350)} style={styles.excerptCard}>
          <Text style={styles.excerptHook}>{quote.hook}</Text>
          <Text numberOfLines={3} style={styles.excerptBody}>
            &ldquo;{quote.excerpt}&rdquo;
          </Text>
          <View style={styles.tickerBox}>
            <ScrollingTickerText
              active={isActive}
              text={`${book.title} — ${book.author} • Narrated by ${book.narrator} • ★ ${book.average_rating.toFixed(1)}`}
              color={AURA_THEME.lime}
            />
          </View>
        </Animated.View>
      </View>

      {/* Bottom Book Info + Right Action Rail */}
      <View style={styles.bottomZone}>
        <View style={styles.bottomInfo}>
          <Pressable onPress={onOpenDetail}>
            <Text numberOfLines={2} style={styles.bookTitle}>
              {book.title}
            </Text>
          </Pressable>
          <Text numberOfLines={1} style={styles.bookAuthor}>
            {book.author} • {book.narrator}
          </Text>
          <View style={styles.metaPills}>
            <View style={styles.metaChip}>
              <Ionicons name="star" size={12} color={AURA_THEME.lime} />
              <Text style={styles.metaChipText}>{book.average_rating.toFixed(1)}</Text>
            </View>
            <View style={styles.metaChip}>
              <Ionicons name="time-outline" size={12} color="#FFFFFF" />
              <Text style={styles.metaChipText}>{formatDuration(book.total_duration_seconds)}</Text>
            </View>
            <View style={styles.metaChip}>
              <Ionicons name="layers-outline" size={12} color="#FFFFFF" />
              <Text style={styles.metaChipText}>{book.chapter_count} ch</Text>
            </View>
          </View>

          <View style={styles.ctaRow}>
            <Pressable onPress={onOpenPlayer} style={styles.listenBtn}>
              <Ionicons name="headset" size={16} color={AURA_THEME.purpleDark} />
              <Text style={styles.listenBtnText}>Listen Full</Text>
            </Pressable>
            <Pressable onPress={onOpenReader} style={styles.readBtn}>
              <Ionicons name="book-outline" size={16} color="#FFFFFF" />
              <Text style={styles.readBtnText}>Read Book</Text>
            </Pressable>
          </View>
        </View>

        {/* TikTok / Reels Style Vertical Action Rail */}
        <View style={styles.actionRail}>
          <Pressable onPress={onToggleLike} style={styles.railBtn}>
            <View style={[styles.railCircle, isLiked && styles.railCircleLiked]}>
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={23}
                color={isLiked ? '#FF5E7E' : '#FFFFFF'}
              />
            </View>
            <Text style={styles.railText}>{isLiked ? 'Liked' : 'Like'}</Text>
          </Pressable>

          <Pressable onPress={onDownload} style={styles.railBtn}>
            <View style={styles.railCircle}>
              {isDownloading ? (
                <View style={styles.ringCenter}>
                  <AnimatedProgressRing progress={downloadProgress ?? 12} size={42} strokeWidth={3.5} />
                  <Text style={styles.ringPct}>{downloadProgress ?? 0}%</Text>
                </View>
              ) : (
                <Ionicons
                  name={isOffline ? 'checkmark-done-circle' : 'cloud-download-outline'}
                  size={23}
                  color={isOffline ? AURA_THEME.lime : '#FFFFFF'}
                />
              )}
            </View>
            <Text style={styles.railText}>{isOffline ? 'Saved' : 'Save'}</Text>
          </Pressable>

          <Pressable onPress={() => router.push('/equalizer')} style={styles.railBtn}>
            <View style={styles.railCircle}>
              <Ionicons name="options-outline" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.railText}>Audio FX</Text>
          </Pressable>

          <Pressable onPress={onOpenDetail} style={styles.railBtn}>
            <View style={styles.railCircle}>
              <Ionicons name="information-circle-outline" size={23} color="#FFFFFF" />
            </View>
            <Text style={styles.railText}>Details</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function BookReelsScreen() {
  const {
    apiBase,
    apiFetch,
    offlineBooks,
    downloadTasks,
    downloadBookOffline,
    likedBookIds,
    toggleLikeBook,
    audioBook,
    isPlaying,
    togglePlayPause,
    startAudioBook,
  } = useAura();

  const [books, setBooks] = useState<BookSummary[]>(FALLBACK_REELS);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [feedHeight, setFeedHeight] = useState(640);

  const loadReels = useCallback(async () => {
    try {
      const apiBooks = await apiFetch<BookSummary[]>('/api/v1/books');
      const offlineOnly = Object.values(offlineBooks)
        .map((p) => p.book)
        .filter((ob) => !apiBooks.some((ab) => ab.id === ob.id));
      const merged = [...apiBooks, ...offlineOnly];
      if (merged.length > 0) {
        setBooks(merged);
      }
    } catch {
      const offlineOnly = Object.values(offlineBooks).map((p) => p.book);
      setBooks(offlineOnly.length > 0 ? [...offlineOnly, ...FALLBACK_REELS] : FALLBACK_REELS);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, offlineBooks]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadReels();
    });
    return () => {
      active = false;
    };
  }, [loadReels]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
      const idx = viewableItems[0]?.index;
      if (typeof idx === 'number') {
        setActiveIndex(idx);
      }
    },
    []
  );

  const resolveDetail = async (book: BookSummary): Promise<BookDetail> => {
    if (offlineBooks[book.id]?.book) return offlineBooks[book.id].book;
    try {
      return await apiFetch<BookDetail>(`/api/v1/books/${book.id}`);
    } catch {
      return {
        ...book,
        chapters: [
          {
            id: book.id * 100 + 1,
            chapter_number: 1,
            title: `${book.title} — Chapter 1`,
            content_text: book.description,
            audio_url: null,
            duration_seconds: 180,
          },
        ],
        reviews: [],
        progress: null,
        library: null,
      };
    }
  };

  const handlePreviewAudio = async (book: BookSummary) => {
    if (audioBook?.id === book.id) {
      togglePlayPause();
      return;
    }
    const detail = await resolveDetail(book);
    const firstAudioIdx = detail.chapters.findIndex((c) => Boolean(c.audio_url));
    if (firstAudioIdx >= 0) {
      await startAudioBook(detail, firstAudioIdx, detail.progress?.audio_position_seconds || 0);
    } else {
      router.push({ pathname: '/book/[id]', params: { id: String(book.id) } });
    }
  };

  const handleDownload = async (book: BookSummary) => {
    try {
      const detail = await resolveDetail(book);
      await downloadBookOffline(detail, detail.has_audiobook ? 'both' : 'ebook');
    } catch {
      // Handled by downloadTasks error state
    }
  };

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const h = Math.round(e.nativeEvent.layout.height);
        if (h > 200 && h !== feedHeight) setFeedHeight(h);
      }}>
      {loading && books.length === 0 ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={AURA_THEME.lime} />
        </View>
      ) : (
        <FlatList
          data={books}
          keyExtractor={(item, idx) => `${item.id}_${idx}`}
          pagingEnabled
          snapToInterval={feedHeight}
          snapToAlignment="start"
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={{ itemVisiblePercentThreshold: 65 }}
          getItemLayout={(_, idx) => ({
            length: feedHeight,
            offset: feedHeight * idx,
            index: idx,
          })}
          renderItem={({ item, index }) => {
            const task = downloadTasks[item.id];
            const isDownloading = task?.status === 'downloading';
            const isOffline = Boolean(offlineBooks[item.id]);
            const isLiked = likedBookIds.includes(item.id);
            const isThisPlaying = audioBook?.id === item.id && isPlaying;

            return (
              <ReelCard
                book={item}
                index={index}
                height={feedHeight}
                isActive={index === activeIndex}
                apiBase={apiBase}
                isLiked={isLiked}
                isOffline={isOffline}
                downloadProgress={task?.progress}
                isDownloading={isDownloading}
                isThisPlaying={isThisPlaying}
                onToggleLike={() => toggleLikeBook(item.id)}
                onDownload={() => handleDownload(item)}
                onPreviewAudio={() => handlePreviewAudio(item)}
                onOpenPlayer={() =>
                  router.push({ pathname: '/player/[id]', params: { id: String(item.id) } })
                }
                onOpenReader={() =>
                  router.push({ pathname: '/reader/[id]', params: { id: String(item.id) } })
                }
                onOpenDetail={() =>
                  router.push({ pathname: '/book/[id]', params: { id: String(item.id) } })
                }
              />
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AURA_THEME.purpleDark,
  },
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reelSlide: {
    width: '100%',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 18,
    overflow: 'hidden',
  },
  topOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(20, 10, 56, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: AURA_THEME.coral,
  },
  liveDotActive: {
    backgroundColor: AURA_THEME.lime,
  },
  reelBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  topIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  coverStageWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverRingOuter: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 10,
  },
  centerPlayBadge: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(42, 27, 102, 0.78)',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPlayBadgeActive: {
    backgroundColor: AURA_THEME.lime,
    borderColor: '#FFFFFF',
  },
  waveCluster: {
    alignItems: 'center',
    gap: 5,
  },
  previewLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  excerptCard: {
    width: '100%',
    backgroundColor: 'rgba(20, 12, 54, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    borderRadius: 18,
    padding: 14,
    gap: 6,
  },
  excerptHook: {
    color: AURA_THEME.lime,
    fontSize: 10.5,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  excerptBody: {
    color: '#FFFFFF',
    fontSize: 13.5,
    lineHeight: 19,
    fontWeight: '600',
  },
  tickerBox: {
    marginTop: 2,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    paddingTop: 6,
  },
  bottomZone: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  bottomInfo: {
    flex: 1,
    gap: 6,
  },
  bookTitle: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '900',
    lineHeight: 25,
  },
  bookAuthor: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    fontWeight: '700',
  },
  metaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metaChipText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: AURA_THEME.lime,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  listenBtnText: {
    color: AURA_THEME.purpleDark,
    fontSize: 12.5,
    fontWeight: '900',
  },
  readBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  readBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  actionRail: {
    alignItems: 'center',
    gap: 12,
  },
  railBtn: {
    alignItems: 'center',
    gap: 3,
  },
  railCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(20, 12, 54, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  railCircleLiked: {
    borderColor: '#FF5E7E',
    backgroundColor: 'rgba(255, 94, 126, 0.22)',
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPct: {
    position: 'absolute',
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  railText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
});
