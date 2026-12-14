import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { PurpleWaveHeader } from '@/components/PurpleWaveHeader';
import { AURA_THEME } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

type Mode = 'login' | 'register' | 'reset';

export default function AuthScreen() {
  const { apiBase, setSession } = useAura();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('reader@auraread.app');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('Reader@1234');
  const [rememberMe, setRememberMe] = useState(true);
  const [resetCode, setResetCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError(null);
    setMessage(null);
    setLoading(true);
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
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <PurpleWaveHeader
        title={mode === 'login' ? 'Sign in' : mode === 'register' ? 'Sign up' : 'Recover'}
        subtitle="AuraRead Whispersync Account"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.formWrap}>
          {mode === 'register' ? (
            <View style={styles.inputBox}>
              <Ionicons name="person-outline" size={18} color={AURA_THEME.inkMuted} />
              <TextInput
                style={styles.input}
                placeholder="Full Name"
                placeholderTextColor={AURA_THEME.inkFaint}
                value={fullName}
                onChangeText={setFullName}
              />
            </View>
          ) : null}

          <View style={styles.inputBox}>
            <Ionicons name="mail-outline" size={18} color={AURA_THEME.inkMuted} />
            <TextInput
              style={styles.input}
              placeholder="E-mail"
              placeholderTextColor={AURA_THEME.inkFaint}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          {mode === 'reset' ? (
            <View style={styles.inputBox}>
              <Ionicons name="key-outline" size={18} color={AURA_THEME.inkMuted} />
              <TextInput
                style={styles.input}
                placeholder="6-Digit Reset Code (blank to request)"
                placeholderTextColor={AURA_THEME.inkFaint}
                value={resetCode}
                onChangeText={setResetCode}
              />
            </View>
          ) : null}

          {mode !== 'reset' || resetCode ? (
            <View style={styles.inputBox}>
              <Ionicons name="lock-closed-outline" size={18} color={AURA_THEME.inkMuted} />
              <TextInput
                style={styles.input}
                placeholder={mode === 'reset' ? 'New Password' : 'Password'}
                placeholderTextColor={AURA_THEME.inkFaint}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>
          ) : null}

          {mode === 'login' ? (
            <View style={styles.helperRow}>
              <Pressable onPress={() => setRememberMe((v) => !v)} style={styles.rememberRow}>
                <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                  {rememberMe ? <Ionicons name="checkmark" size={13} color={AURA_THEME.white} /> : null}
                </View>
                <Text style={styles.rememberText}>Remember</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setMode('reset');
                  setError(null);
                  setMessage(null);
                }}>
                <Text style={styles.forgotText}>Forgot Password?</Text>
              </Pressable>
            </View>
          ) : null}

          {error ? <Text style={styles.errText}>{error}</Text> : null}
          {message ? <Text style={styles.okText}>{message}</Text> : null}

          <Pressable style={styles.submitBtn} onPress={submit} disabled={loading}>
            <Text style={styles.submitText}>
              {loading
                ? 'PLEASE WAIT...'
                : mode === 'login'
                  ? 'SIGN IN'
                  : mode === 'register'
                    ? 'CREATE ACCOUNT'
                    : resetCode
                      ? 'CONFIRM PASSWORD'
                      : 'SEND RESET CODE'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.bottomSwitch}>
          <Text style={styles.bottomText}>
            {mode === 'login' ? "Don't have an Account? " : 'Already have an Account? '}
          </Text>
          <Pressable
            onPress={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError(null);
              setMessage(null);
            }}>
            <Text style={styles.bottomLink}>
              {mode === 'login' ? 'Create Account' : 'Sign In'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: AURA_THEME.white },
  content: { paddingHorizontal: 26, paddingTop: 18, paddingBottom: 40, flexGrow: 1, justifyContent: 'space-between' },
  formWrap: { gap: 14 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: AURA_THEME.lavenderBg,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  input: {
    flex: 1,
    color: AURA_THEME.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  helperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: AURA_THEME.inkFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: AURA_THEME.amber,
    borderColor: AURA_THEME.amber,
  },
  rememberText: { color: AURA_THEME.inkMuted, fontSize: 12.5, fontWeight: '600' },
  forgotText: { color: AURA_THEME.purpleMid, fontSize: 12.5, fontWeight: '700' },
  errText: { color: AURA_THEME.rose, fontSize: 12.5, fontWeight: '600' },
  okText: { color: AURA_THEME.limeDark, fontSize: 12.5, fontWeight: '700' },
  submitBtn: {
    marginTop: 10,
    backgroundColor: AURA_THEME.purpleMid,
    borderRadius: 999,
    paddingVertical: 15,
    alignItems: 'center',
    elevation: 6,
    shadowColor: AURA_THEME.purpleMid,
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  submitText: {
    color: AURA_THEME.white,
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 1,
  },
  bottomSwitch: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 32,
  },
  bottomText: { color: AURA_THEME.inkMuted, fontSize: 13 },
  bottomLink: { color: AURA_THEME.coral, fontSize: 13, fontWeight: '800' },
});
