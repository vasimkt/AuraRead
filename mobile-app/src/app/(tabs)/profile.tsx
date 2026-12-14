import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { FALLBACK_LAN_URL, FontFamilyKey, ReaderTheme } from '@/constants/api';
import { AURA_THEME } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const {
    apiBase,
    setApiBase,
    user,
    setSession,
    updateUserProfile,
    signOut,
    offlineBooks,
    likedBookIds,
    eqSettings,
  } = useAura();
  const [draftUrl, setDraftUrl] = useState(apiBase);
  const [healthStatus, setHealthStatus] = useState<string | null>(null);

  const testServer = async (target: string) => {
    setApiBase(target);
    setDraftUrl(target);
    try {
      const res = await fetch(`${target}/health`);
      const data = await res.json();
      setHealthStatus(`Connected: ${data.service} (${data.status})`);
    } catch {
      setHealthStatus('Unreachable — verify FastAPI is running on port 8000');
    }
  };

  const quickDemoLogin = async () => {
    try {
      const res = await fetch(`${apiBase}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'reader@auraread.app', password: 'Reader@1234' }),
      });
      if (!res.ok) throw new Error('Demo login failed');
      const data = await res.json();
      await setSession(data.access_token, data.refresh_token, data.user);
    } catch (err: unknown) {
      setHealthStatus(err instanceof Error ? err.message : 'Login error');
    }
  };

  const themes: ReaderTheme[] = ['light', 'sepia', 'dark'];
  const fonts: FontFamilyKey[] = ['serif', 'sans', 'mono'];

  const menuRows = [
    {
      label: 'Offline Downloader Hub',
      badge: `${Object.keys(offlineBooks).length} saved`,
      icon: 'cloud-download' as const,
      onPress: () => router.push('/(tabs)/downloads'),
      dot: true,
    },
    {
      label: 'Book Reels (Video Stories)',
      badge: `${likedBookIds.length} liked`,
      icon: 'play-circle' as const,
      onPress: () => router.push('/(tabs)/reels'),
    },
    {
      label: 'Equalizer & Audio FX',
      badge: eqSettings.preset,
      icon: 'options' as const,
      onPress: () => router.push('/equalizer'),
    },
    {
      label: 'Voice Book Finder',
      badge: 'Identify',
      icon: 'mic' as const,
      onPress: () => router.push('/identify'),
    },
    {
      label: 'Welcome Showcase',
      badge: 'Preview',
      icon: 'sparkles' as const,
      onPress: () => router.push('/welcome'),
    },
  ];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Signature Diagonal Split Purple Profile Card */}
      <View style={[styles.heroCard, { paddingTop: Math.max(insets.top, 16) + 10 }]}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 400 240" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="profGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={AURA_THEME.purpleLight} />
              <Stop offset="55%" stopColor={AURA_THEME.purpleMid} />
              <Stop offset="100%" stopColor={AURA_THEME.purpleDark} />
            </LinearGradient>
          </Defs>
          <Rect width="400" height="240" fill="url(#profGrad)" />
          <Path d="M0,175 Q110,120 225,165 T400,130 L400,240 L0,240 Z" fill="rgba(255,255,255,0.08)" />
        </Svg>

        <View style={styles.avatarRing}>
          <Ionicons name="person" size={38} color={AURA_THEME.purpleMid} />
        </View>
        <Text style={styles.userName}>{user ? user.full_name : 'AuraRead Guest'}</Text>
        <Text style={styles.userSub}>
          {user ? `${user.email} • ${user.role}` : 'I love audiobooks & offline reading'}
        </Text>

        {user ? (
          <Pressable style={styles.heroOutlineBtn} onPress={signOut}>
            <Text style={styles.heroOutlineText}>Sign Out</Text>
          </Pressable>
        ) : (
          <View style={styles.authBtnsRow}>
            <Pressable style={styles.heroWhiteBtn} onPress={() => router.push('/auth')}>
              <Text style={styles.heroWhiteText}>Sign In / Register</Text>
            </Pressable>
            <Pressable style={styles.heroOutlineBtn} onPress={quickDemoLogin}>
              <Text style={styles.heroOutlineText}>Demo User</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Menu List matching reference drawer */}
      <View style={styles.menuCard}>
        {menuRows.map((row, idx) => (
          <Pressable
            key={row.label}
            onPress={row.onPress}
            style={[styles.menuRow, idx < menuRows.length - 1 && styles.menuBorder]}>
            <View style={styles.menuIconWrap}>
              <Ionicons name={row.icon} size={18} color={AURA_THEME.purpleMid} />
            </View>
            <Text style={styles.menuLabel}>{row.label}</Text>
            {row.dot ? <View style={styles.limeDot} /> : null}
            <Text style={styles.menuBadge}>{row.badge}</Text>
            <Ionicons name="chevron-forward" size={17} color={AURA_THEME.inkFaint} />
          </Pressable>
        ))}
      </View>

      {/* Reader Preferences */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>DEFAULT E-BOOK READER THEME &amp; FONT</Text>
        <View style={styles.row}>
          {themes.map((t) => (
            <Pressable
              key={t}
              onPress={() => updateUserProfile({ theme_pref: t })}
              style={[styles.chip, user?.theme_pref === t && styles.chipActive]}>
              <Text style={[styles.chipText, user?.theme_pref === t && styles.chipTextActive]}>
                {t.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.row}>
          {fonts.map((f) => (
            <Pressable
              key={f}
              onPress={() => updateUserProfile({ reader_font_family: f })}
              style={[styles.chip, user?.reader_font_family === f && styles.chipActive]}>
              <Text style={[styles.chipText, user?.reader_font_family === f && styles.chipTextActive]}>
                {f}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Backend API Server Config */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>BACKEND API CONNECTION</Text>
        <TextInput
          style={styles.input}
          value={draftUrl}
          onChangeText={setDraftUrl}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Pressable style={styles.primaryBtn} onPress={() => testServer(draftUrl)}>
          <Text style={styles.primaryBtnText}>Save &amp; Test Backend</Text>
        </Pressable>
        <View style={styles.row}>
          <Pressable style={styles.secBtn} onPress={() => testServer('http://10.0.2.2:8000')}>
            <Text style={styles.secBtnText}>Emulator</Text>
          </Pressable>
          <Pressable style={styles.secBtn} onPress={() => testServer(FALLBACK_LAN_URL)}>
            <Text style={styles.secBtnText}>Expo Go LAN</Text>
          </Pressable>
          <Pressable style={styles.secBtn} onPress={() => testServer('http://localhost:8000')}>
            <Text style={styles.secBtnText}>Localhost</Text>
          </Pressable>
        </View>
        {healthStatus ? <Text style={styles.statusText}>{healthStatus}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AURA_THEME.lavenderBg },
  content: { paddingBottom: 30, gap: 14 },

  heroCard: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 8,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  avatarRing: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: AURA_THEME.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: AURA_THEME.lime,
  },
  userName: { color: AURA_THEME.white, fontSize: 20, fontWeight: '900', marginTop: 4 },
  userSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12.5, fontWeight: '600' },
  authBtnsRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  heroWhiteBtn: {
    backgroundColor: AURA_THEME.white,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  heroWhiteText: { color: AURA_THEME.purpleMid, fontWeight: '900', fontSize: 12.5 },
  heroOutlineBtn: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  heroOutlineText: { color: AURA_THEME.white, fontWeight: '800', fontSize: 12.5 },

  menuCard: {
    marginHorizontal: 14,
    backgroundColor: AURA_THEME.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: AURA_THEME.lavenderBg,
  },
  menuIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: AURA_THEME.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { flex: 1, color: AURA_THEME.ink, fontSize: 14, fontWeight: '800' },
  limeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: AURA_THEME.limeDark },
  menuBadge: { color: AURA_THEME.inkMuted, fontSize: 12, fontWeight: '700' },

  card: {
    marginHorizontal: 14,
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 18,
    padding: 15,
    gap: 10,
  },
  cardLabel: { color: AURA_THEME.purpleMid, fontSize: 11, fontWeight: '900', letterSpacing: 0.7 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipActive: { backgroundColor: AURA_THEME.purpleMid, borderColor: AURA_THEME.purpleMid },
  chipText: { color: AURA_THEME.inkMuted, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: AURA_THEME.white },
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
  primaryBtn: {
    backgroundColor: AURA_THEME.purpleMid,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: AURA_THEME.white, fontWeight: '900', fontSize: 13 },
  secBtn: {
    backgroundColor: AURA_THEME.purpleTint,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
    alignItems: 'center',
  },
  secBtnText: { color: AURA_THEME.purpleDark, fontSize: 12, fontWeight: '800' },
  statusText: { color: AURA_THEME.limeDark, fontSize: 12, fontWeight: '700' },
});
