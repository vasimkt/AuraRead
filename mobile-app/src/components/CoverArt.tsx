import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgUri } from 'react-native-svg';

interface Props {
  url: string | null | undefined;
  apiBase: string;
  title: string;
  width: number;
  height: number;
  accentColor?: string;
}

export function CoverArt({ url, apiBase, title, width, height, accentColor = '#065f46' }: Props) {
  const fullUrl = url ? (url.startsWith('http') ? url : `${apiBase}${url}`) : null;
  const isSvg = fullUrl?.toLowerCase().endsWith('.svg');
  const [svgError, setSvgError] = React.useState(false);

  useEffect(() => {
    setSvgError(false);
  }, [fullUrl]);

  if (fullUrl && isSvg && !svgError) {
    return (
      <View style={[styles.frame, { width, height, backgroundColor: accentColor }]}>
        <SvgUri uri={fullUrl} width={width} height={height} onError={() => setSvgError(true)} />
      </View>
    );
  }

  if (fullUrl && !isSvg) {
    return (
      <Image
        source={{ uri: fullUrl }}
        style={[styles.frame, { width, height, backgroundColor: accentColor }]}
        resizeMode="cover"
      />
    );
  }

  return (
    <View style={[styles.fallback, { width, height, backgroundColor: accentColor }]}>
      <Text style={styles.fallbackTag}>AURAREAD</Text>
      <Text numberOfLines={3} style={styles.fallbackTitle}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  fallback: {
    borderRadius: 14,
    padding: 10,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  fallbackTag: {
    color: 'rgba(255,255,255,0.7)',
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
