import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { AURA_THEME } from '@/constants/theme';

function WaveBar({
  index,
  active,
  color,
  maxHeight,
}: {
  index: number;
  active: boolean;
  color: string;
  maxHeight: number;
}) {
  const height = useSharedValue(6);

  useEffect(() => {
    if (active) {
      const target = Math.max(10, maxHeight * (0.45 + ((index * 37) % 55) / 100));
      height.value = withDelay(
        index * 70,
        withRepeat(
          withSequence(
            withTiming(target, { duration: 320 + (index % 3) * 90, easing: Easing.inOut(Easing.ease) }),
            withTiming(5, { duration: 280 + (index % 2) * 80, easing: Easing.inOut(Easing.ease) })
          ),
          -1,
          true
        )
      );
    } else {
      cancelAnimation(height);
      height.value = withTiming(5, { duration: 220 });
    }
    return () => cancelAnimation(height);
  }, [active, height, index, maxHeight]);

  const style = useAnimatedStyle(() => ({
    height: height.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width: 4,
          borderRadius: 3,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

export function AudioWaveBars({
  active,
  bars = 7,
  color = AURA_THEME.lime,
  maxHeight = 28,
}: {
  active: boolean;
  bars?: number;
  color?: string;
  maxHeight?: number;
}) {
  return (
    <View style={[styles.waveRow, { height: maxHeight }]}>
      {Array.from({ length: bars }).map((_, idx) => (
        <WaveBar key={idx} index={idx} active={active} color={color} maxHeight={maxHeight} />
      ))}
    </View>
  );
}

export function SpinningDisc({
  active,
  size,
  children,
}: {
  active: boolean;
  size: number;
  children: React.ReactNode;
}) {
  const rotation = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (active) {
      rotation.value = withRepeat(
        withTiming(360, { duration: 14000, easing: Easing.linear }),
        -1,
        false
      );
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 1100, easing: Easing.inOut(Easing.ease) }),
          withTiming(1.0, { duration: 1100, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      cancelAnimation(rotation);
      cancelAnimation(pulse);
      pulse.value = withTiming(1, { duration: 250 });
    }
    return () => {
      cancelAnimation(rotation);
      cancelAnimation(pulse);
    };
  }, [active, pulse, rotation]);

  const discStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <View style={{ width: size + 24, height: size + 24, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          styles.discHalo,
          {
            width: size + 20,
            height: size + 20,
            borderRadius: (size + 20) / 2,
          },
          haloStyle,
        ]}
      />
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2 }, discStyle]}>
        {children}
      </Animated.View>
    </View>
  );
}

export function PulseHalo({
  active,
  size = 160,
  color = 'rgba(255,255,255,0.22)',
}: {
  active: boolean;
  size?: number;
  color?: string;
}) {
  const scale1 = useSharedValue(1);
  const opacity1 = useSharedValue(0.6);
  const scale2 = useSharedValue(1);
  const opacity2 = useSharedValue(0.4);

  useEffect(() => {
    if (active) {
      scale1.value = withRepeat(withTiming(1.55, { duration: 1600, easing: Easing.out(Easing.ease) }), -1, false);
      opacity1.value = withRepeat(withTiming(0, { duration: 1600 }), -1, false);
      scale2.value = withDelay(
        700,
        withRepeat(withTiming(1.75, { duration: 1600, easing: Easing.out(Easing.ease) }), -1, false)
      );
      opacity2.value = withDelay(700, withRepeat(withTiming(0, { duration: 1600 }), -1, false));
    } else {
      cancelAnimation(scale1);
      cancelAnimation(opacity1);
      cancelAnimation(scale2);
      cancelAnimation(opacity2);
      scale1.value = withTiming(1.14, { duration: 300 });
      opacity1.value = withTiming(0.35, { duration: 300 });
      scale2.value = withTiming(1.28, { duration: 300 });
      opacity2.value = withTiming(0.18, { duration: 300 });
    }
  }, [active, opacity1, opacity2, scale1, scale2]);

  const r1Style = useAnimatedStyle(() => ({
    transform: [{ scale: scale1.value }],
    opacity: opacity1.value,
  }));
  const r2Style = useAnimatedStyle(() => ({
    transform: [{ scale: scale2.value }],
    opacity: opacity2.value,
  }));

  return (
    <View style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
          r1Style,
        ]}
      />
      <Animated.View
        style={[
          {
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
          },
          r2Style,
        ]}
      />
    </View>
  );
}

export function ScrollingTickerText({
  text,
  active = true,
  color = '#FFFFFF',
}: {
  text: string;
  active?: boolean;
  color?: string;
}) {
  const translateX = useSharedValue(0);

  useEffect(() => {
    if (active) {
      translateX.value = 0;
      translateX.value = withRepeat(
        withTiming(-240, { duration: 8500, easing: Easing.linear }),
        -1,
        false
      );
    } else {
      cancelAnimation(translateX);
    }
    return () => cancelAnimation(translateX);
  }, [active, text, translateX]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <View style={styles.tickerWrap}>
      <Animated.View style={[styles.tickerTrack, animStyle]}>
        <Text numberOfLines={1} style={[styles.tickerText, { color }]}>
          {text}   •   {text}
        </Text>
      </Animated.View>
    </View>
  );
}

export function AnimatedProgressRing({
  progress,
  size = 46,
  strokeWidth = 4,
  color = AURA_THEME.lime,
  trackColor = 'rgba(255,255,255,0.2)',
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, progress));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <Svg width={size} height={size}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={trackColor}
        strokeWidth={strokeWidth}
        fill="none"
      />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        fill="none"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  waveRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  discHalo: {
    position: 'absolute',
    backgroundColor: 'rgba(106, 86, 232, 0.22)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  tickerWrap: {
    overflow: 'hidden',
    width: '100%',
    height: 20,
    justifyContent: 'center',
  },
  tickerTrack: {
    flexDirection: 'row',
    width: 720,
  },
  tickerText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
