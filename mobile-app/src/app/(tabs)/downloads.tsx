import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

import { AnimatedProgressRing } from '@/components/AnimatedVisualizer';
import { CoverArt } from '@/components/CoverArt';
import { PurpleWaveHeader } from '@/components/PurpleWaveHeader';
import { BookDetail, BookSummary } from '@/constants/api';
import { AURA_THEME } from '@/constants/theme';
import { DownloadMode, useAura } from '@/context/AuraContext';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DownloadsScreen() {
  const {
    apiBase,
    apiFetch,
    offlineBooks,
    downloadTasks,
    downloadBookOffline,
    importBookFromUrl,
    removeOfflineBook,
    clearAllOfflineBooks,
  } = useAura();

  const [catalogBooks, setCatalogBooks] = useState<BookSummary[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Direct URL Importer form state
  const [importTitle, setImportTitle] = useState('');
  const [importAuthor, setImportAuthor] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [importKind, setImportKind] = useState<'audio' | 'ebook'>('ebook');
  const [importing, setImporting] = useState(false);
  const [importBanner, setImportBanner] = useState<{ ok: boolean; msg: string } | null>(null);

  const loadCatalog = useCallback(async () => {
    try {
      const list = await apiFetch<BookSummary[]>('/api/v1/books');
      setCatalogBooks(list);
    } catch {
      setCatalogBooks([]);
    } finally {
      setLoadingCatalog(false);
      setRefreshing(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadCatalog();
    });
    return () => {
      active = false;
    };
  }, [loadCatalog]);

  const offlineList = useMemo(
    () =>
      Object.values(offlineBooks).sort((a, b) =>
        b.downloadedAt.localeCompare(a.downloadedAt)
      ),
    [offlineBooks]
  );

  const totalStorageBytes = useMemo(
    () => offlineList.reduce((acc, pkg) => acc + (pkg.totalBytes || 0), 0),
    [offlineList]
  );

  const activeTasks = useMemo(
    () =>
      Object.values(downloadTasks).filter(
        (t) => t.status === 'downloading' || t.status === 'error'
      ),
    [downloadTasks]
  );

  const handleImportSubmit = async () => {
    if (!importUrl.trim()) {
      setImportBanner({ ok: false, msg: 'Paste a direct media (.mp3/.wav) or text (.txt/.md) URL.' });
      return;
    }
    setImporting(true);
    setImportBanner(null);
    try {
      const imported = await importBookFromUrl({
        title: importTitle,
        author: importAuthor,
        url: importUrl,
        kind: importKind,
      });
      setImportTitle('');
      setImportAuthor('');
      setImportUrl('');
      setImportBanner({
        ok: true,
        msg: `"${imported.title}" downloaded & ready offline!`,
      });
    } catch (err: unknown) {
      setImportBanner({
        ok: false,
        msg: err instanceof Error ? err.message : 'Unable to download from URL',
      });
    } finally {
      setImporting(false);
    }
  };

  const handleCatalogDownload = async (book: BookSummary, mode: DownloadMode) => {
    try {
      const detail =
        offlineBooks[book.id]?.book || (await apiFetch<BookDetail>(`/api/v1/books/${book.id}`));
      await downloadBookOffline(detail, mode);
    } catch (err: unknown) {
      Alert.alert(
        'Download Failed',
        err instanceof Error ? err.message : 'Ensure the AuraRead backend is reachable.'
      );
    }
  };

  const handleClearAll = () => {
    if (offlineList.length === 0) return;
    Alert.alert(
      'Clear Offline Vault',
      `Remove all ${offlineList.length} downloaded books (${formatBytes(totalStorageBytes)}) from this device?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear All', style: 'destructive', onPress: () => clearAllOfflineBooks() },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <PurpleWaveHeader
        title="Downloader"
        subtitle={`${offlineList.length} offline • ${formatBytes(totalStorageBytes)}`}
        rightIcon="trash-outline"
        onRightPress={handleClearAll}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadCatalog();
            }}
            tintColor={AURA_THEME.purpleMid}
          />
        }>
        {/* Storage Summary Banner */}
        <Animated.View entering={FadeInDown.duration(300)} style={styles.vaultBanner}>
          <View style={styles.vaultIconBox}>
            <Ionicons name="cloud-done" size={24} color={AURA_THEME.lime} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.vaultTitle}>Offline Audiobook & E-Book Vault</Text>
            <Text style={styles.vaultSub}>
              {offlineList.length} saved titles • {formatBytes(totalStorageBytes)} used on device
            </Text>
          </View>
          <Pressable onPress={() => router.push('/(tabs)/library')} style={styles.vaultPill}>
            <Text style={styles.vaultPillText}>Library</Text>
          </Pressable>
        </Animated.View>

        {/* Active Download Queue */}
        {activeTasks.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Active Download Queue</Text>
            {activeTasks.map((task) => (
              <View key={task.bookId} style={styles.taskCard}>
                <View style={styles.taskHeader}>
                  <Text numberOfLines={1} style={styles.taskTitle}>
                    {task.title}
                  </Text>
                  <Text
                    style={[
                      styles.taskPct,
                      task.status === 'error' && { color: AURA_THEME.rose },
                    ]}>
                    {task.status === 'error' ? 'Error' : `${task.progress}%`}
                  </Text>
                </View>
                <Text numberOfLines={1} style={styles.taskSub}>
                  {task.error || task.currentItem}
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.max(4, task.progress)}%`,
                        backgroundColor:
                          task.status === 'error' ? AURA_THEME.rose : AURA_THEME.lime,
                      },
                    ]}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* Direct URL Downloader */}
        <Animated.View entering={FadeInDown.delay(70).duration(320)} style={styles.importerCard}>
          <View style={styles.importerHeader}>
            <View>
              <Text style={styles.importerTitle}>Direct URL Book & Audio Downloader</Text>
              <Text style={styles.importerSub}>
                Save any public audiobook MP3/WAV or plain-text e-book URL offline
              </Text>
            </View>
          </View>

          <View style={styles.kindRow}>
            <Pressable
              onPress={() => setImportKind('ebook')}
              style={[styles.kindBtn, importKind === 'ebook' && styles.kindBtnActive]}>
              <Ionicons
                name="book-outline"
                size={15}
                color={importKind === 'ebook' ? '#FFFFFF' : AURA_THEME.inkMuted}
              />
              <Text style={[styles.kindText, importKind === 'ebook' && styles.kindTextActive]}>
                E-Book (.txt / .md)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setImportKind('audio')}
              style={[styles.kindBtn, importKind === 'audio' && styles.kindBtnActive]}>
              <Ionicons
                name="headset-outline"
                size={15}
                color={importKind === 'audio' ? '#FFFFFF' : AURA_THEME.inkMuted}
              />
              <Text style={[styles.kindText, importKind === 'audio' && styles.kindTextActive]}>
                Audiobook (.mp3 / .wav)
              </Text>
            </Pressable>
          </View>

          <TextInput
            value={importTitle}
            onChangeText={setImportTitle}
            placeholder="Book title (e.g. Alice in Wonderland)"
            placeholderTextColor={AURA_THEME.inkFaint}
            style={styles.input}
          />
          <TextInput
            value={importAuthor}
            onChangeText={setImportAuthor}
            placeholder="Author / Narrator (optional)"
            placeholderTextColor={AURA_THEME.inkFaint}
            style={styles.input}
          />
          <TextInput
            value={importUrl}
            onChangeText={setImportUrl}
            placeholder={
              importKind === 'audio'
                ? 'https://example.com/chapter1.mp3'
                : 'https://www.gutenberg.org/cache/epub/11/pg11.txt'
            }
            placeholderTextColor={AURA_THEME.inkFaint}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />

          <View style={styles.sampleRow}>
            <Pressable
              onPress={() => {
                setImportKind('ebook');
                setImportTitle('Alice in Wonderland');
                setImportAuthor('Lewis Carroll');
                setImportUrl('https://www.gutenberg.org/cache/epub/11/pg11.txt');
              }}
              style={styles.sampleChip}>
              <Text style={styles.sampleChipText}>Fill Gutenberg Sample</Text>
            </Pressable>
          </View>

          {importBanner ? (
            <View
              style={[
                styles.bannerMsg,
                { backgroundColor: importBanner.ok ? '#ECFDF3' : '#FFF1F2' },
              ]}>
              <Text
                style={{
                  color: importBanner.ok ? '#15803D' : '#BE123C',
                  fontSize: 12,
                  fontWeight: '700',
                }}>
                {importBanner.msg}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleImportSubmit}
            disabled={importing}
            style={[styles.downloadCta, importing && { opacity: 0.7 }]}>
            {importing ? (
              <ActivityIndicator size="small" color={AURA_THEME.purpleDark} />
            ) : (
              <Ionicons name="download" size={18} color={AURA_THEME.purpleDark} />
            )}
            <Text style={styles.downloadCtaText}>
              {importing ? 'Downloading to Vault...' : 'Download to Offline Vault'}
            </Text>
          </Pressable>
        </Animated.View>

        {/* Downloaded Offline Vault */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Saved Offline ({offlineList.length})</Text>
          </View>
          {offlineList.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="cloud-offline-outline" size={32} color={AURA_THEME.inkFaint} />
              <Text style={styles.emptyTitle}>No offline books yet</Text>
              <Text style={styles.emptySub}>
                Download audiobooks or e-books from the catalog below or paste a direct URL above.
              </Text>
            </View>
          ) : (
            offlineList.map((pkg) => {
              const b = pkg.book;
              return (
                <View key={b.id} style={styles.offlineCard}>
                  <Pressable
                    onPress={() =>
                      router.push({ pathname: '/book/[id]', params: { id: String(b.id) } })
                    }
                    style={styles.offlineTop}>
                    <CoverArt
                      url={pkg.localCoverPath || b.cover_url}
                      apiBase={apiBase}
                      title={b.title}
                      width={52}
                      height={52}
                      variant="circle"
                      ringColor={AURA_THEME.lime}
                      accentColor={b.category_color || AURA_THEME.purpleMid}
                    />
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.bookName}>
                        {b.title}
                      </Text>
                      <Text numberOfLines={1} style={styles.bookAuthor}>
                        {b.author} • {formatBytes(pkg.totalBytes)}
                      </Text>
                      <View style={styles.badgeRow}>
                        <View style={styles.modeBadge}>
                          <Text style={styles.modeBadgeText}>{pkg.mode.toUpperCase()}</Text>
                        </View>
                        {pkg.isCustomImport ? (
                          <View style={[styles.modeBadge, { backgroundColor: '#FEF3C7' }]}>
                            <Text style={[styles.modeBadgeText, { color: '#B45309' }]}>
                              URL IMPORT
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                    <Pressable
                      onPress={() => removeOfflineBook(b.id)}
                      style={styles.deleteBtn}
                      hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={AURA_THEME.rose} />
                    </Pressable>
                  </Pressable>

                  <View style={styles.offlineActions}>
                    {(pkg.mode === 'both' || pkg.mode === 'audio') && b.has_audiobook ? (
                      <Pressable
                        onPress={() =>
                          router.push({ pathname: '/player/[id]', params: { id: String(b.id) } })
                        }
                        style={styles.playPill}>
                        <Ionicons name="play" size={14} color={AURA_THEME.purpleDark} />
                        <Text style={styles.playPillText}>Play Audio</Text>
                      </Pressable>
                    ) : null}
                    {(pkg.mode === 'both' || pkg.mode === 'ebook') && b.has_ebook ? (
                      <Pressable
                        onPress={() =>
                          router.push({ pathname: '/reader/[id]', params: { id: String(b.id) } })
                        }
                        style={styles.readPill}>
                        <Ionicons name="book-outline" size={14} color={AURA_THEME.purpleMid} />
                        <Text style={styles.readPillText}>Read E-Book</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* Catalog Quick Downloader */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>AuraRead Catalog Downloader</Text>
          {loadingCatalog ? (
            <ActivityIndicator color={AURA_THEME.purpleMid} style={{ marginVertical: 20 }} />
          ) : catalogBooks.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Backend catalog offline</Text>
              <Text style={styles.emptySub}>
                Start the AuraRead FastAPI backend or use the Direct URL Downloader above.
              </Text>
            </View>
          ) : (
            catalogBooks.map((book) => {
              const task = downloadTasks[book.id];
              const downloading = task?.status === 'downloading';
              const savedPkg = offlineBooks[book.id];

              return (
                <View key={book.id} style={styles.catalogRow}>
                  <CoverArt
                    url={book.cover_url}
                    apiBase={apiBase}
                    title={book.title}
                    width={48}
                    height={48}
                    variant="circle"
                    ringColor={savedPkg ? AURA_THEME.lime : AURA_THEME.purpleSoft}
                    accentColor={book.category_color || AURA_THEME.purpleMid}
                  />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.bookName}>
                      {book.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.bookAuthor}>
                      {book.author} • {book.chapter_count} ch
                    </Text>
                  </View>
                  {downloading ? (
                    <View style={styles.progressBox}>
                      <AnimatedProgressRing
                        progress={task?.progress ?? 10}
                        size={38}
                        strokeWidth={3.5}
                      />
                      <Text style={styles.progressPct}>{task?.progress ?? 0}%</Text>
                    </View>
                  ) : (
                    <View style={styles.dlBtnGroup}>
                      <Pressable
                        onPress={() => handleCatalogDownload(book, 'both')}
                        style={[styles.dlMiniBtn, savedPkg?.mode === 'both' && styles.dlMiniBtnDone]}>
                        <Text
                          style={[
                            styles.dlMiniText,
                            savedPkg?.mode === 'both' && { color: AURA_THEME.purpleDark },
                          ]}>
                          {savedPkg?.mode === 'both' ? 'Saved ✓' : 'Both'}
                        </Text>
                      </Pressable>
                      {book.has_audiobook ? (
                        <Pressable
                          onPress={() => handleCatalogDownload(book, 'audio')}
                          style={styles.dlIconMini}>
                          <Ionicons name="headset" size={14} color={AURA_THEME.purpleMid} />
                        </Pressable>
                      ) : null}
                      {book.has_ebook ? (
                        <Pressable
                          onPress={() => handleCatalogDownload(book, 'ebook')}
                          style={styles.dlIconMini}>
                          <Ionicons name="book" size={14} color={AURA_THEME.purpleMid} />
                        </Pressable>
                      ) : null}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AURA_THEME.lavenderBg,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 110,
    gap: 16,
  },
  vaultBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AURA_THEME.purpleDeep,
    borderRadius: 18,
    padding: 14,
    elevation: 4,
    shadowColor: AURA_THEME.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  vaultIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vaultTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '900',
  },
  vaultSub: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  vaultPill: {
    backgroundColor: AURA_THEME.lime,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  vaultPillText: {
    color: AURA_THEME.purpleDark,
    fontSize: 11.5,
    fontWeight: '900',
  },
  section: {
    gap: 10,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: AURA_THEME.ink,
    fontSize: 15,
    fontWeight: '900',
  },
  taskCard: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    gap: 6,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  taskTitle: {
    color: AURA_THEME.ink,
    fontSize: 13.5,
    fontWeight: '800',
    flex: 1,
  },
  taskPct: {
    color: AURA_THEME.purpleMid,
    fontSize: 12.5,
    fontWeight: '900',
  },
  taskSub: {
    color: AURA_THEME.inkMuted,
    fontSize: 11.5,
    fontWeight: '600',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: AURA_THEME.purpleTint,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  importerCard: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    gap: 10,
  },
  importerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  importerTitle: {
    color: AURA_THEME.ink,
    fontSize: 15,
    fontWeight: '900',
  },
  importerSub: {
    color: AURA_THEME.inkMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  kindRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kindBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  kindBtnActive: {
    backgroundColor: AURA_THEME.purpleMid,
    borderColor: AURA_THEME.purpleMid,
  },
  kindText: {
    color: AURA_THEME.inkMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  kindTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: AURA_THEME.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  sampleRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  sampleChip: {
    backgroundColor: AURA_THEME.purpleTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  sampleChipText: {
    color: AURA_THEME.purpleMid,
    fontSize: 11,
    fontWeight: '800',
  },
  bannerMsg: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  downloadCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AURA_THEME.lime,
    borderRadius: 999,
    paddingVertical: 12,
  },
  downloadCtaText: {
    color: AURA_THEME.purpleDark,
    fontSize: 13.5,
    fontWeight: '900',
  },
  emptyCard: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  emptyTitle: {
    color: AURA_THEME.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  emptySub: {
    color: AURA_THEME.inkMuted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  offlineCard: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    gap: 10,
  },
  offlineTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bookName: {
    color: AURA_THEME.ink,
    fontSize: 14,
    fontWeight: '800',
  },
  bookAuthor: {
    color: AURA_THEME.inkMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  modeBadge: {
    backgroundColor: AURA_THEME.purpleTint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  modeBadgeText: {
    color: AURA_THEME.purpleMid,
    fontSize: 10,
    fontWeight: '900',
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offlineActions: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: AURA_THEME.lavenderBg,
  },
  playPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: AURA_THEME.lime,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  playPillText: {
    color: AURA_THEME.purpleDark,
    fontSize: 11.5,
    fontWeight: '900',
  },
  readPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: AURA_THEME.purpleTint,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  readPillText: {
    color: AURA_THEME.purpleMid,
    fontSize: 11.5,
    fontWeight: '800',
  },
  catalogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AURA_THEME.white,
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  progressBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressPct: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: '900',
    color: AURA_THEME.ink,
  },
  dlBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dlMiniBtn: {
    backgroundColor: AURA_THEME.purpleMid,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  dlMiniBtnDone: {
    backgroundColor: AURA_THEME.lime,
  },
  dlMiniText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  dlIconMini: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: AURA_THEME.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
