import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Block, Button, Chip, Divider, Header, Label, Screen } from '@/design/components';
import { Figure, Txt, useTheme } from '@/design/theme';
import { space, type as typeScale } from '@/design/tokens';
import type { RecipeSlot } from '@/domain/types';
import { fuelFor, recipesFor } from '@/fuel';
import { makeT, type StringKey } from '@/i18n';
import { useToday } from '@/state/selectors';
import { useApp } from '@/state/store';

const ALL_SLOTS: RecipeSlot[] = ['preRun', 'recovery', 'breakfast', 'restDay', 'quick'];

export default function FuelScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const view = useToday();
  const profile = useApp((s) => s.profile);
  const saved = useApp((s) => s.savedRecipes);

  const advice = useMemo(
    () =>
      view
        ? fuelFor({
            today: view.main && view.main.status !== 'skipped' ? view.main : null,
            tomorrow: view.tomorrow,
            profile,
            zones: view.zones,
            lang,
          })
        : null,
    [view, profile, lang],
  );
  const [slot, setSlot] = useState<RecipeSlot | null>(null);
  const active = slot ?? advice?.slots[0] ?? 'preRun';
  const recipes = recipesFor(active, profile.foodPrefs, saved);
  const order = advice ? [...advice.slots, ...ALL_SLOTS.filter((s) => !advice.slots.includes(s))] : ALL_SLOTS;

  return (
    <Screen>
      <Header title={t('tabFuel')} />

      {advice ? (
        <Block style={{ gap: space.md }}>
          <Label>{t('fuelToday')}</Label>
          <Txt variant="title">{advice.title}</Txt>
          {advice.lines.map((line) => (
            <View key={line} style={{ flexDirection: 'row', gap: space.md }}>
              <View style={{ width: 4, marginTop: 8, height: 8, backgroundColor: c.text }} />
              <Txt style={{ flex: 1 }}>{line}</Txt>
            </View>
          ))}
          <Txt variant="micro" muted>
            {t('notMedical')}
          </Txt>
        </Block>
      ) : null}

      <Txt variant="heading" style={{ marginTop: space.xl, marginBottom: space.md }}>
        {t('recipes')}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {order.map((s) => (
          <Chip key={s} label={t(`slot_${s}` as StringKey)} selected={s === active} onPress={() => setSlot(s)} />
        ))}
      </View>

      <View style={{ marginTop: space.md }}>
        {recipes.map((r, i) => (
          <View key={r.id}>
            {i > 0 ? <Divider /> : null}
            <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${r.id}`)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.lg, gap: space.md }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="heading">{r.title[lang]}</Txt>
                  <Txt variant="label" muted numberOfLines={2}>
                    {r.why[lang]}
                  </Txt>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Figure size={typeScale.heading}>{r.minutes}</Figure>
                  <Txt variant="micro" muted>
                    {t('minShort')}
                  </Txt>
                </View>
              </View>
            </Pressable>
          </View>
        ))}
      </View>

      <Button label={t('moreIdeas')} icon="text.bubble" onPress={() => router.push('/coach')} style={{ marginTop: space.lg }} />
    </Screen>
  );
}
