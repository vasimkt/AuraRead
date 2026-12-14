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
import { BookmarkNoteItem, LibraryEntry } from '@/constants/api';
import { useAura } from '@/context/AuraContext';

type ShelfTab = 'all' | 'reading' | 'completed' | 'bookmarks' | 'offline';

export default function LibraryScreen() {
  const { accessToken, apiBase, apiFetch, offlineBooks } = useAura();
  const [tab, setTab] = useState<ShelfTab>('all');
  const [items, setItems] = useState<LibraryEntry[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkNoteItem[]>([]);

  const loadLibrary = useCallback(async () => {
    if (!accessToken) {
      // Even signed out, allow offline downloaded shelf
      const offEntries: LibraryEntry[] = Object.values(offlineBooks).map((pkg) => ({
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
      setItems(offEntries);
      return;
    }

    if (tab === 'bookmarks') {
      const bms = await apiFetch<BookmarkNoteItem[]>('/api/v1/bookmarks/0').catch(() => []);
      setBookmarks(bms);
      return;
    }

    const shelfParam = tab === 'all' ? 'all' : tab;
    const rows = await apiFetch<LibraryEntry[]>(`/api/v1/library?shelf=${shelfParam}`).catch(() => []);
    setItems(rows);
  }, [accessToken, apiFetch, offlineBooks, tab]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const tabs: Array<{ key: ShelfTab; label: string }> = [
    { key: 'all', label: 'All Books' },
    { key: 'reading', label: 'Reading' },
    { key: 'completed', label: 'Completed' },
    { key: 'bookmarks', label: 'Bookmarks' },
    { key: 'offline', label: 'Offline' },
  ];

  return (
    <View style={styles.screen}>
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
          <Ionicons name="library-outline" size={38} color="#34d399" />
          <Text style={styles.gateTitle}>Sign in to sync your Library &amp; Whispersync</Text>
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
                <Text style={[styles.bmKind, { color: item.color_hex }]}>{item.kind.toUpperCase()}</Text>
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
                <CoverArt url={item.cover_url} apiBase={apiBase} title={item.title} width={66} height={92} />
                <View style={styles.meta}>
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.author}>{item.author}</Text>
                  <View style={styles.badgeRow}>
                    <Text style={styles.shelfBadge}>{item.shelf_status.toUpperCase()}</Text>
                    {(item.is_offline || isSavedLocally) ? (
                      <Text style={styles.offlineBadge}>Offline Ready</Text>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050d0a' },
  tabRow: { paddingHorizontal: 14, paddingVertical: 12, gap: 8, maxHeight: 62 },
  tabPill: {
    backgroundColor: '#0c1d17',
    borderWidth: 1,
    borderColor: '#1a4134',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    height: 35,
  },
  tabPillActive: { backgroundColor: '#10b981', borderColor: '#10b981' },
  tabText: { color: '#9ca3af', fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: '#032016' },

  authGate: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  gateTitle: { color: '#ecfdf5', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  signInBtn: { backgroundColor: '#10b981', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  signInText: { color: '#032016', fontWeight: '800', fontSize: 14 },

  listContent: { padding: 14, gap: 10 },
  empty: { color: '#9ca3af', textAlign: 'center', marginTop: 40 },
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: '#0b1c16',
    borderWidth: 1,
    borderColor: '#193f31',
    borderRadius: 14,
    padding: 11,
    alignItems: 'center',
  },
  meta: { flex: 1, gap: 4 },
  title: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  author: { color: '#9ca3af', fontSize: 12 },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  shelfBadge: {
    color: '#6ee7b7',
    backgroundColor: '#064e3b',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  offlineBadge: {
    color: '#fde68a',
    backgroundColor: '#78350f',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  bmCard: {
    backgroundColor: '#0b1c16',
    borderWidth: 1,
    borderColor: '#1c4435',
    borderRadius: 14,
    padding: 13,
    gap: 5,
  },
  bmHdr: { flexDirection: 'row', justifyContent: 'space-between' },
  bmKind: { fontSize: 10, fontWeight: '800' },
  bmPage: { color: '#9ca3af', fontSize: 11 },
  bmQuote: { color: '#ecfdf5', fontSize: 13, fontStyle: 'italic' },
  bmNote: { color: '#a7f3d0', fontSize: 12 },
});
