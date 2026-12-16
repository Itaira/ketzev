import React, { createContext, useContext, useMemo } from 'react';
import { Text as RNText, type TextProps, type TextStyle, useColorScheme } from 'react-native';

import type { Lang } from '@/domain/types';

import { figureFont, palettes, textFonts, type Palette, type as typeScale } from './tokens';

interface Theme {
  c: Palette;
  dark: boolean;
  lang: Lang;
  rtl: boolean;
  font: (typeof textFonts)[Lang];
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ lang, force, children }: { lang: Lang; force?: 'dark' | 'light'; children: React.ReactNode }) {
  const scheme = useColorScheme();
  const value = useMemo<Theme>(() => {
    // `force` pins a screen that sits on the dark hero to the dark palette in both themes.
    const dark = force ? force === 'dark' : scheme !== 'light';
    return { c: dark ? palettes.dark : palettes.light, dark, lang, rtl: lang === 'he', font: textFonts[lang] };
  }, [scheme, lang, force]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used inside ThemeProvider');
  return theme;
}

type Variant = 'title' | 'heading' | 'body' | 'bodyStrong' | 'label' | 'micro';

interface TxtProps extends TextProps {
  variant?: Variant;
  color?: string;
  muted?: boolean;
  center?: boolean;
}

/** Text in the app language. Follows the writing direction of that language. */
export function Txt({ variant = 'body', color, muted, center, style, ...rest }: TxtProps) {
  const { c, font, rtl } = useTheme();
  const base: Record<Variant, TextStyle> = {
    title: { fontFamily: font.heading, fontSize: typeScale.title, lineHeight: typeScale.title * 1.15 },
    heading: { fontFamily: font.strong, fontSize: typeScale.heading, lineHeight: typeScale.heading * 1.25 },
    body: { fontFamily: font.regular, fontSize: typeScale.body, lineHeight: typeScale.body * 1.45 },
    bodyStrong: { fontFamily: font.strong, fontSize: typeScale.body, lineHeight: typeScale.body * 1.45 },
    label: { fontFamily: font.medium, fontSize: typeScale.label, lineHeight: typeScale.label * 1.4 },
    micro: { fontFamily: font.medium, fontSize: typeScale.micro, lineHeight: typeScale.micro * 1.4, letterSpacing: 0.4 },
  };
  return (
    <RNText
      {...rest}
      style={[
        base[variant],
        { color: color ?? (muted ? c.muted : c.text), writingDirection: rtl ? 'rtl' : 'ltr', textAlign: center ? 'center' : 'auto' },
        style,
      ]}
    />
  );
}

interface FigureProps extends TextProps {
  size?: number;
  color?: string;
  weight?: 'heavy' | 'medium';
}

/**
 * A number: time, distance or pace. Always Archivo, always left to right,
 * always tabular so changing digits do not shift the layout.
 */
export function Figure({ size = typeScale.display, color, weight = 'heavy', style, ...rest }: FigureProps) {
  const { c } = useTheme();
  return (
    <RNText
      {...rest}
      allowFontScaling={false}
      style={[
        {
          fontFamily: figureFont[weight],
          fontSize: size,
          lineHeight: size * 1.02,
          color: color ?? c.text,
          writingDirection: 'ltr',
          fontVariant: ['tabular-nums'],
          letterSpacing: size >= 48 ? -1 : 0,
        },
        style,
      ]}
    />
  );
}
