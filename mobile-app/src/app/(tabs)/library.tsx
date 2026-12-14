import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { CoverArt } from '@/components/CoverArt';
import { PurpleWaveHeader } from '@/components/PurpleWaveHeader';
import { BookmarkNoteItem, LibraryEntry } from '@/constants/api';
import { AURA_THEME } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

type ShelfTab = 'all' | 'reading' | 'completed' | 'bookmarks' | 'offline';

export default function LibraryScreen() {
  const { accessToken, apiBase, apiFetch, offlineBooks, likedBookIds } = useAura();
  const [tab, setTab] = useState<ShelfTab>('all');
  const [items, setItems] = useState<LibraryEntry[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkNoteItem[]>([]);

  const loadLibrary = useCallback(async () => {
    const offlineEntries: LibraryEntry[] = Object.values(offlineBooks).map((pkg) => ({
      book_id: pkg.book.id,
      title: pkg.book.title,
      author: pkg.book.author,
      narrator: pkg.book.narrator,
      cover_url: pkg.book.cover_url,
      category_name: pkg.book.category_name,
      total_duration_seconds: pkg.book.total_duration_seconds,
      has_ebook: pkg.book.has_ebook,
      has_audiobook: pkg.book.has_audiobook,
      shelf_status: 'reading',
      is_offline: true,
      progress: pkg.book.progress || {
        chapter_id: pkg.book.chapters[0]?.id ?? null,
        page_number: 1,
        scroll_percentage: 0,
        audio_position_seconds: 0,
        last_mode: 'read',
      },
    }));

    if (!accessToken || tab === 'offline') {
      setItems(offlineEntries);
      return;
    }

    if (tab === 'bookmarks') {
      const bms = await apiFetch<BookmarkNoteItem[]>('/api/v1/bookmarks/0').catch(() => []);
      setBookmarks(bms);
      return;
    }

    const shelfParam = tab === 'all' ? 'all' : tab;
    const rows = await apiFetch<LibraryEntry[]>(`/api/v1/library?shelf=${shelfParam}`).catch(() => offlineEntries);
    setItems(rows);
  }, [accessToken, apiFetch, offlineBooks, tab]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadLibrary();
    });
    return () => {
      active = false;
    };
  }, [loadLibrary]);

  const tabs: { key: ShelfTab; label: string }[] = [
    { key: 'all', label: 'All Books' },
    { key: 'reading', label: 'Reading' },
    { key: 'completed', label: 'Completed' },
    { key: 'bookmarks', label: 'Bookmarks' },
    { key: 'offline', label: `Offline (${Object.keys(offlineBooks).length})` },
  ];

  return (
    <View style={styles.screen}>
      <PurpleWaveHeader
        title="My Collection"
        subtitle={`${Object.keys(offlineBooks).length} offline • ${likedBookIds.length} liked`}
        rightIcon="cloud-download"
        onRightPress={() => router.push('/(tabs)/downloads')}
        compact
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabRow}>
        {tabs.map((t) => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            style={[styles.tabPill, tab === t.key && styles.tabPillActive]}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {!accessToken && tab !== 'offline' ? (
        <View style={styles.authGate}>
          <View style={styles.gateIcon}>
            <Ionicons name="library" size={38} color={AURA_THEME.purpleMid} />
          </View>
          <Text style={styles.gateTitle}>Sign in to sync your Library &amp; Whispersync</Text>
          <Text style={styles.gateSub}>
            Your offline downloads are always available under the Offline tab even without signing in.
          </Text>
          <Pressable style={styles.signInBtn} onPress={() => router.push('/auth')}>
            <Text style={styles.signInText}>Sign In / Create Account</Text>
          </Pressable>
        </View>
      ) : tab === 'bookmarks' ? (
        <FlatList
          data={bookmarks}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={styles.empty}>No bookmarks or highlights yet.</Text>}
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push({ pathname: '/reader/[id]', params: { id: String(item.book_id) } })}
              style={styles.bmCard}>
              <View style={styles.bmHdr}>
                <Text style={[styles.bmKind, { color: AURA_THEME.purpleMid }]}>{item.kind.toUpperCase()}</Text>
                <Text style={styles.bmPage}>Page {item.page_number}</Text>
              </View>
              {item.highlighted_text ? <Text style={styles.bmQuote}>&ldquo;{item.highlighted_text}&rdquo;</Text> : null}
              {item.note_text ? <Text style={styles.bmNote}>{item.note_text}</Text> : null}
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.book_id)}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={<Text style={styles.empty}>No titles in this shelf yet.</Text>}
          renderItem={({ item }) => {
            const isSavedLocally = Boolean(offlineBooks[item.book_id]);
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/book/[id]', params: { id: String(item.book_id) } })}
                style={styles.card}>
                <CoverArt
                  url={item.cover_url}
                  apiBase={apiBase}
                  title={item.title}
                  width={58}
                  height={58}
                  variant="circle"
                  ringColor={isSavedLocally ? AURA_THEME.lime : AURA_THEME.purpleTint}
                />
                <View style={styles.meta}>
                  <Text numberOfLines={1} style={styles.title}>{item.title}</Text>
                  <Text numberOfLines={1} style={styles.author}>{item.author}</Text>
                  <View style={styles.badgeRow}>
                    <Text style={styles.shelfBadge}>{item.shelf_status.toUpperCase()}</Text>
                    {(item.is_offline || isSavedLocally) ? (
                      <Text style={styles.offlineBadge}>OFFLINE READY</Text>
                    ) : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={AURA_THEME.inkFaint} />
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AURA_THEME.lavenderBg },
  tabRow: { paddingHorizontal: 14, paddingVertical: 10, gap: 8, maxHeight: 58 },
  tabPill: {
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    height: 35,
  },
  tabPillActive: { backgroundColor: AURA_THEME.purpleMid, borderColor: AURA_THEME.purpleMid },
  tabText: { color: AURA_THEME.inkMuted, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: AURA_THEME.white },

  authGate: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 },
  gateIcon: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: AURA_THEME.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gateTitle: { color: AURA_THEME.ink, fontSize: 16.5, fontWeight: '800', textAlign: 'center' },
  gateSub: { color: AURA_THEME.inkMuted, fontSize: 12.5, textAlign: 'center', lineHeight: 18 },
  signInBtn: {
    backgroundColor: AURA_THEME.purpleMid,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 999,
    marginTop: 4,
  },
  signInText: { color: AURA_THEME.white, fontWeight: '900', fontSize: 14 },

  listContent: { padding: 14, gap: 10, paddingBottom: 28 },
  empty: { color: AURA_THEME.inkMuted, textAlign: 'center', marginTop: 40, fontWeight: '600' },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
  },
  meta: { flex: 1, gap: 4 },
  title: { color: AURA_THEME.ink, fontSize: 15, fontWeight: '800' },
  author: { color: AURA_THEME.inkMuted, fontSize: 12 },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 3 },
  shelfBadge: {
    color: AURA_THEME.purpleMid,
    backgroundColor: AURA_THEME.purpleTint,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  offlineBadge: {
    color: '#3F6212',
    backgroundColor: '#ECFCCB',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bmCard: {
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 16,
    padding: 14,
    gap: 5,
  },
  bmHdr: { flexDirection: 'row', justifyContent: 'space-between' },
  bmKind: { fontSize: 10, fontWeight: '900' },
  bmPage: { color: AURA_THEME.inkMuted, fontSize: 11 },
  bmQuote: { color: AURA_THEME.ink, fontSize: 13, fontStyle: 'italic' },
  bmNote: { color: AURA_THEME.purpleMid, fontSize: 12, fontWeight: '600' },
});
