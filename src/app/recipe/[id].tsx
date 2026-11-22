import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Block, Header, IconButton, Label, Screen } from '@/design/components';
import { Figure, Txt, useTheme } from '@/design/theme';
import { space, type as typeScale } from '@/design/tokens';
import { RECIPES } from '@/fuel';
import { makeT, type StringKey } from '@/i18n';
import { useApp } from '@/state/store';

export default function RecipeScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const { id } = useLocalSearchParams<{ id: string }>();
  const saved = useApp((s) => s.savedRecipes);
  const recipe = [...RECIPES, ...saved].find((r) => r.id === id);

  if (!recipe) {
    return (
      <Screen>
        <Header title="" right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />} />
      </Screen>
    );
  }

  return (
    <Screen bottomInset={space.xxl}>
      <Header
        title={`${t(`slot_${recipe.slot}` as StringKey)} · ${t('minutes', { m: recipe.minutes })}${recipe.fromCoach ? ` · ${t('fromCoach')}` : ''}`}
        right={<IconButton icon="xmark" label={t('close')} onPress={() => router.back()} />}
      />
      <Txt variant="title">{recipe.title[lang]}</Txt>

      <Block style={{ marginTop: space.lg, gap: 4 }}>
        <Label>{t('whyThis')}</Label>
        <Txt>{recipe.why[lang]}</Txt>
      </Block>

      <Txt variant="heading" style={{ marginTop: space.xl, marginBottom: space.sm }}>
        {t('ingredients')}
      </Txt>
      {recipe.ingredients[lang].map((line) => (
        <View key={line} style={{ flexDirection: 'row', gap: space.md, paddingVertical: 6 }}>
          <View style={{ width: 4, marginTop: 8, height: 8, backgroundColor: c.text }} />
          <Txt style={{ flex: 1 }}>{line}</Txt>
        </View>
      ))}

      <Txt variant="heading" style={{ marginTop: space.xl, marginBottom: space.sm }}>
        {t('steps')}
      </Txt>
      {recipe.steps[lang].map((line, i) => (
        <View key={line} style={{ flexDirection: 'row', gap: space.md, paddingVertical: space.sm }}>
          <Figure size={typeScale.heading} color={c.muted} style={{ width: 28 }}>
            {i + 1}
          </Figure>
          <Txt style={{ flex: 1 }}>{line}</Txt>
        </View>
      ))}
      {recipe.fromCoach ? (
        <Txt variant="micro" muted style={{ marginTop: space.lg }}>
          {t('notMedical')}
        </Txt>
      ) : null}
    </Screen>
  );
}
