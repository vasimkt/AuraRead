import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { PulseHalo } from '@/components/AnimatedVisualizer';
import { PurpleWaveBackdrop } from '@/components/PurpleWaveHeader';
import { AURA_THEME } from '@/constants/theme';
import { useAura } from '@/context/AuraContext';

export default function WelcomeScreen() {
  const { markWelcomeSeen } = useAura();
  const titleY = useSharedValue(24);
  const titleOpacity = useSharedValue(0);
  const orbScale = useSharedValue(0.75);
  const floatY = useSharedValue(0);

  useEffect(() => {
    titleY.value = withSpring(0, { damping: 14 });
    titleOpacity.value = withTiming(1, { duration: 600 });
    orbScale.value = withDelay(150, withSpring(1, { damping: 12 }));
    floatY.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(8, { duration: 1800, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, [floatY, orbScale, titleOpacity, titleY]);

  const titleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: titleY.value }],
    opacity: titleOpacity.value,
  }));

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbScale.value }, { translateY: floatY.value }],
  }));

  const handleStart = async () => {
    await markWelcomeSeen();
    router.replace('/(tabs)');
  };

  return (
    <View style={styles.screen}>
      <PurpleWaveBackdrop />
      <SafeAreaView style={styles.safe}>
        <Animated.View style={[styles.headerBlock, titleStyle]}>
          <View style={styles.brandBadge}>
            <Ionicons name="sparkles" size={14} color={AURA_THEME.lime} />
            <Text style={styles.brandText}>AURAREAD STUDIO</Text>
          </View>
          <Text style={styles.headline}>Welcome{'\n'}to the world{'\n'}of audiobooks</Text>
          <Text style={styles.sub}>
            Stream, read &amp; download offline books with Whispersync &amp; Studio Audio FX.
          </Text>
        </Animated.View>

        <View style={styles.centerStage}>
          <PulseHalo active size={160} color="rgba(255,255,255,0.16)" />
          <Animated.View style={orbStyle}>
            <Pressable onPress={handleStart} style={styles.playOrb}>
              <Ionicons name="play" size={54} color={AURA_THEME.purpleMid} style={{ marginLeft: 6 }} />
            </Pressable>
          </Animated.View>
        </View>

        <View style={styles.footer}>
          <Pressable onPress={handleStart} style={styles.letsGoBtn}>
            <Text style={styles.letsGoText}>LET&apos;S GO!</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              await markWelcomeSeen();
              router.replace('/auth');
            }}
            style={styles.signInLink}>
            <Text style={styles.signInLinkText}>Already have an account? Sign in</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AURA_THEME.purpleDark,
  },
  safe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingVertical: 30,
  },
  headerBlock: {
    alignItems: 'center',
    marginTop: 24,
    gap: 12,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  brandText: {
    color: AURA_THEME.white,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  headline: {
    color: AURA_THEME.white,
    fontSize: 34,
    lineHeight: 41,
    fontWeight: '900',
    textAlign: 'center',
  },
  sub: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 290,
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 220,
  },
  playOrb: {
    width: 126,
    height: 126,
    borderRadius: 63,
    backgroundColor: AURA_THEME.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 16,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 18,
  },
  footer: {
    alignItems: 'center',
    gap: 14,
    marginBottom: 10,
  },
  letsGoBtn: {
    width: '86%',
    backgroundColor: AURA_THEME.white,
    paddingVertical: 16,
    borderRadius: 999,
    alignItems: 'center',
    elevation: 8,
  },
  letsGoText: {
    color: AURA_THEME.purpleMid,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  signInLink: {
    paddingVertical: 6,
  },
  signInLinkText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '700',
  },
});
