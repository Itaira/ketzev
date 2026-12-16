import type {
  FuelAdvice,
  Lang,
  PaceRange,
  PaceZones,
  Profile,
  RecipeSlot,
  ScheduledSession,
  SessionTemplate,
  Zone,
} from '@/domain/types';

const mid = (r: PaceRange) => (r.fast + r.slow) / 2;

function zonePace(zone: Zone, zones: PaceZones): number {
  switch (zone) {
    case 'veryEasy':
      return zones.easy.slow;
    case 'timed':
      return mid(zones.tempo);
    default:
      return mid(zones[zone]);
  }
}

/** Estimated running time in minutes, using the midpoint of each segment's zone pace. */
/** The closing reminder on every day's advice. The Fuel tab shows it as small print instead of a bullet. */
export const SOFT_LINE = {
  en: 'This is guidance, not a rule. Eat what feels right to you.',
  he: 'אלה הכוונות ולא כללים נוקשים. אפשר לאכול מה שמרגיש נכון.',
} as const;

export function estimateMinutes(template: SessionTemplate, zones: PaceZones): number {
  let seconds = 0;
  for (const seg of template.segments) seconds += (seg.distanceM / 1000) * zonePace(seg.zone, zones);
  return seconds / 60;
}

const round5 = (x: number) => Math.round(x / 5) * 5;
const round50 = (x: number) => Math.round(x / 50) * 50;

function amounts(weightKg: number) {
  return {
    snackLo: round5(weightKg * 0.45),
    snackHi: round5(weightKg * 0.9),
    fluidLo: round50(weightKg * 5.15),
    fluidHi: round50(weightKg * 7.35),
    proteinLo: round5(weightKg * 0.3),
    proteinHi: round5(weightKg * 0.36),
    carbLo: round5(weightKg * 0.8),
    carbHi: round5(weightKg * 1.0),
    dayProteinLo: round5(weightKg * 1.2),
    dayProteinHi: round5(weightKg * 1.6),
  };
}

function clock(startTime: string, minusMinutes: number): string {
  const [h, m] = startTime.split(':').map((x) => parseInt(x, 10));
  const start = (Number.isFinite(h) ? h : 19) * 60 + (Number.isFinite(m) ? m : 0);
  const t = (((start - minusMinutes) % 1440) + 1440) % 1440;
  const pad = (x: number) => String(x).padStart(2, '0');
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

const isRun = (s: ScheduledSession | null): s is ScheduledSession =>
  !!s && s.template.kind !== 'strength' && s.status !== 'skipped' && s.status !== 'missed';

const isTest = (s: ScheduledSession) => s.template.kind === 'benchmark' || s.template.kind === 'timeTrial';

export function fuelFor(a: {
  today: ScheduledSession | null;
  tomorrow: ScheduledSession | null;
  profile: Profile;
  zones: PaceZones;
  lang: Lang;
}): FuelAdvice {
  const { today, tomorrow, profile, zones, lang } = a;
  const he = lang === 'he';
  const n = amounts(profile.weightKg);
  const snack = `${n.snackLo}–${n.snackHi}`;
  const fluid = `${n.fluidLo}–${n.fluidHi}`;
  const protein = `${n.proteinLo}–${n.proteinHi}`;
  const carbs = `${n.carbLo}–${n.carbHi}`;
  const dayProtein = `${n.dayProteinLo}–${n.dayProteinHi}`;
  const start = profile.startTime;
  const evening = parseInt(start.split(':')[0], 10) >= 16;

  const afterLine = he
    ? `אחרי: ארוחה בתוך שעה עד שעתיים עם בערך ${protein} גרם חלבון ו-${carbs} גרם פחמימות, למשל עוף ואורז או ביצים ולחם.`
    : `After: a meal within an hour or two with about ${protein} g protein and ${carbs} g carbohydrate, for example chicken and rice, or eggs and bread.`;
  const softLine = he ? SOFT_LINE.he : SOFT_LINE.en;
  const restLines = (): string[] =>
    he
      ? [
          'אין צורך באוכל מיוחד היום. אכילה רגילה ומאוזנת מתאימה: ירקות, קצת חלבון, פחמימות ושומנים טובים.',
          `מדריך לחלבון יומי: בערך ${dayProtein} גרם לאורך היום.`,
          'שותים מים כשצמאים.',
          'המתכונים למטה הם רעיונות ולא תוכנית.',
        ]
      : [
          'No special fuelling today. Ordinary balanced eating is right: vegetables, some protein, carbohydrate and healthy fats.',
          `Daily protein guide: about ${dayProtein} g spread over the day.`,
          'Drink water when you are thirsty.',
          'The recipes below are ideas, not a plan.',
        ];

  // A run that is already done: recovery.
  if (isRun(today) && today.status === 'done') {
    return {
      short: he ? 'לאכול: ארוחה עם חלבון ופחמימות' : 'Eat: a meal with protein and carbohydrate',
      title: he ? 'אחרי הריצה' : 'After your run',
      lines: [afterLine, he ? 'שותים מים לאורך הערב.' : 'Drink water through the evening.', softLine],
      slots: ['recovery', 'quick'],
    };
  }

  if (isRun(today) && isTest(today)) {
    const from = clock(start, 180);
    const to = clock(start, 120);
    const lines = he
      ? [
          'היום אוכלים רק אוכל מוכר. שום דבר חדש ביום מבחן.',
          `הארוחה העיקרית 2–3 שעות לפני ההתחלה (בין ${from} ל-${to}), דלה בסיבים ובשומן: אורז לבן או פסטה, קצת עוף, בננה.`,
          `אם רעבים אחר כך, חטיף קטן 60–90 דקות לפני (${snack} גרם פחמימות: בננה, טוסט עם דבש).`,
          `שתייה: ${fluid} מ״ל בשעתיים שלפני הריצה.`,
          afterLine,
          softLine,
        ]
      : [
          'Eat only familiar food today. Nothing new on a test day.',
          `Main meal 2–3 hours before the start (between ${from} and ${to}), low in fibre and fat: white rice or pasta, a little chicken, a banana.`,
          `If you get hungry later, a small snack 60–90 minutes before (${snack} g carbohydrate: banana, toast and honey).`,
          `Fluid: ${fluid} ml in the two hours before the run.`,
          afterLine,
          softLine,
        ];
    return {
      short: he ? `לאכול: ארוחה מוכרת בין ${from} ל-${to}` : `Eat: a familiar meal between ${from} and ${to}`,
      title: he ? 'יום מבחן' : 'Test day',
      lines,
      slots: ['preRun', 'recovery'],
    };
  }

  if (isRun(today)) {
    const minutes = estimateMinutes(today.template, zones);
    const by = clock(start, 60);
    const lines: string[] = [];
    if (evening) {
      lines.push(
        he
          ? 'ארוחת צהריים: ארוחה רגילה עם קצת פחמימה (אורז, פסטה, לחם או תפוחי אדמה).'
          : 'Lunch: a normal meal with some carbohydrate (rice, pasta, bread or potatoes).',
      );
    }
    lines.push(
      he
        ? `חטיף 60–90 דקות לפני הריצה (עד ${by}): בננה, טוסט עם דבש או כמה תמרים. בערך ${snack} גרם פחמימות.`
        : `Snack 60–90 minutes before the run (by ${by}): banana, toast with honey, or a few dates. About ${snack} g carbohydrate.`,
      he ? `שתייה: ${fluid} מ״ל בשעתיים שלפני הריצה.` : `Fluid: ${fluid} ml in the two hours before the run.`,
    );
    if (minutes < 60) {
      lines.push(he ? 'ריצה של פחות משעה: מים בלבד במהלך הריצה.' : 'A run under an hour: water only during the run.');
    } else if (minutes > 75) {
      lines.push(
        he
          ? 'בריצה ארוכה מכ-75 דקות אפשר, אם בא לך, לקחת 30 גרם פחמימות לשעה (למשל כמה תמרים או ג׳ל).'
          : 'Past about 75 minutes you can optionally take 30 g carbohydrate per hour (a few dates or a gel).',
      );
    } else {
      lines.push(he ? 'במהלך הריצה מספיקים מים.' : 'Water is plenty during the run.');
    }
    lines.push(afterLine, softLine);
    const slots: RecipeSlot[] = ['preRun', 'recovery', 'quick'];
    return {
      short: he ? `לאכול: בננה או טוסט, עד ${by}` : `Eat: banana or toast, by ${by}`,
      title: he ? 'יום ריצה' : 'Run day',
      lines,
      slots,
    };
  }

  if (isRun(tomorrow)) {
    const test = isTest(tomorrow);
    const lines = he
      ? [
          'מחר יש ריצה, אז היום נשאר רגיל.',
          'ארוחת ערב היום: ארוחה רגילה עם פחמימות (אורז, פסטה, תפוחי אדמה או לחם) וקצת חלבון.',
          ...(test ? ['מחר יש ריצת מבחן: נשארים עם אוכל מוכר, ובארוחת הערב מעט סיבים ושומן.'] : []),
          'שותים מים לאורך היום, אין צורך בשום דבר מיוחד.',
          `מדריך לחלבון יומי: בערך ${dayProtein} גרם.`,
        ]
      : [
          'You run tomorrow, so keep today ordinary.',
          'Dinner tonight: a normal meal with carbohydrate (rice, pasta, potatoes or bread) and some protein.',
          ...(test ? ['Tomorrow is a test run: stick to familiar food, and keep fibre and fat low in tonight’s meal.'] : []),
          'Drink water through the day. Nothing special is needed.',
          `Daily protein guide: about ${dayProtein} g.`,
        ];
    return {
      short: he ? 'הערב: ארוחה רגילה עם פחמימות' : 'Tonight: a normal dinner with carbohydrate',
      title: he ? 'מחר ריצה' : 'Run tomorrow',
      lines,
      slots: ['breakfast', 'preRun', 'restDay'],
    };
  }

  return {
    short: he ? 'לאכול: ארוחות רגילות ומאוזנות' : 'Eat: ordinary balanced meals',
    title: he ? 'יום מנוחה' : 'Rest day',
    lines: restLines(),
    slots: ['restDay', 'breakfast', 'quick'],
  };
}
