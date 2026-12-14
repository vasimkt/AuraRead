import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { MiniPlayerBar } from '@/components/MiniPlayerBar';
import { AURA_THEME } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <View style={styles.root}>
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: styles.tabBar,
            tabBarActiveTintColor: AURA_THEME.purpleMid,
            tabBarInactiveTintColor: AURA_THEME.inkFaint,
            tabBarLabelStyle: styles.tabLabel,
          }}>
          <Tabs.Screen
            name="index"
            options={{
              title: 'Discover',
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                  <Ionicons name={focused ? 'compass' : 'compass-outline'} size={22} color={String(color)} />
                </View>
              ),
            }}
          />
          <Tabs.Screen
            name="reels"
            options={{
              title: 'Reels',
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                  <Ionicons name={focused ? 'play-circle' : 'play-circle-outline'} size={22} color={String(color)} />
                </View>
              ),
            }}
          />
          <Tabs.Screen
            name="downloads"
            options={{
              title: 'Downloader',
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                  <Ionicons name={focused ? 'cloud-download' : 'cloud-download-outline'} size={22} color={String(color)} />
                </View>
              ),
            }}
          />
          <Tabs.Screen
            name="library"
            options={{
              title: 'Library',
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                  <Ionicons name={focused ? 'library' : 'library-outline'} size={21} color={String(color)} />
                </View>
              ),
            }}
          />
          <Tabs.Screen
            name="profile"
            options={{
              title: 'Profile',
              tabBarIcon: ({ color, focused }) => (
                <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                  <Ionicons name={focused ? 'person' : 'person-outline'} size={21} color={String(color)} />
                </View>
              ),
            }}
          />
        </Tabs>
      </View>
      <MiniPlayerBar />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AURA_THEME.lavenderBg,
  },
  tabBar: {
    backgroundColor: AURA_THEME.white,
    borderTopColor: AURA_THEME.border,
    borderTopWidth: 1,
    height: 64,
    paddingBottom: 8,
    paddingTop: 6,
    elevation: 10,
    shadowColor: AURA_THEME.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  iconPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  iconPillActive: {
    backgroundColor: AURA_THEME.purpleTint,
  },
});
