import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { FALLBACK_LAN_URL, FontFamilyKey, ReaderTheme } from '@/constants/api';
import { useAura } from '@/context/AuraContext';

export default function ProfileScreen() {
  const { apiBase, setApiBase, user, setSession, updateUserProfile, signOut } = useAura();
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

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Account Card */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>ACCOUNT &amp; WHISPERSYNC</Text>
        {user ? (
          <>
            <Text style={styles.userName}>{user.full_name}</Text>
            <Text style={styles.userSub}>
              {user.email} • {user.role}
            </Text>
            <Pressable style={styles.secBtn} onPress={signOut}>
              <Text style={styles.secBtnText}>Sign Out</Text>
            </Pressable>
          </>
        ) : (
          <View style={{ gap: 10 }}>
            <Text style={styles.userSub}>Sign in to sync reading pages, highlights &amp; audio timestamps.</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable style={[styles.primaryBtn, { flex: 1 }]} onPress={() => router.push('/auth')}>
                <Text style={styles.primaryBtnText}>Sign In / Register</Text>
              </Pressable>
              <Pressable style={styles.secBtn} onPress={quickDemoLogin}>
                <Text style={styles.secBtnText}>Demo User</Text>
              </Pressable>
            </View>
          </View>
        )}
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

      {/* Server Config */}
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
  screen: { flex: 1, backgroundColor: '#050d0a' },
  content: { padding: 14, gap: 14, paddingBottom: 32 },
  card: {
    backgroundColor: '#0b1c16',
    borderWidth: 1,
    borderColor: '#193f31',
    borderRadius: 16,
    padding: 15,
    gap: 10,
  },
  cardLabel: { color: '#34d399', fontSize: 11, fontWeight: '800', letterSpacing: 0.7 },
  userName: { color: '#ffffff', fontSize: 18, fontWeight: '800' },
  userSub: { color: '#9ca3af', fontSize: 13 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    backgroundColor: '#07130f',
    borderWidth: 1,
    borderColor: '#1d4a3a',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
  },
  chipActive: { backgroundColor: '#10b981', borderColor: '#10b981' },
  chipText: { color: '#9ca3af', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#032016' },
  input: {
    backgroundColor: '#050d0a',
    borderWidth: 1,
    borderColor: '#1e4b3b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#ffffff',
    fontSize: 13,
  },
  primaryBtn: { backgroundColor: '#10b981', borderRadius: 10, paddingVertical: 11, alignItems: 'center', paddingHorizontal: 14 },
  primaryBtnText: { color: '#032016', fontWeight: '800', fontSize: 13 },
  secBtn: {
    backgroundColor: '#102820',
    borderWidth: 1,
    borderColor: '#225343',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 9,
    alignItems: 'center',
  },
  secBtnText: { color: '#d1fae5', fontSize: 12, fontWeight: '700' },
  statusText: { color: '#6ee7b7', fontSize: 12, fontWeight: '600' },
});
