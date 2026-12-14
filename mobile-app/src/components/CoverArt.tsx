import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgUri } from 'react-native-svg';

import { AURA_THEME } from '@/constants/theme';

interface Props {
  url: string | null | undefined;
  apiBase: string;
  title: string;
  width: number;
  height: number;
  accentColor?: string;
  variant?: 'card' | 'circle';
  ringColor?: string;
}

export function CoverArt({
  url,
  apiBase,
  title,
  width,
  height,
  accentColor = AURA_THEME.purpleMid,
  variant = 'card',
  ringColor,
}: Props) {
  const fullUrl = url ? (url.startsWith('http') ? url : `${apiBase}${url}`) : null;
  const isSvg = fullUrl?.toLowerCase().endsWith('.svg');
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const svgError = Boolean(fullUrl && failedUrl === fullUrl);

  const radius = variant === 'circle' ? Math.min(width, height) / 2 : 16;
  const ringStyle = ringColor
    ? { borderWidth: 3, borderColor: ringColor }
    : { borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' };

  if (fullUrl && isSvg && !svgError) {
    return (
      <View
        style={[
          styles.frame,
          { width, height, borderRadius: radius, backgroundColor: accentColor },
          ringStyle,
        ]}>
        <SvgUri uri={fullUrl} width={width} height={height} onError={() => setFailedUrl(fullUrl)} />
      </View>
    );
  }

  if (fullUrl && !isSvg) {
    return (
      <Image
        source={{ uri: fullUrl }}
        style={[
          styles.frame,
          { width, height, borderRadius: radius, backgroundColor: accentColor },
          ringStyle,
        ]}
        resizeMode="cover"
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: accentColor,
          alignItems: variant === 'circle' ? 'center' : 'flex-start',
          justifyContent: variant === 'circle' ? 'center' : 'space-between',
        },
        ringStyle,
      ]}>
      {variant === 'card' ? <Text style={styles.fallbackTag}>AURAREAD</Text> : null}
      <Text
        numberOfLines={variant === 'circle' ? 2 : 3}
        style={[styles.fallbackTitle, variant === 'circle' && { textAlign: 'center', fontSize: 11 }]}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
  },
  fallback: {
    padding: 10,
  },
  fallbackTag: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  fallbackTitle: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
