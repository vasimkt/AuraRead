import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';

import { AURA_THEME } from '@/constants/theme';

interface SubTabItem {
  key: string;
  label: string;
}

interface PurpleWaveHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightPress?: () => void;
  secondRightIcon?: keyof typeof Ionicons.glyphMap;
  onSecondRightPress?: () => void;
  subTabs?: SubTabItem[];
  activeSubTab?: string;
  onSelectSubTab?: (key: string) => void;
  waveDrip?: boolean;
  compact?: boolean;
  children?: React.ReactNode;
}

export function PurpleWaveHeader({
  title,
  subtitle,
  onBack,
  rightIcon,
  onRightPress,
  secondRightIcon,
  onSecondRightPress,
  subTabs,
  activeSubTab,
  onSelectSubTab,
  waveDrip = true,
  compact = false,
  children,
}: PurpleWaveHeaderProps) {
  const insets = useSafeAreaInsets();
  const dripHeight = waveDrip ? (compact ? 26 : 44) : 0;

  return (
    <View style={styles.wrapper}>
      <View style={[styles.headerBg, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
        {/* Organic diagonal wave silhouettes */}
        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          viewBox="0 0 400 220"
          preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="hdrGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor={AURA_THEME.purpleDark} />
              <Stop offset="55%" stopColor={AURA_THEME.purpleMid} />
              <Stop offset="100%" stopColor={AURA_THEME.purpleLight} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="400" height="220" fill="url(#hdrGrad)" />
          <Path
            d="M-30,150 Q70,80 150,145 T340,115 T430,150 L430,220 L-30,220 Z"
            fill="rgba(255,255,255,0.06)"
          />
          <Path
            d="M220,-10 C250,45 315,20 345,70 C365,100 410,95 425,40 L425,-10 Z"
            fill="rgba(255,255,255,0.08)"
          />
        </Svg>

        {/* Top Bar */}
        <View style={styles.topRow}>
          {onBack ? (
            <Pressable onPress={onBack} style={styles.iconBtn} hitSlop={10}>
              <Ionicons name="chevron-back" size={24} color={AURA_THEME.white} />
            </Pressable>
          ) : (
            <View style={styles.iconPlaceholder} />
          )}

          <View style={styles.titleCenter}>
            <Text numberOfLines={1} style={styles.titleText}>
              {title}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} style={styles.subtitleText}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          <View style={styles.rightCluster}>
            {secondRightIcon && onSecondRightPress ? (
              <Pressable onPress={onSecondRightPress} style={styles.iconBtn} hitSlop={10}>
                <Ionicons name={secondRightIcon} size={21} color={AURA_THEME.white} />
              </Pressable>
            ) : null}
            {rightIcon && onRightPress ? (
              <Pressable onPress={onRightPress} style={styles.iconBtn} hitSlop={10}>
                <Ionicons name={rightIcon} size={22} color={AURA_THEME.white} />
              </Pressable>
            ) : !secondRightIcon ? (
              <View style={styles.iconPlaceholder} />
            ) : null}
          </View>
        </View>

        {/* Optional Sub-Tabs Row (Songs / Playlist / Albums / Artist / Genres style) */}
        {subTabs && subTabs.length > 0 ? (
          <View style={styles.subTabRow}>
            {subTabs.map((tab) => {
              const active = tab.key === activeSubTab;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => onSelectSubTab?.(tab.key)}
                  style={[styles.subTabBtn, active && styles.subTabBtnActive]}>
                  <Text style={[styles.subTabText, active && styles.subTabTextActive]}>
                    {tab.label}
                  </Text>
                  {active ? <View style={styles.subTabIndicator} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {children}
      </View>

      {/* Organic Dripping Wave Edge */}
      {waveDrip ? (
        <View style={{ height: dripHeight, width: '100%', backgroundColor: 'transparent' }}>
          <Svg
            width="100%"
            height={dripHeight}
            viewBox="0 0 360 44"
            preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="dripGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor={AURA_THEME.purpleDeep} />
                <Stop offset="60%" stopColor={AURA_THEME.purpleMid} />
                <Stop offset="100%" stopColor={AURA_THEME.purpleLight} />
              </LinearGradient>
            </Defs>
            <Path
              d="M0,0 L360,0 L360,12 C345,12 340,34 322,34 C304,34 300,8 282,8 C264,8 260,26 244,26 C228,26 225,6 206,6 C188,6 184,42 162,42 C140,42 136,10 116,10 C98,10 94,30 76,30 C58,30 54,8 34,8 C16,8 12,24 0,20 Z"
              fill="url(#dripGrad)"
            />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

export function PurpleWaveBackdrop() {
  return (
    <Svg
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      viewBox="0 0 400 840"
      preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="fullPurple" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={AURA_THEME.purpleLight} />
          <Stop offset="48%" stopColor={AURA_THEME.purpleMid} />
          <Stop offset="100%" stopColor={AURA_THEME.purpleDark} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="400" height="840" fill="url(#fullPurple)" />
      {/* Diagonal rounded wave capsules matching reference screenshot */}
      <Path
        d="M-60,130 C10,60 110,120 180,50 C250,-20 350,40 440,-20 L440,190 C360,240 280,180 200,250 C120,320 20,250 -60,310 Z"
        fill="rgba(255,255,255,0.06)"
      />
      <Path
        d="M-40,560 C40,490 120,550 200,480 C280,410 360,470 440,410 L440,860 L-40,860 Z"
        fill="rgba(20, 10, 56, 0.18)"
      />
      <Path
        d="M-30,720 C50,650 110,740 190,670 C270,600 340,680 430,620 L430,860 L-30,860 Z"
        fill="rgba(255,255,255,0.05)"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    zIndex: 10,
  },
  headerBg: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 40,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  iconPlaceholder: {
    width: 36,
    height: 36,
  },
  titleCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  titleText: {
    color: AURA_THEME.white,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  subtitleText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  rightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  subTabRow: {
    flexDirection: 'row',
    marginTop: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  subTabBtn: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    position: 'relative',
  },
  subTabBtnActive: {},
  subTabText: {
    color: 'rgba(255,255,255,0.68)',
    fontSize: 12,
    fontWeight: '700',
  },
  subTabTextActive: {
    color: AURA_THEME.white,
    fontWeight: '900',
  },
  subTabIndicator: {
    marginTop: 4,
    width: 22,
    height: 3,
    borderRadius: 2,
    backgroundColor: AURA_THEME.lime,
  },
});
