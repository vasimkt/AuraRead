import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { MiniPlayerBar } from '@/components/MiniPlayerBar';

export default function TabsLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: '#050d0a' }}>
      <View style={{ flex: 1 }}>
        <Tabs
          screenOptions={{
            headerStyle: { backgroundColor: '#071510' },
            headerTintColor: '#ecfdf5',
            headerTitleStyle: { fontWeight: '800', fontSize: 18 },
            tabBarStyle: {
              backgroundColor: '#071510',
              borderTopColor: '#153429',
              height: 60,
              paddingBottom: 6,
              paddingTop: 6,
            },
            tabBarActiveTintColor: '#34d399',
            tabBarInactiveTintColor: '#6b7280',
          }}>
          <Tabs.Screen
            name="index"
            options={{
              title: 'Discover',
              headerTitle: 'AuraRead • Discover',
              tabBarIcon: ({ color, size }) => <Ionicons name="compass" size={size} color={String(color)} />,
            }}
          />
          <Tabs.Screen
            name="library"
            options={{
              title: 'My Library',
              headerTitle: 'Library & Offline',
              tabBarIcon: ({ color, size }) => <Ionicons name="library" size={size} color={String(color)} />,
            }}
          />
          <Tabs.Screen
            name="profile"
            options={{
              title: 'Profile',
              headerTitle: 'Reader Settings & Setup',
              tabBarIcon: ({ color, size }) => <Ionicons name="person-circle" size={size} color={String(color)} />,
            }}
          />
        </Tabs>
      </View>
      <MiniPlayerBar />
    </View>
  );
}
