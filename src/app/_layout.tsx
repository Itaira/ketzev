import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, I18nManager, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ThemeProvider } from '@/design/theme';
import { fontFiles, palettes } from '@/design/tokens';
// Imported for its side effect: the background location task must be defined at load.
import '@/services/tracker';
import { startSideEffects } from '@/services/side-effects';
import { actions, resolveLang, useApp } from '@/state/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts(fontFiles);
  const ready = useApp((s) => s.ready);
  const profile = useApp((s) => s.profile);
  const scheme = useColorScheme();
  const lang = resolveLang(profile);

  useEffect(() => {
    const stop = startSideEffects();
    actions.init();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') actions.refreshToday();
    });
    return () => {
      sub.remove();
      stop();
    };
  }, []);

  // Layout direction. "Follow the phone" leaves it to iOS, which mirrors a Hebrew phone
  // from the first launch. An explicit choice in Settings is applied on the next launch.
  useEffect(() => {
    if (!ready) return;
    if (profile.lang === 'system') {
      I18nManager.allowRTL(true);
      I18nManager.forceRTL(false);
    } else {
      I18nManager.allowRTL(profile.lang === 'he');
      I18nManager.forceRTL(profile.lang === 'he');
    }
  }, [ready, profile.lang]);

  useEffect(() => {
    if (fontsLoaded && ready) SplashScreen.hideAsync();
  }, [fontsLoaded, ready]);

  if (!fontsLoaded || !ready) return null;

  const dark = scheme !== 'light';
  const c = dark ? palettes.dark : palettes.light;
  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: c.background, card: c.background, text: c.text, primary: c.signal, border: c.hairline } };

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.background }}>
      <NavThemeProvider value={navTheme}>
        <ThemeProvider lang={lang}>
          <StatusBar style={dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="live" options={{ animation: 'none', gestureEnabled: false, presentation: 'fullScreenModal' }} />
            <Stack.Screen name="summary/[id]" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen
              name="session/[id]"
              options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }}
            />
            <Stack.Screen name="recipe/[id]" options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen
              name="settings"
              options={{ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } }}
            />
            <Stack.Screen name="progress" />
            <Stack.Screen name="milestone" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="strength" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
          </Stack>
        </ThemeProvider>
      </NavThemeProvider>
    </GestureHandlerRootView>
  );
}
