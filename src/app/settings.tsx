import { router } from 'expo-router';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useState } from 'react';
import { ActionSheetIOS, Alert, ScrollView, Share, Switch, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { chosenModel, DEFAULT_MODEL, testKey } from '@/coach';
import { GlassSheet, Press, SheetCloseButton } from '@/design/glass';
import { Txt, useTheme } from '@/design/theme';
import { glass, space, type as typeScale } from '@/design/tokens';
import type { FoodTag } from '@/domain/types';
import { fmtGoal, makeT, type StringKey } from '@/i18n';
import { chooseCalendar, removeCalendarEvents } from '@/services/calendar';
import { applyLanguage } from '@/services/language';
import { requestReminders } from '@/services/reminders';
import { actions, useApp } from '@/state/store';

const TAGS: FoodTag[] = ['vegetarian', 'vegan', 'dairyFree', 'glutenFree'];
const GOALS = [3300, 3600, 3900, 4200];

/** Icon tile colours, one per kind of setting, as in iOS Settings. */
const TILE = {
  blue: '#2B50F0',
  indigo: '#5856D6',
  orange: '#FF9500',
  red: '#FF3B30',
  green: '#34C759',
  teal: '#30B0C7',
  gray: '#8E8E93',
  purple: '#AF52DE',
} as const;

/**
 * Settings, laid out like iOS Settings: grouped sections with a title above and a
 * note below, rows with a coloured icon tile, the value or control at the trailing edge.
 */
export default function SettingsScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const profile = useApp((s) => s.profile);
  const goal = useApp((s) => s.goal);
  const settings = useApp((s) => s.settings);
  const hasKey = useApp((s) => s.hasKey);
  const today = useApp((s) => s.today);
  const [key, setKey] = useState('');
  const [model, setModel] = useState(chosenModel(settings.model));
  const [keyCheck, setKeyCheck] = useState<{ busy: boolean; ok?: boolean; message?: string }>({ busy: false });

  const choose = (title: string, options: { label: string; run: () => void }[]) =>
    ActionSheetIOS.showActionSheetWithOptions({ title, options: [...options.map((o) => o.label), t('cancel')], cancelButtonIndex: options.length }, (i) => {
      if (i < options.length) options[i].run();
    });

  const runKeyTest = async () => {
    setKeyCheck({ busy: true });
    const stored = await actions.readApiKey();
    const result = await testKey({ apiKey: stored ?? '', model: chosenModel(settings.model), lang });
    setKeyCheck(result.ok ? { busy: false, ok: true, message: t('keyWorks') } : { busy: false, ok: false, message: result.message });
  };

  return (
    <GlassSheet>
      <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 2, paddingHorizontal: 14, paddingBottom: insets.bottom + space.xxl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, marginBottom: space.md }}>
          <Txt variant="title" style={{ fontSize: 32, lineHeight: 38 }}>
            {t('settings')}
          </Txt>
          <SheetCloseButton label={t('close')} />
        </View>

        <Section title={t('secGeneral')}>
          <SettingRow
            icon="globe"
            tile={TILE.blue}
            label={`${t('language')} · שפה`}
            value={lang === 'he' ? 'עברית' : 'English'}
            onPress={() =>
              choose(t('language'), [
                { label: 'English', run: () => applyLanguage('en') },
                { label: 'עברית', run: () => applyLanguage('he') },
              ])
            }
            last
          />
        </Section>

        <Section title={t('secTraining')} footer={t('trainingFooter')}>
          <SettingRow
            icon="flag.checkered"
            tile={TILE.orange}
            label={t('goalShort')}
            value={fmtGoal(goal.targetSeconds)}
            onPress={() =>
              choose(
                t('goalTime'),
                GOALS.map((sec) => ({
                  label: fmtGoal(sec),
                  run: () => {
                    const result = actions.applyPlanAction({ type: 'setGoalTime', targetSeconds: sec });
                    if (!result.ok) Alert.alert(t('blocked'), result.reason);
                  },
                })),
              )
            }
          />
          <SettingRow icon="clock" tile={TILE.indigo} label={t('startTime')}>
            <Field
              defaultValue={profile.startTime}
              keyboardType="numbers-and-punctuation"
              onEndEditing={(e) => {
                const v = e.nativeEvent.text.trim();
                if (/^([01]?\d|2[0-3]):[0-5]\d$/.test(v)) actions.setProfile({ startTime: v.padStart(5, '0') });
              }}
            />
          </SettingRow>
          <SettingRow icon="calendar" tile={TILE.red} label={t('calendarShort')}>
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
          </SettingRow>
          <SettingRow icon="bell.badge" tile={TILE.red} label={t('reminders')} last>
            <Switch
              value={settings.remindersEnabled}
              trackColor={{ true: c.signalFill }}
              onValueChange={async (on) => {
                if (on && !(await requestReminders())) return;
                actions.setSettings({ remindersEnabled: on });
              }}
            />
          </SettingRow>
        </Section>

        <Section title={t('profile')}>
          <SettingRow icon="ruler" tile={TILE.green} label={t('heightShort')}>
            <Field
              defaultValue={String(profile.heightCm)}
              keyboardType="number-pad"
              suffix="cm"
              onEndEditing={(e) => {
                const n = Number(e.nativeEvent.text);
                if (n > 0 && n < 300) actions.setProfile({ heightCm: n });
              }}
            />
          </SettingRow>
          <SettingRow icon="scalemass" tile={TILE.green} label={t('weightShort')}>
            <Field
              defaultValue={String(profile.weightKg)}
              keyboardType="number-pad"
              suffix="kg"
              onEndEditing={(e) => {
                const n = Number(e.nativeEvent.text);
                if (n > 0 && n < 300) actions.setProfile({ weightKg: n });
              }}
            />
          </SettingRow>
          <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Tile icon="fork.knife" color={TILE.orange} />
              <Txt variant="body">{t('foodPrefs')}</Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginStart: 42 }}>
              {TAGS.map((tag) => {
                const on = profile.foodPrefs.includes(tag);
                return (
                  <Press key={tag} onPress={() => actions.setProfile({ foodPrefs: on ? profile.foodPrefs.filter((x) => x !== tag) : [...profile.foodPrefs, tag] })}>
                    <View style={{ height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center', backgroundColor: on ? c.signalFill : c.surfaceRaised }}>
                      <Txt variant="label" color={on ? c.onSignal : c.text}>
                        {t(`tag_${tag}` as StringKey)}
                      </Txt>
                    </View>
                  </Press>
                );
              })}
            </View>
          </View>
        </Section>

        <Section title={t('tabCoach')} footer={t('coachNote')}>
          {hasKey ? (
            <>
              <SettingRow icon="key" tile={TILE.gray} label={t('apiKeyShort')} value={`${t('keySaved')} · ••••`} />
              <SettingRow icon="checkmark.seal" tile={TILE.green} label={keyCheck.busy ? t('testingKey') : t('testKey')} onPress={keyCheck.busy ? undefined : runKeyTest} accent />
              {keyCheck.message ? (
                <View style={{ paddingStart: 58, paddingEnd: 16, paddingBottom: 10, marginTop: -4 }}>
                  <Txt variant="label" color={keyCheck.ok ? c.signal : c.warn} selectable>
                    {keyCheck.message}
                  </Txt>
                </View>
              ) : null}
            </>
          ) : (
            <SettingRow icon="key" tile={TILE.gray} label={t('apiKeyShort')}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, justifyContent: 'flex-end' }}>
                <Field value={key} onChangeText={setKey} placeholder="AIza…" secureTextEntry wide />
                <Press onPress={key.trim().length >= 20 ? async () => (await actions.setApiKey(key), setKey('')) : undefined} disabled={key.trim().length < 20}>
                  <Txt variant="bodyStrong" color={c.signal}>
                    {t('save')}
                  </Txt>
                </Press>
              </View>
            </SettingRow>
          )}
          <SettingRow icon="cpu" tile={TILE.purple} label={t('model')}>
            <Field value={model} onChangeText={setModel} onEndEditing={() => actions.setSettings({ model: model.trim() && model.trim() !== DEFAULT_MODEL ? model.trim() : null })} wide />
          </SettingRow>
          <SettingRow icon="person.2" tile={TILE.teal} label={t('shareBodyShort')} last={!hasKey}>
            <Switch value={profile.shareBodyWithCoach} onValueChange={(v) => actions.setProfile({ shareBodyWithCoach: v })} trackColor={{ true: c.signalFill }} />
          </SettingRow>
          {hasKey ? (
            <SettingRow
              icon="trash"
              tile={TILE.red}
              label={t('removeKey')}
              destructive
              onPress={() => {
                setKeyCheck({ busy: false });
                actions.removeApiKey();
              }}
              last
            />
          ) : null}
        </Section>

        <Section title={t('secData')} footer={t('obDisclaimer')}>
          <SettingRow icon="square.and.arrow.up" tile={TILE.blue} label={t('exportData')} onPress={() => Share.share({ message: actions.exportJson() })} chevron />
          <SettingRow
            icon="arrow.counterclockwise"
            tile={TILE.red}
            label={t('resetApp')}
            destructive
            last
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
        </Section>
      </ScrollView>
    </GlassSheet>
  );
}

function Section({ title, footer, children }: { title: string; footer?: string; children: React.ReactNode }) {
  const { c, dark } = useTheme();
  return (
    <View style={{ marginTop: space.xl }}>
      <Txt variant="label" muted style={{ paddingHorizontal: 16, marginBottom: 6, fontWeight: '600' }}>
        {title}
      </Txt>
      <View style={{ borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: dark ? glass.inset.dark : 'rgba(255,255,255,0.6)', borderWidth: 1, borderColor: dark ? c.hairline : 'rgba(255,255,255,0.7)' }}>
        {children}
      </View>
      {footer ? (
        <Txt variant="label" muted style={{ paddingHorizontal: 16, marginTop: 6, lineHeight: 18 }}>
          {footer}
        </Txt>
      ) : null}
    </View>
  );
}

function Tile({ icon, color }: { icon: SFSymbol; color: string }) {
  return (
    <View style={{ width: 30, height: 30, borderRadius: 8, borderCurve: 'continuous', backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <SymbolView name={icon} size={16} tintColor="#FFFFFF" />
    </View>
  );
}

/** One row: icon tile, label, and the value, a control, or a chevron at the trailing edge. */
function SettingRow({
  icon,
  tile,
  label,
  value,
  onPress,
  children,
  last,
  destructive,
  accent,
  chevron,
}: {
  icon: SFSymbol;
  tile: string;
  label: string;
  value?: string;
  onPress?: () => void;
  children?: React.ReactNode;
  last?: boolean;
  destructive?: boolean;
  accent?: boolean;
  chevron?: boolean;
}) {
  const { c } = useTheme();
  const row = (
    <View style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', paddingStart: 16 }}>
      <Tile icon={icon} color={tile} />
      <View style={{ flex: 1, minHeight: 50, marginStart: 12, paddingEnd: 16, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: last ? 0 : 1, borderColor: c.hairline }}>
        <Txt variant="body" color={destructive ? '#FF3B30' : accent ? c.signal : c.text} numberOfLines={1} style={{ flexShrink: 1 }}>
          {label}
        </Txt>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 }}>
          {children}
          {value ? (
            <Txt variant="body" muted numberOfLines={1}>
              {value}
            </Txt>
          ) : null}
          {(onPress && value) || chevron ? <SymbolView name="chevron.forward" size={13} weight="semibold" tintColor={c.muted} /> : null}
        </View>
      </View>
    </View>
  );
  return onPress ? <Press onPress={onPress}>{row}</Press> : row;
}

/** A text field that sits at the trailing edge of a row, like iOS Settings. */
function Field({ suffix, wide, style, ...rest }: TextInputProps & { suffix?: string; wide?: boolean }) {
  const { c, font, rtl } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 }}>
      <TextInput
        {...rest}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={c.muted}
        style={[{ minWidth: wide ? 120 : 56, maxWidth: wide ? 190 : 90, textAlign: rtl ? 'left' : 'right', color: c.muted, fontFamily: font.regular, fontSize: typeScale.body, paddingVertical: 12 }, style]}
      />
      {suffix ? (
        <Txt variant="body" muted>
          {suffix}
        </Txt>
      ) : null}
    </View>
  );
}
