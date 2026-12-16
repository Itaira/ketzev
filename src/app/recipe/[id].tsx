import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, FadeInDown, interpolate, useAnimatedRef, useAnimatedStyle, useReducedMotion, useScrollOffset } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Block, Label } from '@/design/components';
import { GlassSheet, SheetCloseButton } from '@/design/glass';
import { Figure, Txt, useTheme } from '@/design/theme';
import { ease, hero, space, type as typeScale, zoneColor } from '@/design/tokens';
import { RECIPES } from '@/fuel';
import { RECIPE_PHOTOS } from '@/fuel/photos';
import { makeT, type StringKey } from '@/i18n';
import { useApp } from '@/state/store';

export default function RecipeScreen() {
  const { c, lang } = useTheme();
  const t = makeT(lang);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const { id } = useLocalSearchParams<{ id: string }>();
  const saved = useApp((s) => s.savedRecipes);
  const recipe = [...RECIPES, ...saved].find((r) => r.id === id);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  // Tap a step to mark it done while cooking.
  const [doneSteps, setDoneSteps] = useState<number[]>([]);

  const photoHeight = Math.round(width * 0.86);
  // The photo stretches when pulled down and drifts slower than the page when pushed up.
  const photoStyle = useAnimatedStyle(() => {
    const y = offset.get();
    return {
      transform: [
        { translateY: interpolate(y, [-200, 0, photoHeight], [-100, 0, photoHeight * 0.4], Extrapolation.CLAMP) },
        { scale: interpolate(y, [-200, 0], [1.5, 1], Extrapolation.CLAMP) },
      ],
    };
  });

  if (!recipe) {
    return <View style={{ flex: 1, backgroundColor: c.background }} />;
  }
  const photo = RECIPE_PHOTOS[recipe.id];

  return (
    <GlassSheet>
      <StatusBar style="light" />
      <Animated.ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}>
        <View style={{ height: photoHeight, backgroundColor: hero.inkSoft, overflow: 'hidden', marginHorizontal: 10, borderRadius: 40, borderCurve: 'continuous' }}>
          <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, photoStyle]}>
            {photo ? <Image source={photo} style={{ flex: 1 }} contentFit="cover" transition={250} /> : null}
          </Animated.View>
          <LinearGradient colors={['rgba(5,7,13,0.5)', 'rgba(5,7,13,0)', 'rgba(5,7,13,0.9)']} locations={[0, 0.35, 1]} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          <View style={{ flex: 1, padding: space.xl, justifyContent: 'flex-end', gap: 6 }}>
            <Txt variant="micro" color={zoneColor.tempo} style={{ fontWeight: '600' }}>
              {`${t(`slot_${recipe.slot}` as StringKey)}${recipe.fromCoach ? ` · ${t('fromCoach')}` : ''}`}
            </Txt>
            <Txt color={hero.text} variant="title" style={{ fontSize: 34, lineHeight: 40 }}>
              {recipe.title[lang]}
            </Txt>
          </View>
        </View>

        <View style={{ paddingHorizontal: space.lg, marginTop: space.lg, gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Block style={{ flex: 1, padding: space.md, alignItems: 'center', gap: 2 }}>
              <Figure size={26}>{recipe.minutes}</Figure>
              <Txt variant="micro" muted>
                {t('minShort')}
              </Txt>
            </Block>
            <Block style={{ flex: 1, padding: space.md, alignItems: 'center', gap: 2 }}>
              <Figure size={26}>{recipe.ingredients[lang].length}</Figure>
              <Txt variant="micro" muted>
                {t('ingredients')}
              </Txt>
            </Block>
            <Block style={{ flex: 1, padding: space.md, alignItems: 'center', gap: 2 }}>
              <Figure size={26}>{recipe.steps[lang].length}</Figure>
              <Txt variant="micro" muted>
                {t('steps')}
              </Txt>
            </Block>
          </View>

          <Block style={{ gap: 4 }}>
            <Label>{t('whyThis')}</Label>
            <Txt>{recipe.why[lang]}</Txt>
          </Block>

          <Block style={{ gap: space.sm }}>
            <Label>{t('ingredients')}</Label>
            {recipe.ingredients[lang].map((line, i) => (
              <Animated.View key={line} entering={reduce ? undefined : FadeInDown.delay(150 + i * 40).duration(ease.enter)} style={{ flexDirection: 'row', gap: space.md, paddingVertical: 4 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 9, backgroundColor: zoneColor.tempo }} />
                <Txt style={{ flex: 1 }}>{line}</Txt>
              </Animated.View>
            ))}
          </Block>

          <Label>{t('steps')}</Label>
          {recipe.steps[lang].map((line, i) => {
            const done = doneSteps.includes(i);
            return (
              <Pressable
                key={line}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: done }}
                onPress={() => setDoneSteps(done ? doneSteps.filter((x) => x !== i) : [...doneSteps, i])}>
                <Block style={{ flexDirection: 'row', gap: space.md, opacity: done ? 0.45 : 1 }}>
                  <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.signalFill : c.surfaceRaised }}>
                    {done ? (
                      <SymbolView name="checkmark" size={14} tintColor="#FFFFFF" />
                    ) : (
                      <Figure size={typeScale.body} color={c.text}>
                        {i + 1}
                      </Figure>
                    )}
                  </View>
                  <Txt style={{ flex: 1, textDecorationLine: done ? 'line-through' : 'none' }}>{line}</Txt>
                </Block>
              </Pressable>
            );
          })}

          {recipe.fromCoach ? (
            <Txt variant="micro" muted>
              {t('notMedical')}
            </Txt>
          ) : null}
        </View>
      </Animated.ScrollView>

      <View style={{ position: 'absolute', top: 30, end: 24 }}>
        <SheetCloseButton label={t('close')} />
      </View>
    </GlassSheet>
  );
}
