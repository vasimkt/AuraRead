import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { PurpleWaveHeader } from '@/components/PurpleWaveHeader';
import { AURA_THEME } from '@/constants/theme';
import { EQ_PRESETS, EqPresetName, useAura } from '@/context/AuraContext';

const BAND_LABELS = ['60 Hz', '230 Hz', '910 Hz', '3.6 kHz', '14 kHz'];
const PRESET_LIST: Exclude<EqPresetName, 'Custom'>[] = [
  'Voice Boost',
  'Studio',
  'Deep Bass',
  'Night',
];

function buildSmoothCurve(points: { x: number; y: number }[], height: number) {
  if (points.length === 0) return { linePath: '', fillPath: '' };
  let line = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    line += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const last = points[points.length - 1];
  const fill = `${line} L ${last.x} ${height} L ${points[0].x} ${height} Z`;
  return { linePath: line, fillPath: fill };
}

function RotaryDial({
  label,
  value,
  accent,
  onChange,
}: {
  label: string;
  value: number;
  accent: string;
  onChange: (next: number) => void;
}) {
  const size = 114;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value));
  const arcFraction = 0.78;
  const dashLength = circumference * arcFraction * (clamped / 100);
  const trackLength = circumference * arcFraction;

  return (
    <View style={styles.dialCard}>
      <View style={styles.dialSvgWrap}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={AURA_THEME.purpleTint}
            strokeWidth={stroke}
            strokeDasharray={`${trackLength} ${circumference}`}
            strokeLinecap="round"
            fill="none"
            transform={`rotate(130 ${size / 2} ${size / 2})`}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={accent}
            strokeWidth={stroke}
            strokeDasharray={`${dashLength} ${circumference}`}
            strokeLinecap="round"
            fill="none"
            transform={`rotate(130 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={styles.dialCenter}>
          <Text style={styles.dialValue}>{clamped}%</Text>
          <Text style={styles.dialUnit}>FX</Text>
        </View>
      </View>

      <Text style={styles.dialLabel}>{label}</Text>

      <View style={styles.dialStepper}>
        <Pressable
          onPress={() => onChange(clamped - 10)}
          style={styles.dialStepBtn}
          hitSlop={6}>
          <Ionicons name="remove" size={16} color={AURA_THEME.purpleMid} />
        </Pressable>
        <Pressable
          onPress={() => onChange(clamped + 10)}
          style={styles.dialStepBtn}
          hitSlop={6}>
          <Ionicons name="add" size={16} color={AURA_THEME.purpleMid} />
        </Pressable>
      </View>
    </View>
  );
}

export default function EqualizerScreen() {
  const {
    eqSettings,
    applyEqPreset,
    setEqBand,
    setBassBoost,
    setVirtualizer,
    volume,
    setPlayerVolume,
    audioBook,
  } = useAura();

  const chartWidth = 300;
  const chartHeight = 138;
  const paddingX = 24;
  const paddingY = 18;

  const curvePoints = useMemo(() => {
    const usableW = chartWidth - paddingX * 2;
    const usableH = chartHeight - paddingY * 2;
    return eqSettings.bands.map((db, idx) => {
      const x = paddingX + (usableW / Math.max(1, eqSettings.bands.length - 1)) * idx;
      const normalized = (8 - db) / 16; // +8 at top, -8 at bottom
      const y = paddingY + normalized * usableH;
      return { x, y };
    });
  }, [eqSettings.bands]);

  const { linePath, fillPath } = useMemo(
    () => buildSmoothCurve(curvePoints, chartHeight),
    [curvePoints]
  );

  const volPct = Math.round(volume * 100);

  return (
    <View style={styles.root}>
      <PurpleWaveHeader
        title="Equalizer"
        subtitle={audioBook ? `FX • ${audioBook.title}` : 'Studio Audio FX'}
        onBack={() => router.back()}
        rightIcon="refresh"
        onRightPress={() => applyEqPreset('Voice Boost')}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Preset Pills */}
        <Animated.View entering={FadeInDown.duration(260)} style={styles.presetRow}>
          {PRESET_LIST.map((preset) => {
            const active = eqSettings.preset === preset;
            return (
              <Pressable
                key={preset}
                onPress={() => applyEqPreset(preset)}
                style={[styles.presetPill, active && styles.presetPillActive]}>
                <Text style={[styles.presetText, active && styles.presetTextActive]}>
                  {preset}
                </Text>
              </Pressable>
            );
          })}
          {eqSettings.preset === 'Custom' ? (
            <View style={[styles.presetPill, styles.presetPillCustom]}>
              <Text style={[styles.presetText, { color: AURA_THEME.purpleDark }]}>Custom</Text>
            </View>
          ) : null}
        </Animated.View>

        {/* Smooth SVG Frequency Curve + 5 Band Sliders */}
        <Animated.View entering={FadeInDown.delay(60).duration(300)} style={styles.eqCard}>
          <View style={styles.eqCardHeader}>
            <Text style={styles.eqCardTitle}>5-Band Acoustic Curve</Text>
            <Text style={styles.eqCardSub}>Tap bars or +/- to sculpt narration</Text>
          </View>

          <View style={styles.svgBox}>
            <Svg width="100%" height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
              <Defs>
                <LinearGradient id="eqArea" x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={AURA_THEME.purpleLight} stopOpacity="0.34" />
                  <Stop offset="100%" stopColor={AURA_THEME.purpleLight} stopOpacity="0.02" />
                </LinearGradient>
              </Defs>
              {/* Center 0 dB reference line */}
              <Path
                d={`M 10 ${chartHeight / 2} L ${chartWidth - 10} ${chartHeight / 2}`}
                stroke={AURA_THEME.border}
                strokeDasharray="4 4"
                strokeWidth="1.5"
              />
              <Path d={fillPath} fill="url(#eqArea)" />
              <Path
                d={linePath}
                fill="none"
                stroke={AURA_THEME.purpleMid}
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              {curvePoints.map((pt, idx) => (
                <Circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r="6"
                  fill={AURA_THEME.lime}
                  stroke={AURA_THEME.purpleDark}
                  strokeWidth="2.5"
                />
              ))}
            </Svg>
          </View>

          {/* 5 Interactive Band Columns */}
          <View style={styles.bandsRow}>
            {eqSettings.bands.map((db, idx) => {
              const fillPct = ((db + 8) / 16) * 100;
              return (
                <View key={BAND_LABELS[idx]} style={styles.bandCol}>
                  <Text style={styles.bandDb}>
                    {db > 0 ? `+${db}` : `${db}`} dB
                  </Text>
                  <Pressable
                    onPress={() => setEqBand(idx, db + 1)}
                    style={styles.nudgeBtn}
                    hitSlop={6}>
                    <Ionicons name="chevron-up" size={16} color={AURA_THEME.purpleMid} />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      const next = db >= 6 ? -6 : db + 2;
                      setEqBand(idx, next);
                    }}
                    style={styles.sliderTrack}>
                    <View style={[styles.sliderFill, { height: `${Math.max(8, fillPct)}%` }]} />
                  </Pressable>

                  <Pressable
                    onPress={() => setEqBand(idx, db - 1)}
                    style={styles.nudgeBtn}
                    hitSlop={6}>
                    <Ionicons name="chevron-down" size={16} color={AURA_THEME.purpleMid} />
                  </Pressable>
                  <Text style={styles.bandFreq}>{BAND_LABELS[idx]}</Text>
                </View>
              );
            })}
          </View>
        </Animated.View>

        {/* Rotary Bass Boost & Virtualizer Dials */}
        <Animated.View entering={FadeInDown.delay(110).duration(320)} style={styles.dialsRow}>
          <RotaryDial
            label="Bass Boost"
            value={eqSettings.bassBoost}
            accent={AURA_THEME.purpleMid}
            onChange={setBassBoost}
          />
          <RotaryDial
            label="Virtualizer 3D"
            value={eqSettings.virtualizer}
            accent={AURA_THEME.limeDark}
            onChange={setVirtualizer}
          />
        </Animated.View>

        {/* Master Volume */}
        <Animated.View entering={FadeInDown.delay(150).duration(340)} style={styles.volCard}>
          <View style={styles.volHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="volume-high" size={20} color={AURA_THEME.purpleMid} />
              <Text style={styles.volTitle}>Master Volume</Text>
            </View>
            <Text style={styles.volPct}>{volPct}%</Text>
          </View>

          <View style={styles.volBarRow}>
            <Pressable onPress={() => setPlayerVolume(volume - 0.1)} style={styles.volStepBtn}>
              <Ionicons name="remove" size={16} color={AURA_THEME.ink} />
            </Pressable>
            <View style={styles.volSegments}>
              {Array.from({ length: 10 }).map((_, idx) => {
                const segVal = (idx + 1) / 10;
                const active = volume >= segVal - 0.04;
                return (
                  <Pressable
                    key={idx}
                    onPress={() => setPlayerVolume(segVal)}
                    style={[styles.volSegment, active && styles.volSegmentActive]}
                  />
                );
              })}
            </View>
            <Pressable onPress={() => setPlayerVolume(volume + 0.1)} style={styles.volStepBtn}>
              <Ionicons name="add" size={16} color={AURA_THEME.ink} />
            </Pressable>
          </View>
        </Animated.View>

        <Text style={styles.presetSummary}>
          Active Profile: {eqSettings.preset} ({Object.keys(EQ_PRESETS).join(' / ')})
        </Text>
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
    paddingBottom: 40,
    gap: 14,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  presetPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: AURA_THEME.white,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
  },
  presetPillActive: {
    backgroundColor: AURA_THEME.purpleMid,
    borderColor: AURA_THEME.purpleMid,
  },
  presetPillCustom: {
    backgroundColor: AURA_THEME.lime,
    borderColor: AURA_THEME.lime,
  },
  presetText: {
    color: AURA_THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  presetTextActive: {
    color: '#FFFFFF',
  },
  eqCard: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    gap: 10,
    elevation: 4,
    shadowColor: AURA_THEME.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  eqCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eqCardTitle: {
    color: AURA_THEME.ink,
    fontSize: 14,
    fontWeight: '900',
  },
  eqCardSub: {
    color: AURA_THEME.inkFaint,
    fontSize: 11,
    fontWeight: '700',
  },
  svgBox: {
    backgroundColor: AURA_THEME.lavenderBg,
    borderRadius: 16,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  bandsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  bandCol: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  bandDb: {
    color: AURA_THEME.purpleMid,
    fontSize: 11,
    fontWeight: '900',
  },
  nudgeBtn: {
    width: 26,
    height: 22,
    borderRadius: 8,
    backgroundColor: AURA_THEME.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderTrack: {
    width: 14,
    height: 82,
    borderRadius: 7,
    backgroundColor: AURA_THEME.purpleTint,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  sliderFill: {
    width: '100%',
    borderRadius: 7,
    backgroundColor: AURA_THEME.purpleMid,
  },
  bandFreq: {
    color: AURA_THEME.inkMuted,
    fontSize: 10.5,
    fontWeight: '800',
  },
  dialsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  dialCard: {
    flex: 1,
    backgroundColor: AURA_THEME.white,
    borderRadius: 20,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    gap: 6,
  },
  dialSvgWrap: {
    width: 114,
    height: 114,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  dialValue: {
    color: AURA_THEME.ink,
    fontSize: 18,
    fontWeight: '900',
  },
  dialUnit: {
    color: AURA_THEME.inkFaint,
    fontSize: 10,
    fontWeight: '800',
  },
  dialLabel: {
    color: AURA_THEME.ink,
    fontSize: 13.5,
    fontWeight: '900',
  },
  dialStepper: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 2,
  },
  dialStepBtn: {
    width: 34,
    height: 28,
    borderRadius: 10,
    backgroundColor: AURA_THEME.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volCard: {
    backgroundColor: AURA_THEME.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: AURA_THEME.border,
    gap: 10,
  },
  volHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  volTitle: {
    color: AURA_THEME.ink,
    fontSize: 13.5,
    fontWeight: '900',
  },
  volPct: {
    color: AURA_THEME.purpleMid,
    fontSize: 13,
    fontWeight: '900',
  },
  volBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  volStepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: AURA_THEME.purpleTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volSegments: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    height: 14,
  },
  volSegment: {
    flex: 1,
    borderRadius: 4,
    backgroundColor: AURA_THEME.purpleTint,
  },
  volSegmentActive: {
    backgroundColor: AURA_THEME.lime,
  },
  presetSummary: {
    textAlign: 'center',
    color: AURA_THEME.inkFaint,
    fontSize: 11,
    fontWeight: '700',
  },
});
