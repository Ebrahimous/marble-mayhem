import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import MenuScreen from './src/screens/MenuScreen';
import GameScreen from './src/screens/GameScreen';
import PaintingsScreen from './src/screens/PaintingsScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AccountScreen from './src/screens/AccountScreen';
import CrashScreen from './src/components/CrashScreen';
import { onScreens, startAccount } from './src/account';
import { PAPER } from './src/look';

const Stack = createNativeStackNavigator();

/**
 * Web-only: make the page behave like a mobile app.
 *  - Viewport tuned for phones (no accidental pinch/double-tap zoom)
 *  - Theme colour for browser chrome / "Add to Home Screen"
 *  - Disable pull-to-refresh, rubber-band scrolling, text selection,
 *    and the tap-highlight flash so swipes feel native.
 *  - PWA: inject manifest link + register service worker
 */
function useMobileWebSetup() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const setMeta = (name, content) => {
      let tag = document.querySelector(`meta[name="${name}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.name = name;
        document.head.appendChild(tag);
      }
      tag.content = content;
    };

    setMeta('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover');
    setMeta('theme-color', PAPER);
    setMeta('apple-mobile-web-app-capable', 'yes');
    setMeta('apple-mobile-web-app-status-bar-style', 'default');
    setMeta('mobile-web-app-capable', 'yes');

    // The page is light on purpose. "only" keeps Android Chrome from darkening it
    // by itself, which would change the marble colours.
    setMeta('color-scheme', 'only light');

    const style = document.createElement('style');
    style.textContent = `
      @font-face { font-family: Dela; src: url(/fonts/dela.woff2) format('woff2'); font-display: swap; }
      @font-face { font-family: Familjen; src: url(/fonts/familjen.woff2) format('woff2'); font-weight: 400 700; font-display: swap; }
      :root { color-scheme: only light; }
      html, body, #root { height: 100%; overscroll-behavior: none; }
      body {
        background: ${PAPER};
        touch-action: pan-x pan-y;
        -webkit-user-select: none;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
        forced-color-adjust: none;
      }
    `;
    document.head.appendChild(style);
    document.fonts?.load('20px Dela'); // before the first screen needs it

    // PWA: link manifest + register service worker.
    if (!document.querySelector('link[rel="manifest"]')) {
      const manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      manifestLink.href = '/manifest.json';
      document.head.appendChild(manifestLink);
    }
    if (!document.querySelector('link[rel="apple-touch-icon"]')) {
      const appleIcon = document.createElement('link');
      appleIcon.rel = 'apple-touch-icon';
      appleIcon.href = '/apple-touch-icon.png';
      document.head.appendChild(appleIcon);
    }
    if (!document.querySelector('link[rel="icon"]')) {
      const tabIcon = document.createElement('link');
      tabIcon.rel = 'icon';
      tabIcon.type = 'image/png';
      tabIcon.href = '/favicon.png';
      document.head.appendChild(tabIcon);
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);
}

export default function App() {
  useMobileWebSetup();
  useEffect(startAccount, []);

  return (
    <CrashScreen>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <NavigationContainer documentTitle={{ enabled: false }} onStateChange={state => onScreens(state.routes.map(route => route.name))}>
          <Stack.Navigator
            initialRouteName="Menu"
            screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: PAPER } }}
          >
            <Stack.Screen name="Menu" component={MenuScreen} />
            <Stack.Screen name="Game" component={GameScreen} />
            <Stack.Screen name="Paintings" component={PaintingsScreen} />
            <Stack.Screen name="Leaderboard" component={LeaderboardScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Account" component={AccountScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </CrashScreen>
  );
}
