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
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AudioWaveBars, PulseHalo } from '@/components/AnimatedVisualizer';
import { CoverArt } from '@/components/CoverArt';
import { PurpleWaveBackdrop } from '@/components/PurpleWaveHeader';
import { BookDetail, BookSummary } from '@/constants/api';
import { AURA_THEME } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

const VOICE_PROMPTS = [
  'Stoic Philosophy',
  'War Strategy',
  'Time Travel',
  'Meditations',
  'Classic Fiction',
];

const LOCAL_DISCOVERY_BOOKS: BookSummary[] = [
  {
    id: 1,
    title: 'Meditations',
    author: 'Marcus Aurelius',
    narrator: 'Aura Studio Voice',
    category_id: 1,
    category_name: 'Philosophy',
    category_color: '#4C36C2',
    language: 'English',
    tags: ['stoic', 'philosophy', 'mindset'],
    description: 'Stoic reflections on inner stillness and discipline.',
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
    tags: ['war', 'strategy', 'leadership'],
    description: 'Timeless strategic wisdom and decisive clarity.',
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
    tags: ['time', 'travel', 'classic', 'fiction'],
    description: 'A visionary voyage into the far future of humanity.',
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

export default function IdentifyScreen() {
  const insets = useSafeAreaInsets();
  const { apiBase, apiFetch, offlineBooks, startAudioBook } = useAura();

  const [listening, setListening] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState<BookSummary[]>([]);
  const [statusLabel, setStatusLabel] = useState('Tap the mic or describe a book, quote, or vibe');

  const runBookMatch = useCallback(
    async (term: string) => {
      const clean = term.trim();
      if (!clean) return;
      setSearching(true);
      setStatusLabel(`Matching "${clean}" across AuraRead...`);
      try {
        const res = await apiFetch<BookSummary[]>(
          `/api/v1/books?q=${encodeURIComponent(clean)}`
        );
        if (res.length > 0) {
          setMatches(res);
          setStatusLabel(`Found ${res.length} matching title${res.length === 1 ? '' : 's'}`);
          setSearching(false);
          return;
        }
      } catch {
        // Fallback to local/offline search
      }

      const lower = clean.toLowerCase();
      const pool = [
        ...Object.values(offlineBooks).map((p) => p.book),
        ...LOCAL_DISCOVERY_BOOKS,
      ];
      const filtered = pool.filter(
        (b) =>
          b.title.toLowerCase().includes(lower) ||
          b.author.toLowerCase().includes(lower) ||
          b.category_name.toLowerCase().includes(lower) ||
          b.description.toLowerCase().includes(lower) ||
          b.tags.some((t) => lower.includes(t.toLowerCase()) || t.toLowerCase().includes(lower))
      );
      const result = filtered.length > 0 ? filtered : pool.slice(0, 2);
      setMatches(result);
      setStatusLabel(`Matched ${result.length} curated audiobook${result.length === 1 ? '' : 's'}`);
      setSearching(false);
    },
    [apiFetch, offlineBooks]
  );

  useEffect(() => {
    if (!listening) return;
    const timer = setTimeout(() => {
      setListening(false);
      const activeTerm = query.trim() || 'Stoic Philosophy';
      setQuery(activeTerm);
      runBookMatch(activeTerm);
    }, 2100);
    return () => clearTimeout(timer);
  }, [listening, query, runBookMatch]);

  const handlePlayMatch = async (book: BookSummary) => {
    try {
      const detail =
        offlineBooks[book.id]?.book || (await apiFetch<BookDetail>(`/api/v1/books/${book.id}`));
      const firstAudio = detail.chapters.findIndex((c) => Boolean(c.audio_url));
      if (firstAudio >= 0) {
        await startAudioBook(detail, firstAudio, 0);
      }
      router.push({ pathname: '/player/[id]', params: { id: String(book.id) } });
    } catch {
      router.push({ pathname: '/book/[id]', params: { id: String(book.id) } });
    }
  };

  return (
    <View style={styles.root}>
      <PurpleWaveBackdrop />

      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: Math.max(insets.top, 14) + 6, paddingBottom: 36 },
        ]}
        showsVerticalScrollIndicator={false}>
        {/* Top Bar */}
        <View style={styles.topRow}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.screenTitle}>IDENTIFY</Text>
          <View style={{ width: 38 }} />
        </View>

        {/* Center Pulsing Mic Orb matching reference screenshot */}
        <View style={styles.orbSection}>
          <View style={styles.orbCenter}>
            <PulseHalo active={listening} size={172} color="rgba(255,255,255,0.22)" />
            <Pressable
              onPress={() => {
                setListening((prev) => {
                  const next = !prev;
                  setStatusLabel(
                    next
                      ? 'Listening for title, quote, or reading mood...'
                      : 'Tap the mic or describe a book, quote, or vibe'
                  );
                  return next;
                });
              }}
              style={[styles.micCircle, listening && styles.micCircleActive]}>
              <Ionicons
                name={listening ? 'radio' : 'mic'}
                size={54}
                color={listening ? AURA_THEME.limeDark : AURA_THEME.purpleDark}
              />
            </Pressable>
          </View>

          <View style={{ marginTop: 18, alignItems: 'center', gap: 8 }}>
            <AudioWaveBars
              active={listening || searching}
              bars={9}
              color={listening ? AURA_THEME.lime : 'rgba(255,255,255,0.65)'}
              maxHeight={26}
            />
            <Text style={styles.statusText}>{statusLabel}</Text>
          </View>
        </View>

        {/* Search Input + Quick Mood Prompts */}
        <View style={styles.searchCard}>
          <View style={styles.inputRow}>
            <Ionicons name="search" size={18} color={AURA_THEME.purpleMid} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => runBookMatch(query)}
              placeholder="Type a quote, book title, or vibe..."
              placeholderTextColor={AURA_THEME.inkFaint}
              style={styles.input}
              returnKeyType="search"
            />
            <Pressable
              onPress={() => runBookMatch(query || 'Meditations')}
              style={styles.goBtn}>
              <Text style={styles.goBtnText}>Find</Text>
            </Pressable>
          </View>

          <View style={styles.promptWrap}>
            {VOICE_PROMPTS.map((p) => (
              <Pressable
                key={p}
                onPress={() => {
                  setQuery(p);
                  runBookMatch(p);
                }}
                style={styles.promptChip}>
                <Text style={styles.promptText}>{p}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Results */}
        {searching ? (
          <ActivityIndicator size="large" color={AURA_THEME.lime} style={{ marginTop: 16 }} />
        ) : matches.length > 0 ? (
          <Animated.View entering={FadeInUp.duration(300)} style={styles.resultsBox}>
            <Text style={styles.resultsTitle}>Best Matches</Text>
            {matches.map((book) => (
              <View key={book.id} style={styles.matchRow}>
                <CoverArt
                  url={book.cover_url}
                  apiBase={apiBase}
                  title={book.title}
                  width={48}
                  height={48}
                  variant="circle"
                  ringColor={AURA_THEME.lime}
                  accentColor={book.category_color || AURA_THEME.purpleMid}
                />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.matchName}>
                    {book.title}
                  </Text>
                  <Text numberOfLines={1} style={styles.matchAuthor}>
                    {book.author} • {book.category_name}
                  </Text>
                </View>
                <Pressable onPress={() => handlePlayMatch(book)} style={styles.playMatchBtn}>
                  <Ionicons name="play" size={16} color={AURA_THEME.purpleDark} />
                </Pressable>
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/book/[id]', params: { id: String(book.id) } })
                  }
                  style={styles.openMatchBtn}>
                  <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </Animated.View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AURA_THEME.purpleDark,
  },
  container: {
    paddingHorizontal: 18,
    gap: 18,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  orbSection: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  orbCenter: {
    width: 190,
    height: 190,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micCircle: {
    width: 122,
    height: 122,
    borderRadius: 61,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 10,
  },
  micCircleActive: {
    borderWidth: 4,
    borderColor: AURA_THEME.lime,
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 14,
  },
  searchCard: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 22,
    padding: 14,
    gap: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: AURA_THEME.lavenderBg,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  input: {
    flex: 1,
    color: AURA_THEME.ink,
    fontSize: 13.5,
    fontWeight: '600',
    paddingVertical: 6,
  },
  goBtn: {
    backgroundColor: AURA_THEME.purpleMid,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  goBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
  },
  promptWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  promptChip: {
    backgroundColor: AURA_THEME.purpleTint,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  promptText: {
    color: AURA_THEME.purpleMid,
    fontSize: 11.5,
    fontWeight: '800',
  },
  resultsBox: {
    gap: 10,
  },
  resultsTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 18,
    padding: 10,
  },
  matchName: {
    color: AURA_THEME.ink,
    fontSize: 14,
    fontWeight: '900',
  },
  matchAuthor: {
    color: AURA_THEME.inkMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  playMatchBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AURA_THEME.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  openMatchBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: AURA_THEME.purpleMid,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
