import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/tabs';

import { GlassTabBar } from '@/design/tab-bar';
import { useTheme } from '@/design/theme';
import { makeT } from '@/i18n';
import { useApp } from '@/state/store';

/**
 * Five tabs under a small custom glass capsule (src/design/tab-bar.tsx). The system
 * tab bar was replaced on 2026-12-06 because the owner found it too bulky.
 */
export default function TabsLayout() {
  const { c, lang } = useTheme();
  const onboarded = useApp((s) => s.settings.onboarded && !!s.plan);
  const t = makeT(lang);

  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs tabBar={(props) => <GlassTabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background } }}>
      <Tabs.Screen name="index" options={{ title: t('tabToday') }} />
      <Tabs.Screen name="plan" options={{ title: t('tabPlan') }} />
      <Tabs.Screen name="run" options={{ title: t('tabRun') }} />
      <Tabs.Screen name="fuel" options={{ title: t('tabFuel') }} />
      <Tabs.Screen name="coach" options={{ title: t('tabCoach') }} />
    </Tabs>
  );
}
