/**
 * Direction A, "Signal" — docs/directions/a.md.
 * One signal colour, held back everywhere so that it means exactly one thing: go.
 * Contrast ratios for every text pair are recorded in the direction brief.
 */

export interface Palette {
  background: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  muted: string;
  hairline: string;
  /** The signal colour as text or line. */
  signal: string;
  /** The signal colour as a fill. Text on it is always `onSignal`. */
  signalFill: string;
  onSignal: string;
  /** Neutral states. Moved and skipped are never alarming. */
  done: string;
  warn: string;
}

export const palettes: { dark: Palette; light: Palette } = {
  dark: {
    background: '#0E1014',
    surface: '#181B22',
    surfaceRaised: '#20242D',
    text: '#F2F4F7',
    muted: '#9AA3B2',
    hairline: '#2A2F3A',
    signal: '#6C8FFF',
    signalFill: '#2B50F0',
    onSignal: '#FFFFFF',
    done: '#9AA3B2',
    warn: '#E5A63A',
  },
  light: {
    background: '#F3F4F6',
    surface: '#FFFFFF',
    surfaceRaised: '#FFFFFF',
    text: '#0E1014',
    muted: '#5B6472',
    hairline: '#DFE2E7',
    signal: '#1F45E0',
    signalFill: '#2B50F0',
    onSignal: '#FFFFFF',
    done: '#5B6472',
    warn: '#8A5200',
  },
};

/** The live run screen has one fixed appearance and ignores the phone's theme. */
export const live = {
  background: '#2B50F0',
  text: '#FFFFFF',
  dim: 'rgba(255,255,255,0.16)',
  countdownBackground: '#0E1014',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

/** Squared blocks with a small radius; the start control is the only true circle. */
export const radius = { block: 8, control: 6 } as const;

export const fontFiles = {
  'ArchivoWide-ExtraBold': require('@/assets/fonts/ArchivoWide-ExtraBold.ttf'),
  'ArchivoWide-SemiBold': require('@/assets/fonts/ArchivoWide-SemiBold.ttf'),
  'Archivo-Regular': require('@/assets/fonts/Archivo-Regular.ttf'),
  'Archivo-Medium': require('@/assets/fonts/Archivo-Medium.ttf'),
  'Archivo-SemiBold': require('@/assets/fonts/Archivo-SemiBold.ttf'),
  'Heebo-Regular': require('@/assets/fonts/Heebo-Regular.ttf'),
  'Heebo-Medium': require('@/assets/fonts/Heebo-Medium.ttf'),
  'Heebo-ExtraBold': require('@/assets/fonts/Heebo-ExtraBold.ttf'),
} as const;

/** Figures always come from Archivo, in both languages. */
export const figureFont = { heavy: 'ArchivoWide-ExtraBold', medium: 'ArchivoWide-SemiBold' } as const;

export const textFonts = {
  en: { regular: 'Archivo-Regular', medium: 'Archivo-Medium', strong: 'Archivo-SemiBold', heading: 'ArchivoWide-ExtraBold' },
  he: { regular: 'Heebo-Regular', medium: 'Heebo-Medium', strong: 'Heebo-Medium', heading: 'Heebo-ExtraBold' },
} as const;

/** Quick springs, nothing lingers. */
export const motion = {
  quick: 180,
  base: 260,
  slow: 320,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
} as const;

/** The hero figure is at least four times its label. */
export const type = {
  hero: 96,
  display: 56,
  title: 28,
  heading: 20,
  body: 16,
  label: 13,
  micro: 11,
} as const;
