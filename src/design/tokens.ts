/**
 * Third pass, "Sky" with a map — docs/design-system.md and docs/directions/glass.md.
 * Flat, quiet Liquid Glass: white glass in light mode, dark grey glass in dark mode,
 * cobalt for the one primary action, the runner's own map behind the top of the
 * main screens. The effort ramp stays: colour is information.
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
    background: '#0B0C10',
    // Dark grey glass. On the plain ground it reads as a soft panel; over the map it blurs.
    surface: 'rgba(40,42,48,0.62)',
    surfaceRaised: 'rgba(255,255,255,0.07)',
    text: '#F3F4F6',
    muted: '#9CA3AF',
    hairline: 'rgba(255,255,255,0.08)',
    signal: '#7B9BFF',
    signalFill: '#2B50F0',
    onSignal: '#FFFFFF',
    done: '#9CA3AF',
    warn: '#E5A63A',
  },
  light: {
    background: '#F4F6FA',
    // White glass.
    surface: 'rgba(255,255,255,0.72)',
    surfaceRaised: 'rgba(15,23,42,0.045)',
    text: '#0B1220',
    muted: '#5B6475',
    hairline: 'rgba(15,23,42,0.08)',
    signal: '#2B50F0',
    signalFill: '#2B50F0',
    onSignal: '#FFFFFF',
    done: '#5B6475',
    warn: '#8A5200',
  },
};

/**
 * Glass details shared by cards, pills and sheets. `edge` is the 1 pt rim that
 * makes a translucent panel read as glass; `pill` is the tinted primary action.
 */
export const glass = {
  edge: { light: 'rgba(255,255,255,0.92)', dark: 'rgba(255,255,255,0.08)' },
  sheet: { light: 'rgba(255,255,255,0.56)', dark: 'rgba(30,32,38,0.52)' },
  sheetRim: { light: 'rgba(255,255,255,0.7)', dark: 'rgba(255,255,255,0.14)' },
  /** Lighter glass sitting on glass: stepper pills and rows inside a sheet. */
  inset: { light: 'rgba(255,255,255,0.5)', dark: 'rgba(255,255,255,0.09)' },
  /** Tinted glass for the primary pill. Stronger in light mode, where pale glass would wash out white text. */
  pill: 'rgba(43,80,240,0.62)',
  pillLight: 'rgba(43,80,240,0.86)',
  pillEdge: 'rgba(255,255,255,0.16)',
} as const;

/**
 * Over the map. Light mode uses Apple's dark map (charcoal land, blue water);
 * dark mode tints it navy. Text and glass over it are light in both.
 */
export const overMap = {
  text: '#F3F4F6',
  sub: 'rgba(243,244,246,0.72)',
  accent: '#9DB4FF',
  card: 'rgba(255,255,255,0.07)',
  cardEdge: 'rgba(255,255,255,0.12)',
  route: { light: '#6F8EFF', dark: '#A9BEFF' },
  /** Laid over the dark map in dark mode to turn it navy. */
  navy: 'rgba(16,32,110,0.42)',
  /** The colour above the map: what overscroll reveals, and what the map's top edge fades into. */
  top: { light: '#181B22', dark: '#0B1435' },
  /** Before there is a map to show: the same tones, drawn flat. */
  fallback: { light: ['#262B35', '#1E2D4A'], dark: ['#0F1C4D', '#0A1538'] },
} as const;

/** The live run screen has one fixed appearance and ignores the phone's theme. */
export const live = {
  background: '#2B50F0',
  text: '#FFFFFF',
  dim: 'rgba(255,255,255,0.16)',
  countdownBackground: '#0E1014',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

/** Soft glass cards; primary actions are full pills. */
export const radius = { block: 24, control: 14, pill: 27, sheet: 40, hero: 32 } as const;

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

/** Figures always come from Archivo, in both languages: semibold, normal width (the owner asked for bold, not wide). */
export const figureFont = { heavy: 'Archivo-SemiBold', medium: 'Archivo-Medium' } as const;

export const textFonts = {
  en: { regular: 'Archivo-Regular', medium: 'Archivo-Medium', strong: 'Archivo-SemiBold', heading: 'Archivo-SemiBold' },
  he: { regular: 'Heebo-Regular', medium: 'Heebo-Medium', strong: 'Heebo-Medium', heading: 'Heebo-ExtraBold' },
} as const;

/** Quiet motion: eased, no overshoot. Pressed controls dim rather than bounce. */
export const motion = {
  quick: 180,
  base: 260,
  slow: 320,
  /** Critically damped: settles without overshoot. */
  spring: { damping: 30, stiffness: 260, mass: 1 },
  pressedOpacity: 0.6,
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

/**
 * Effort ramp, cool to hot. Colour here is information: the same hue means the
 * same effort in the session graph, the live pace gauge, the splits and the charts.
 */
export const zoneColor = {
  veryEasy: '#3F6BFF',
  easy: '#4C8DFF',
  steady: '#2EC4F1',
  tempo: '#FFB020',
  goal: '#FF7A45',
  fiveK: '#FF4D5E',
  timed: '#FFD23F',
} as const;

/** How tall a segment draws in the session graph, 0–1. */
export const zoneHeight = {
  veryEasy: 0.3,
  easy: 0.4,
  steady: 0.56,
  tempo: 0.74,
  goal: 0.84,
  fiveK: 0.96,
  timed: 1,
} as const;

/** Phase identity, used on the plan skyline and the journey. */
export const phaseColor = { 1: '#4C8DFF', 2: '#2EC4F1', 3: '#FFB020', 4: '#FF7A45', 5: '#9AA3B2' } as const;

/** The header band (see TrackField): charcoal-navy, white text, the same in both themes. */
export const hero = {
  ink: '#1C2230',
  inkSoft: '#232A3A',
  text: '#F4F6FB',
  muted: 'rgba(244,246,251,0.66)',
  faint: 'rgba(244,246,251,0.14)',
  cobalt: '#2B50F0',
  electric: '#7B9BFF',
} as const;

export const ease = {
  /** Durations in ms. Entrances fade up a few points, staggered by `stagger`. */
  stagger: 50,
  enter: 420,
  draw: 1100,
  roll: { damping: 26, stiffness: 160, mass: 1 },
} as const;
