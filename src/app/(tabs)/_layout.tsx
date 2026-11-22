import { Redirect } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';

import { useTheme } from '@/design/theme';
import { makeT } from '@/i18n';
import { useApp } from '@/state/store';

export default function TabsLayout() {
  const { c, lang } = useTheme();
  const onboarded = useApp((s) => s.settings.onboarded && !!s.plan);
  const t = makeT(lang);

  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <NativeTabs tintColor={c.signal} backgroundColor={c.background}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('tabPlan')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'calendar', selected: 'calendar' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="run">
        <NativeTabs.Trigger.Label>{t('tabRun')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'figure.run', selected: 'figure.run' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="fuel">
        <NativeTabs.Trigger.Label>{t('tabFuel')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'fork.knife', selected: 'fork.knife' }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="coach">
        <NativeTabs.Trigger.Label>{t('tabCoach')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'text.bubble', selected: 'text.bubble.fill' }} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
