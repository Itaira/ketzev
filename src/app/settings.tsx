import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, I18nManager, Share, Switch, TextInput, View } from 'react-native';

import { DEFAULT_MODEL } from '@/coach';
import { Block, Button, Chip, Header, IconButton, Label, Row, Screen } from '@/design/components';
import { Txt, useTheme } from '@/design/theme';
import { radius, space, type as typeScale } from '@/design/tokens';
import type { FoodTag, Profile } from '@/domain/types';
import { fmtGoal, makeT, type StringKey } from '@/i18n';
import { chooseCalendar, removeCalendarEvents } from '@/services/calendar';
import { requestReminders } from '@/services/reminders';
import { actions, useApp } from '@/state/store';

const TAGS: FoodTag[] = ['vegetarian', 'vegan', 'dairyFree', 'glutenFree'];
const GOALS = [3300, 3600, 3900, 4200];

export default function SettingsScreen() {
  const { c, lang, font } = useTheme();
  const t = makeT(lang);
  const profile = useApp((s) => s.profile);
  const goal = useApp((s) => s.goal);
  const settings = useApp((s) => s.settings);
  const hasKey = useApp((s) => s.hasKey);
  const today = useApp((s) => s.today);
  const [key, setKey] = useState('');
  const [model, setModel] = useState(settings.model ?? DEFAULT_MODEL);

  const input = {
    minHeight: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    backgroundColor: c.surface,
    color: c.text,
    fontFamily: font.regular,
    fontSize: typeScale.body,
  } as const;

  const setLang = (value: Profile['lang']) => {
    actions.setProfile({ lang: value });
    const wantRTL = value === 'he' || (value === 'system' && I18nManager.isRTL);
    if (value !== 'system' && wantRTL !== I18nManager.isRTL) Alert.alert(t('language'), t('restartNote'));
  };

  const number = (label: string, value: number, field: 'heightCm' | 'weightKg') => (
    <View style={{ flex: 1, gap: 6 }}>
      <Label>{label}</Label>
      <TextInput
        defaultValue={String(value)}
        keyboardType="number-pad"
        onEndEditing={(e) => {
          const n = Number(e.nativeEvent.text);
          if (n > 0 && n < 300) actions.setProfile({ [field]: n });
        }}
        style={[input, { fontFamily: 'ArchivoWide-SemiBold' }]}
      />
    </View>
  );

  return (
    <Screen bottomInset={space.xxl}>
      <Header title={t('settings')} right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />} />

      <Txt variant="heading">{t('geminiKey')}</Txt>
      <Txt variant="label" muted style={{ marginTop: 4, marginBottom: space.md }}>
        {t('geminiKeyHint')}
      </Txt>
      {hasKey ? (
        <Row>
          <Txt style={{ flex: 1 }}>{`${t('keySaved')} · ••••••••`}</Txt>
          <Button label={t('removeKey')} onPress={() => actions.removeApiKey()} />
        </Row>
      ) : (
        <Row>
          <TextInput
            value={key}
            onChangeText={setKey}
            placeholder="AIza…"
            placeholderTextColor={c.muted}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            style={[input, { flex: 1 }]}
          />
          <Button
            label={t('save')}
            kind="solid"
            disabled={key.trim().length < 20}
            onPress={async () => {
              await actions.setApiKey(key);
              setKey('');
            }}
          />
        </Row>
      )}
      <Block style={{ marginTop: space.md }}>
        <Txt variant="label" muted>
          {t('coachNote')}
        </Txt>
      </Block>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        <Txt style={{ flex: 1 }}>{t('shareBody')}</Txt>
        <Switch value={profile.shareBodyWithCoach} onValueChange={(v) => actions.setProfile({ shareBodyWithCoach: v })} trackColor={{ true: c.signalFill }} />
      </Row>
      <View style={{ marginTop: space.md, gap: 6 }}>
        <Label>{t('model')}</Label>
        <TextInput
          value={model}
          onChangeText={setModel}
          autoCapitalize="none"
          autoCorrect={false}
          onEndEditing={() => actions.setSettings({ model: model.trim() || null })}
          style={input}
        />
      </View>

      <Txt variant="heading" style={{ marginTop: space.xxl, marginBottom: space.md }}>
        {t('language')}
      </Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        <Chip label={t('langSystem')} selected={profile.lang === 'system'} onPress={() => setLang('system')} />
        <Chip label={t('langEn')} selected={profile.lang === 'en'} onPress={() => setLang('en')} />
        <Chip label={t('langHe')} selected={profile.lang === 'he'} onPress={() => setLang('he')} />
      </Row>

      <Txt variant="heading" style={{ marginTop: space.xxl, marginBottom: space.md }}>
        {t('profile')}
      </Txt>
      <Row>
        {number(t('height'), profile.heightCm, 'heightCm')}
        {number(t('weight'), profile.weightKg, 'weightKg')}
      </Row>
      <View style={{ marginTop: space.md, gap: 6 }}>
        <Label>{t('startTime')}</Label>
        <TextInput
          defaultValue={profile.startTime}
          keyboardType="numbers-and-punctuation"
          onEndEditing={(e) => {
            const v = e.nativeEvent.text.trim();
            if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(v)) actions.setProfile({ startTime: v.padStart(5, '0') });
          }}
          style={[input, { fontFamily: 'ArchivoWide-SemiBold' }]}
        />
      </View>
      <Row style={{ flexWrap: 'wrap', marginTop: space.md }}>
        {TAGS.map((tag) => {
          const on = profile.foodPrefs.includes(tag);
          return (
            <Chip
              key={tag}
              label={t(`tag_${tag}` as StringKey)}
              selected={on}
              onPress={() => actions.setProfile({ foodPrefs: on ? profile.foodPrefs.filter((x) => x !== tag) : [...profile.foodPrefs, tag] })}
            />
          );
        })}
      </Row>

      <Row style={{ marginTop: space.xxl, justifyContent: 'space-between' }}>
        <Txt style={{ flex: 1 }}>{t('calendar')}</Txt>
        <Switch
          value={settings.calendarEnabled}
          trackColor={{ true: c.signalFill }}
          onValueChange={async (on) => {
            if (on) {
              const picked = await chooseCalendar();
              if (picked) actions.setSettings({ calendarEnabled: true, calendarId: picked.id });
            } else {
              if (settings.calendarId) await removeCalendarEvents(settings.calendarId, today);
              actions.setSettings({ calendarEnabled: false, calendarId: null });
            }
          }}
        />
      </Row>
      <Row style={{ marginTop: space.md, justifyContent: 'space-between' }}>
        <Txt style={{ flex: 1 }}>{t('reminders')}</Txt>
        <Switch
          value={settings.remindersEnabled}
          trackColor={{ true: c.signalFill }}
          onValueChange={async (on) => {
            if (on && !(await requestReminders())) return;
            actions.setSettings({ remindersEnabled: on });
          }}
        />
      </Row>

      <Txt variant="heading" style={{ marginTop: space.xxl, marginBottom: space.md }}>
        {t('goalTime')}
      </Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        {GOALS.map((sec) => (
          <Chip
            key={sec}
            label={fmtGoal(sec)}
            selected={goal.targetSeconds === sec}
            onPress={() => {
              const result = actions.applyPlanAction({ type: 'setGoalTime', targetSeconds: sec });
              if (!result.ok) Alert.alert(t('blocked'), result.reason);
            }}
          />
        ))}
      </Row>

      <View style={{ marginTop: space.xxl, gap: space.md }}>
        <Button label={t('exportData')} icon="square.and.arrow.up" onPress={() => Share.share({ message: actions.exportJson() })} />
        <Button
          label={t('resetApp')}
          onPress={() =>
            Alert.alert(t('resetApp'), t('resetConfirm'), [
              { text: t('cancel'), style: 'cancel' },
              {
                text: t('resetApp'),
                style: 'destructive',
                onPress: async () => {
                  await actions.reset();
                  router.replace('/onboarding');
                },
              },
            ])
          }
        />
        <Txt variant="micro" muted>
          {t('obDisclaimer')}
        </Txt>
      </View>
    </Screen>
  );
}
