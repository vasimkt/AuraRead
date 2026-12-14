import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';

import { useAura } from '@/context/AuraContext';

type Mode = 'login' | 'register' | 'reset';

export default function AuthScreen() {
  const { apiBase, setSession } = useAura();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('reader@auraread.app');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('Reader@1234');
  const [resetCode, setResetCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setMessage(null);
    try {
      if (mode === 'login' || mode === 'register') {
        const path = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
        const body =
          mode === 'login'
            ? { email, password }
            : { email, full_name: fullName || 'Reader', password };
        const res = await fetch(`${apiBase}${path}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Authentication failed');
        await setSession(data.access_token, data.refresh_token, data.user);
        router.back();
        return;
      }

      if (!resetCode) {
        const res = await fetch(`${apiBase}/api/v1/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (data.dev_reset_code) {
          setResetCode(data.dev_reset_code);
          setMessage(`Recovery code generated: ${data.dev_reset_code}`);
        } else {
          setMessage(data.message);
        }
      } else {
        const res = await fetch(`${apiBase}/api/v1/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, reset_code: resetCode, new_password: password }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Reset failed');
        setMessage('Password updated! You can now sign in.');
        setMode('login');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.tabRow}>
        {(['login', 'register', 'reset'] as Mode[]).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMode(m);
              setError(null);
              setMessage(null);
            }}
            style={[styles.tabBtn, mode === m && styles.tabBtnActive]}>
            <Text style={[styles.tabText, mode === m && styles.tabTextActive]}>
              {m === 'login' ? 'Sign In' : m === 'register' ? 'Register' : 'Reset'}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.card}>
        {mode === 'register' ? (
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            placeholderTextColor="#6b7280"
            value={fullName}
            onChangeText={setFullName}
          />
        ) : null}

        <TextInput
          style={styles.input}
          placeholder="Email Address"
          placeholderTextColor="#6b7280"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        {mode === 'reset' ? (
          <TextInput
            style={styles.input}
            placeholder="6-Digit Reset Code (leave empty to request)"
            placeholderTextColor="#6b7280"
            value={resetCode}
            onChangeText={setResetCode}
          />
        ) : null}

        {mode !== 'reset' || resetCode ? (
          <TextInput
            style={styles.input}
            placeholder={mode === 'reset' ? 'New Password' : 'Password'}
            placeholderTextColor="#6b7280"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        ) : null}

        {error ? <Text style={styles.errText}>{error}</Text> : null}
        {message ? <Text style={styles.okText}>{message}</Text> : null}

        <Pressable style={styles.submitBtn} onPress={submit}>
          <Text style={styles.submitText}>
            {mode === 'login'
              ? 'Sign In'
              : mode === 'register'
                ? 'Create Account'
                : resetCode
                  ? 'Confirm New Password'
                  : 'Request Reset Code'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050d0a' },
  content: { padding: 18, gap: 16 },
  tabRow: { flexDirection: 'row', gap: 8 },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#0c1d17',
    borderWidth: 1,
    borderColor: '#193f31',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#10b981', borderColor: '#10b981' },
  tabText: { color: '#9ca3af', fontWeight: '700', fontSize: 13 },
  tabTextActive: { color: '#032016' },
  card: {
    backgroundColor: '#0b1c16',
    borderWidth: 1,
    borderColor: '#193f31',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  input: {
    backgroundColor: '#050d0a',
    borderWidth: 1,
    borderColor: '#1e4b3b',
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    color: '#ffffff',
    fontSize: 14,
  },
  errText: { color: '#fda4af', fontSize: 12 },
  okText: { color: '#6ee7b7', fontSize: 12 },
  submitBtn: { backgroundColor: '#10b981', borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  submitText: { color: '#032016', fontWeight: '800', fontSize: 14 },
});
