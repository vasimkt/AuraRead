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
import { AURA_THEME } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

const THEME_PALETTES: Record<ReaderTheme, { bg: string; fg: string; muted: string; surface: string; border: string }> = {
  light: { bg: '#FFFFFF', fg: '#1E1845', muted: '#6D6794', surface: '#F6F5FF', border: '#E5E0FA' },
  sepia: { bg: '#F4ECD8', fg: '#3B2F1E', muted: '#786246', surface: '#EBE0C4', border: '#D4C39E' },
  dark: { bg: '#130D2B', fg: '#F3F1FF', muted: '#A19BC4', surface: '#1E1642', border: '#33276B' },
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
  const [theme, setTheme] = useState<ReaderTheme>(user?.theme_pref || 'light');
  const [fontSize, setFontSize] = useState<number>(user?.reader_font_size || 18);
  const [fontFamily, setFontFamily] = useState<FontFamilyKey>(user?.reader_font_family || 'serif');
  const [lineSpacing, setLineSpacing] = useState<number>(user?.reader_line_spacing || 1.65);
  const [brightness, setBrightness] = useState<number>(1.0);
  const [controlsOpen, setControlsOpen] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<BookmarkNoteItem[]>([]);
  const [noteModalPara, setNoteModalPara] = useState<string | null>(null);
  const [noteText, setNoteText] = useState<string>('');

  const loadBookAndBookmarks = useCallback(async () => {
    if (bookId < 0 && offlineBooks[bookId]) {
      setBook(offlineBooks[bookId].book);
      return;
    }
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
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadBookAndBookmarks();
    });
    return () => {
      active = false;
    };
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
    if (!accessToken || !book || !currentChapter || book.id < 0) return;
    await apiFetch(`/api/v1/bookmarks/${book.id}`, {
      method: 'POST',
      body: JSON.stringify({
        chapter_id: currentChapter.id,
        kind: 'bookmark',
        page_number: chapterIdx + 1,
        note_text: `Bookmarked ${currentChapter.title}`,
        color_hex: AURA_THEME.purpleMid,
      }),
    });
    loadBookAndBookmarks();
  };

  const saveHighlight = async () => {
    if (!accessToken || !book || !currentChapter || !noteModalPara || book.id < 0) {
      setNoteModalPara(null);
      return;
    }
    await apiFetch(`/api/v1/bookmarks/${book.id}`, {
      method: 'POST',
      body: JSON.stringify({
        chapter_id: currentChapter.id,
        kind: noteText.trim() ? 'note' : 'highlight',
        page_number: chapterIdx + 1,
        highlighted_text: noteModalPara,
        note_text: noteText.trim() || null,
        color_hex: AURA_THEME.amber,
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
        {book?.has_audiobook || currentChapter?.audio_url ? (
          <Pressable onPress={switchToAudio} style={styles.iconBtn}>
            <Ionicons name="headset" size={20} color={AURA_THEME.purpleMid} />
          </Pressable>
        ) : null}
        <Pressable onPress={handleBookmarkCurrent} style={styles.iconBtn}>
          <Ionicons name="bookmark-outline" size={20} color={palette.fg} />
        </Pressable>
        <Pressable onPress={() => setControlsOpen((v) => !v)} style={styles.iconBtn}>
          <Ionicons name="text" size={20} color={palette.fg} />
        </Pressable>
      </View>

      {controlsOpen ? (
        <View style={[styles.controlsSheet, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
          <View style={styles.ctrlRow}>
            {(['light', 'sepia', 'dark'] as ReaderTheme[]).map((t) => (
              <Pressable
                key={t}
                onPress={() => setTheme(t)}
                style={[styles.ctrlChip, theme === t && styles.ctrlChipActive]}>
                <Text style={[styles.ctrlText, { color: theme === t ? AURA_THEME.white : palette.fg }]}>
                  {t === 'dark' ? 'Night Purple' : t.toUpperCase()}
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
                <Text style={[styles.ctrlText, { color: fontFamily === f ? AURA_THEME.white : palette.fg }]}>
                  {f}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.ctrlRow}>
            <Text style={{ color: palette.muted, fontSize: 12 }}>Spacing {lineSpacing.toFixed(1)}</Text>
            {[1.35, 1.65, 2.0].map((ls) => (
              <Pressable
                key={ls}
                onPress={() => setLineSpacing(ls)}
                style={[styles.ctrlChip, Math.abs(lineSpacing - ls) < 0.1 && styles.ctrlChipActive]}>
                <Text
                  style={[
                    styles.ctrlText,
                    { color: Math.abs(lineSpacing - ls) < 0.1 ? AURA_THEME.white : palette.fg },
                  ]}>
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
                <Text style={[styles.ctrlText, { color: brightness === br ? AURA_THEME.white : palette.fg }]}>
                  {Math.round(br * 100)}%
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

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

      <View style={[styles.bottomBar, { backgroundColor: palette.surface, borderTopColor: palette.border }]}>
        <Pressable disabled={chapterIdx <= 0} onPress={() => changeChapter(chapterIdx - 1)}>
          <Text style={{ color: chapterIdx <= 0 ? palette.muted : AURA_THEME.purpleMid, fontWeight: '900' }}>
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
              color: !book || chapterIdx >= book.chapters.length - 1 ? palette.muted : AURA_THEME.purpleMid,
              fontWeight: '900',
            }}>
            Next Chapter →
          </Text>
        </Pressable>
      </View>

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
              placeholderTextColor={AURA_THEME.inkFaint}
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
  headerTitle: { fontSize: 15, fontWeight: '900' },

  controlsSheet: { padding: 12, gap: 10, borderBottomWidth: 1 },
  ctrlRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  ctrlChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(106, 86, 232, 0.3)',
  },
  ctrlChipActive: { backgroundColor: AURA_THEME.purpleMid, borderColor: AURA_THEME.purpleMid },
  ctrlText: { fontSize: 11, fontWeight: '800' },
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(106, 86, 232, 0.3)',
  },

  readerBody: { paddingHorizontal: 22, paddingVertical: 20 },
  chapterHeading: { fontSize: 23, fontWeight: '900', marginBottom: 6 },
  highlightedPara: {
    backgroundColor: 'rgba(245, 158, 11, 0.18)',
    borderLeftWidth: 3,
    borderLeftColor: AURA_THEME.amber,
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

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(26, 17, 68, 0.72)', justifyContent: 'center', padding: 20 },
  modalBox: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 20,
    padding: 18,
    gap: 12,
    borderWidth: 1,
    borderColor: AURA_THEME.purpleLight,
  },
  modalTitle: { color: AURA_THEME.ink, fontSize: 16, fontWeight: '900' },
  modalQuote: { color: AURA_THEME.purpleMid, fontSize: 12, fontStyle: 'italic' },
  modalInput: {
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: AURA_THEME.ink,
  },
  saveNoteBtn: { flex: 1, backgroundColor: AURA_THEME.purpleMid, borderRadius: 999, paddingVertical: 11, alignItems: 'center' },
  saveNoteText: { color: AURA_THEME.white, fontWeight: '900' },
  cancelNoteBtn: { backgroundColor: AURA_THEME.lavenderBg, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 },
  cancelNoteText: { color: AURA_THEME.inkMuted, fontWeight: '800' },
});
