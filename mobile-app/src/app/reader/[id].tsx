import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { BookDetail, BookmarkNoteItem, FontFamilyKey, ReaderTheme } from '@/constants/api';
import { useAura } from '@/context/AuraContext';

const THEME_PALETTES: Record<ReaderTheme, { bg: string; fg: string; muted: string; surface: string; border: string }> = {
  light: { bg: '#faf9f6', fg: '#1c1917', muted: '#57534e', surface: '#f0eee9', border: '#d6d3cd' },
  sepia: { bg: '#f4ecd8', fg: '#3b2f1e', muted: '#786246', surface: '#ebe0c4', border: '#d4c39e' },
  dark: { bg: '#000000', fg: '#e5e7eb', muted: '#9ca3af', surface: '#0f1412', border: '#1f2925' },
};

export default function EbookReaderScreen() {
  const { id, chapterIdx: initialChParam } = useLocalSearchParams<{ id: string; chapterIdx?: string }>();
  const bookId = Number(id);
  const {
    apiFetch,
    accessToken,
    user,
    offlineBooks,
    syncProgressToServer,
    startAudioBook,
  } = useAura();

  const [book, setBook] = useState<BookDetail | null>(() => offlineBooks[bookId]?.book || null);
  const [chapterIdx, setChapterIdx] = useState<number>(initialChParam ? Number(initialChParam) : 0);
  const [theme, setTheme] = useState<ReaderTheme>(user?.theme_pref || 'dark');
  const [fontSize, setFontSize] = useState<number>(user?.reader_font_size || 18);
  const [fontFamily, setFontFamily] = useState<FontFamilyKey>(user?.reader_font_family || 'serif');
  const [lineSpacing, setLineSpacing] = useState<number>(user?.reader_line_spacing || 1.65);
  const [brightness, setBrightness] = useState<number>(1.0);
  const [controlsOpen, setControlsOpen] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<BookmarkNoteItem[]>([]);
  const [noteModalPara, setNoteModalPara] = useState<string | null>(null);
  const [noteText, setNoteText] = useState<string>('');

  const loadBookAndBookmarks = useCallback(async () => {
    try {
      const detail = await apiFetch<BookDetail>(`/api/v1/books/${bookId}`);
      setBook(detail);
      if (!initialChParam && detail.progress?.chapter_id) {
        const idx = detail.chapters.findIndex((c) => c.id === detail.progress?.chapter_id);
        if (idx >= 0) setChapterIdx(idx);
      }
      if (accessToken) {
        const bms = await apiFetch<BookmarkNoteItem[]>(`/api/v1/bookmarks/${bookId}`);
        setBookmarks(bms);
      }
    } catch {
      if (offlineBooks[bookId]) setBook(offlineBooks[bookId].book);
    }
  }, [accessToken, apiFetch, bookId, initialChParam, offlineBooks]);

  useEffect(() => {
    loadBookAndBookmarks();
  }, [loadBookAndBookmarks]);

  const currentChapter = book?.chapters[chapterIdx];
  const palette = THEME_PALETTES[theme];

  const syncNow = useCallback(
    (chIdx: number) => {
      if (!book) return;
      const ch = book.chapters[chIdx];
      const pct = book.chapters.length > 0 ? ((chIdx + 1) / book.chapters.length) * 100 : 0;
      syncProgressToServer(
        book.id,
        ch?.id ?? null,
        chIdx + 1,
        pct,
        book.progress?.audio_position_seconds || 0,
        'read'
      );
    },
    [book, syncProgressToServer]
  );

  const changeChapter = (nextIdx: number) => {
    if (!book || nextIdx < 0 || nextIdx >= book.chapters.length) return;
    setChapterIdx(nextIdx);
    syncNow(nextIdx);
  };

  const handleBookmarkCurrent = async () => {
    if (!accessToken || !book || !currentChapter) return;
    await apiFetch(`/api/v1/bookmarks/${book.id}`, {
      method: 'POST',
      body: JSON.stringify({
        chapter_id: currentChapter.id,
        kind: 'bookmark',
        page_number: chapterIdx + 1,
        note_text: `Bookmarked ${currentChapter.title}`,
        color_hex: '#10b981',
      }),
    });
    loadBookAndBookmarks();
  };

  const saveHighlight = async () => {
    if (!accessToken || !book || !currentChapter || !noteModalPara) return;
    await apiFetch(`/api/v1/bookmarks/${book.id}`, {
      method: 'POST',
      body: JSON.stringify({
        chapter_id: currentChapter.id,
        kind: noteText.trim() ? 'note' : 'highlight',
        page_number: chapterIdx + 1,
        highlighted_text: noteModalPara,
        note_text: noteText.trim() || null,
        color_hex: '#fbbf24',
      }),
    });
    setNoteModalPara(null);
    setNoteText('');
    loadBookAndBookmarks();
  };

  const switchToAudio = async () => {
    if (!book) return;
    syncNow(chapterIdx);
    await startAudioBook(book, chapterIdx, 0);
    router.replace({ pathname: '/player/[id]', params: { id: String(book.id) } });
  };

  const fontCssFamily =
    fontFamily === 'serif'
      ? Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' })
      : fontFamily === 'mono'
        ? Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' })
        : undefined;

  const paragraphs = (currentChapter?.content_text || '').split('\n\n').filter(Boolean);
  const highlightedSet = new Set(bookmarks.map((b) => b.highlighted_text).filter(Boolean));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.bg }]}>
      {/* Reader Header */}
      <View style={[styles.topBar, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
        <Pressable
          onPress={() => {
            syncNow(chapterIdx);
            router.back();
          }}
          style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={21} color={palette.fg} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={[styles.headerTitle, { color: palette.fg }]}>
            {book?.title || 'Reader'}
          </Text>
          <Text numberOfLines={1} style={{ color: palette.muted, fontSize: 11 }}>
            {currentChapter?.title || ''}
          </Text>
        </View>
        <Pressable onPress={switchToAudio} style={styles.iconBtn}>
          <Ionicons name="headset" size={20} color="#10b981" />
        </Pressable>
        <Pressable onPress={handleBookmarkCurrent} style={styles.iconBtn}>
          <Ionicons name="bookmark-outline" size={20} color={palette.fg} />
        </Pressable>
        <Pressable onPress={() => setControlsOpen((v) => !v)} style={styles.iconBtn}>
          <Ionicons name="text" size={20} color={palette.fg} />
        </Pressable>
      </View>

      {/* Customizable Typography & Theme Bar */}
      {controlsOpen ? (
        <View style={[styles.controlsSheet, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
          <View style={styles.ctrlRow}>
            {(['light', 'sepia', 'dark'] as ReaderTheme[]).map((t) => (
              <Pressable
                key={t}
                onPress={() => setTheme(t)}
                style={[styles.ctrlChip, theme === t && styles.ctrlChipActive]}>
                <Text style={[styles.ctrlText, { color: theme === t ? '#032016' : palette.fg }]}>
                  {t === 'dark' ? 'AMOLED Dark' : t.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.ctrlRow}>
            <Text style={{ color: palette.muted, fontSize: 12 }}>Font {fontSize}px</Text>
            <Pressable style={styles.stepBtn} onPress={() => setFontSize((s) => Math.max(13, s - 2))}>
              <Text style={{ color: palette.fg, fontWeight: '800' }}>A-</Text>
            </Pressable>
            <Pressable style={styles.stepBtn} onPress={() => setFontSize((s) => Math.min(28, s + 2))}>
              <Text style={{ color: palette.fg, fontWeight: '800' }}>A+</Text>
            </Pressable>
            {(['serif', 'sans', 'mono'] as FontFamilyKey[]).map((f) => (
              <Pressable
                key={f}
                onPress={() => setFontFamily(f)}
                style={[styles.ctrlChip, fontFamily === f && styles.ctrlChipActive]}>
                <Text style={[styles.ctrlText, { color: fontFamily === f ? '#032016' : palette.fg }]}>{f}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.ctrlRow}>
            <Text style={{ color: palette.muted, fontSize: 12 }}>Line Spacing {lineSpacing.toFixed(1)}</Text>
            {[1.35, 1.65, 2.0].map((ls) => (
              <Pressable
                key={ls}
                onPress={() => setLineSpacing(ls)}
                style={[styles.ctrlChip, Math.abs(lineSpacing - ls) < 0.1 && styles.ctrlChipActive]}>
                <Text style={[styles.ctrlText, { color: Math.abs(lineSpacing - ls) < 0.1 ? '#032016' : palette.fg }]}>
                  {ls}x
                </Text>
              </Pressable>
            ))}
            <Text style={{ color: palette.muted, fontSize: 12 }}>Bright</Text>
            {[0.55, 0.8, 1.0].map((br) => (
              <Pressable
                key={br}
                onPress={() => setBrightness(br)}
                style={[styles.ctrlChip, brightness === br && styles.ctrlChipActive]}>
                <Text style={[styles.ctrlText, { color: brightness === br ? '#032016' : palette.fg }]}>
                  {Math.round(br * 100)}%
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* Chapter Text Body */}
      <ScrollView contentContainerStyle={styles.readerBody} style={{ opacity: brightness }}>
        <Text style={[styles.chapterHeading, { color: palette.fg, fontFamily: fontCssFamily }]}>
          {currentChapter?.title}
        </Text>
        <Text style={{ color: palette.muted, fontSize: 11, marginBottom: 16 }}>
          Tap any paragraph to highlight or add a personal note.
        </Text>

        {paragraphs.map((para, i) => {
          const isHl = highlightedSet.has(para);
          return (
            <Pressable
              key={i}
              onPress={() => {
                setNoteModalPara(para);
                setNoteText('');
              }}
              style={[isHl && styles.highlightedPara]}>
              <Text
                style={{
                  color: palette.fg,
                  fontSize,
                  lineHeight: fontSize * lineSpacing,
                  fontFamily: fontCssFamily,
                  marginBottom: 16,
                }}>
                {para}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Bottom Chapter Pager */}
      <View style={[styles.bottomBar, { backgroundColor: palette.surface, borderTopColor: palette.border }]}>
        <Pressable disabled={chapterIdx <= 0} onPress={() => changeChapter(chapterIdx - 1)}>
          <Text style={{ color: chapterIdx <= 0 ? palette.muted : '#10b981', fontWeight: '800' }}>
            ← Prev Chapter
          </Text>
        </Pressable>
        <Text style={{ color: palette.muted, fontSize: 12, fontWeight: '700' }}>
          Ch {chapterIdx + 1} / {book?.chapters.length || 1}
        </Text>
        <Pressable
          disabled={!book || chapterIdx >= book.chapters.length - 1}
          onPress={() => changeChapter(chapterIdx + 1)}>
          <Text
            style={{
              color: !book || chapterIdx >= book.chapters.length - 1 ? palette.muted : '#10b981',
              fontWeight: '800',
            }}>
            Next Chapter →
          </Text>
        </Pressable>
      </View>

      {/* Highlight & Note Modal */}
      <Modal visible={Boolean(noteModalPara)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Highlight &amp; Personal Note</Text>
            <Text numberOfLines={3} style={styles.modalQuote}>
              &ldquo;{noteModalPara}&rdquo;
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Optional personal note..."
              placeholderTextColor="#6b7280"
              value={noteText}
              onChangeText={setNoteText}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable style={styles.saveNoteBtn} onPress={saveHighlight}>
                <Text style={styles.saveNoteText}>Save Highlight</Text>
              </Pressable>
              <Pressable style={styles.cancelNoteBtn} onPress={() => setNoteModalPara(null)}>
                <Text style={styles.cancelNoteText}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  iconBtn: { padding: 6 },
  headerTitle: { fontSize: 15, fontWeight: '800' },

  controlsSheet: { padding: 12, gap: 10, borderBottomWidth: 1 },
  ctrlRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  ctrlChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.35)',
  },
  ctrlChipActive: { backgroundColor: '#10b981', borderColor: '#10b981' },
  ctrlText: { fontSize: 11, fontWeight: '700' },
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(128,128,128,0.35)',
  },

  readerBody: { paddingHorizontal: 22, paddingVertical: 20 },
  chapterHeading: { fontSize: 23, fontWeight: '900', marginBottom: 6 },
  highlightedPara: {
    backgroundColor: 'rgba(251, 191, 36, 0.22)',
    borderLeftWidth: 3,
    borderLeftColor: '#fbbf24',
    paddingLeft: 10,
    borderRadius: 6,
  },

  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
  },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 20 },
  modalBox: { backgroundColor: '#0b1c16', borderRadius: 18, padding: 18, gap: 12, borderWidth: 1, borderColor: '#10b981' },
  modalTitle: { color: '#ecfdf5', fontSize: 16, fontWeight: '800' },
  modalQuote: { color: '#fde68a', fontSize: 12, fontStyle: 'italic' },
  modalInput: {
    backgroundColor: '#050d0a',
    borderWidth: 1,
    borderColor: '#1e4b3b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#ffffff',
  },
  saveNoteBtn: { flex: 1, backgroundColor: '#10b981', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  saveNoteText: { color: '#032016', fontWeight: '800' },
  cancelNoteBtn: { backgroundColor: '#1f2937', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 11 },
  cancelNoteText: { color: '#d1d5db', fontWeight: '700' },
});
