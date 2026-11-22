import type { FoodTag, Localized, Recipe, RecipeSlot } from '@/domain/types';

type L<T> = Localized<T>;

function recipe(
  id: string,
  slot: RecipeSlot,
  tags: FoodTag[],
  minutes: number,
  title: L<string>,
  why: L<string>,
  ingredients: L<string[]>,
  steps: L<string[]>,
): Recipe {
  return { id, slot, tags, minutes, title, why, ingredients, steps };
}

const VEGAN: FoodTag[] = ['vegan', 'vegetarian', 'dairyFree'];

export const RECIPES: Recipe[] = [
  // ───────── Pre-run snacks ─────────
  recipe(
    'pre-banana-honey-toast', 'preRun', ['vegetarian', 'dairyFree'], 5,
    { en: 'Banana and honey toast', he: 'טוסט עם בננה ודבש' },
    { en: 'Light, quick carbohydrate that sits easily an hour before a run.', he: 'פחמימה קלה ומהירה שנוחה לבטן שעה לפני ריצה.' },
    {
      en: ['2 slices white or light bread', '1 ripe banana', '1 tbsp honey'],
      he: ['2 פרוסות לחם לבן או קל', 'בננה בשלה אחת', 'כף דבש'],
    },
    {
      en: ['Toast the bread.', 'Slice the banana on top.', 'Drizzle with honey and eat 60 to 90 minutes before the run.'],
      he: ['מקלים את הלחם בטוסטר.', 'פורסים מעל את הבננה.', 'מזלפים דבש ואוכלים 60 עד 90 דקות לפני הריצה.'],
    },
  ),
  recipe(
    'pre-dates-banana', 'preRun', [...VEGAN, 'glutenFree'], 3,
    { en: 'Dates and banana', he: 'תמרים ובננה' },
    { en: 'Natural sugars that are easy to carry and easy to digest.', he: 'סוכרים טבעיים, קל לשאת וקל לעכל.' },
    {
      en: ['4 Medjool dates', '1 small banana'],
      he: ["4 תמרי מג'הול", 'בננה קטנה אחת'],
    },
    {
      en: ['Remove the pits from the dates.', 'Eat them with the banana and a glass of water.'],
      he: ['מוציאים את הגרעינים מהתמרים.', 'אוכלים אותם עם הבננה ועם כוס מים.'],
    },
  ),
  recipe(
    'pre-ricecakes-jam', 'preRun', [...VEGAN, 'glutenFree'], 3,
    { en: 'Rice cakes with jam', he: 'פריכיות אורז עם ריבה' },
    { en: 'Almost pure carbohydrate with very little fibre, gentle before running.', he: 'כמעט רק פחמימה ומעט מאוד סיבים, עדין לפני ריצה.' },
    {
      en: ['3 plain rice cakes', '2 tbsp strawberry jam', 'A tiny pinch of salt'],
      he: ['3 פריכיות אורז פשוטות', '2 כפות ריבת תות', 'קורט מלח זעיר'],
    },
    {
      en: ['Spread the jam on the rice cakes.', 'Sprinkle on the salt.', 'Eat with water.'],
      he: ['מורחים ריבה על הפריכיות.', 'מפזרים את המלח.', 'אוכלים עם מים.'],
    },
  ),
  recipe(
    'pre-yogurt-banana-honey', 'preRun', ['vegetarian', 'glutenFree'], 3,
    { en: 'Yogurt, banana and honey', he: 'יוגורט עם בננה ודבש' },
    { en: 'Gentle on the stomach, with a little protein.', he: 'עדין לבטן ועם קצת חלבון.' },
    {
      en: ['200 g plain low-fat yogurt', '1 banana', '1 tbsp honey'],
      he: ['200 גרם יוגורט טבעי דל שומן', 'בננה אחת', 'כף דבש'],
    },
    {
      en: ['Slice the banana into a bowl.', 'Add the yogurt and drizzle with the honey.'],
      he: ['פורסים את הבננה לקערה.', 'מוסיפים את היוגורט ומזלפים דבש.'],
    },
  ),
  recipe(
    'pre-pita-silan', 'preRun', VEGAN, 3,
    { en: 'Pita with date syrup', he: 'פיתה עם סילאן' },
    { en: 'A familiar, low-fibre carbohydrate that is easy to find.', he: 'פחמימה מוכרת ודלת סיבים שקל למצוא.' },
    {
      en: ['1 small white pita', '2 tbsp silan (date syrup)'],
      he: ['פיתה לבנה קטנה', '2 כפות סילאן'],
    },
    {
      en: ['Warm the pita for a few seconds.', 'Spread the silan and fold.'],
      he: ['מחממים את הפיתה כמה שניות.', 'מורחים סילאן ומקפלים.'],
    },
  ),
  recipe(
    'pre-honey-cinnamon-rice', 'preRun', ['vegetarian', 'dairyFree', 'glutenFree'], 5,
    { en: 'Honey cinnamon rice', he: 'אורז עם דבש וקינמון' },
    { en: 'Leftover rice makes a quick snack that is easy to digest.', he: 'שאריות אורז הן חטיף מהיר וקל לעיכול.' },
    {
      en: ['1 cup cooked white rice (about 150 g), warm or cold', '1 tbsp honey', 'A pinch of cinnamon'],
      he: ['כוס אורז לבן מבושל (כ-150 גרם), חם או קר', 'כף דבש', 'קורט קינמון'],
    },
    {
      en: ['Warm the rice if you like.', 'Stir in the honey and cinnamon.'],
      he: ['מחממים את האורז אם רוצים.', 'מערבבים פנימה דבש וקינמון.'],
    },
  ),

  // ───────── Recovery dinners ─────────
  recipe(
    'rec-chicken-rice-salad', 'recovery', ['dairyFree', 'glutenFree'], 25,
    { en: 'Chicken, rice and salad', he: 'עוף, אורז וסלט' },
    { en: 'About 25 g protein and plenty of carbohydrate on one plate.', he: 'כ-25 גרם חלבון והרבה פחמימה בצלחת אחת.' },
    {
      en: [
        '150 g chicken breast',
        '1.5 cups cooked white rice (about 250 g)',
        '1 cucumber and 2 tomatoes, chopped',
        '1 tbsp olive oil',
        'Lemon juice, salt, paprika',
      ],
      he: [
        '150 גרם חזה עוף',
        'כוס וחצי אורז לבן מבושל (כ-250 גרם)',
        'מלפפון ושתי עגבניות קצוצים',
        'כף שמן זית',
        'מיץ לימון, מלח ופפריקה',
      ],
    },
    {
      en: [
        'Season the chicken with paprika and salt.',
        'Pan-fry 5 to 6 minutes per side until cooked through.',
        'Dress the cucumber and tomatoes with oil and lemon.',
        'Slice the chicken and serve over the rice with the salad.',
      ],
      he: [
        'מתבלים את העוף בפפריקה ומלח.',
        'מטגנים במחבת 5 עד 6 דקות מכל צד, עד שהעוף מבושל לגמרי.',
        'מתבלים את המלפפון והעגבניות בשמן זית ולימון.',
        'פורסים את העוף ומגישים על האורז עם הסלט.',
      ],
    },
  ),
  recipe(
    'rec-shakshuka-pita', 'recovery', ['vegetarian', 'dairyFree'], 25,
    { en: 'Shakshuka with pita', he: 'שקשוקה עם פיתה' },
    { en: 'Eggs for protein, pita for carbohydrate, all in one pan.', he: 'ביצים לחלבון, פיתה לפחמימה, והכול במחבת אחת.' },
    {
      en: [
        '1 tbsp olive oil',
        '1 small onion, chopped',
        '1 red pepper, chopped',
        '1 can (400 g) crushed tomatoes',
        '3 eggs',
        '1 large pita',
        'Salt, paprika, cumin',
      ],
      he: [
        'כף שמן זית',
        'בצל קטן קצוץ',
        'פלפל אדום קצוץ',
        'קופסת עגבניות כתושות (400 גרם)',
        '3 ביצים',
        'פיתה גדולה',
        'מלח, פפריקה וכמון',
      ],
    },
    {
      en: [
        'Soften the onion and pepper in the oil for 5 minutes.',
        'Add the tomatoes and spices and simmer 8 minutes.',
        'Make three wells and crack an egg into each.',
        'Cover and cook 5 minutes until the whites are set.',
        'Serve with the pita.',
      ],
      he: [
        'מטגנים את הבצל והפלפל בשמן 5 דקות, עד שהם מתרככים.',
        'מוסיפים עגבניות ותבלינים ומבשלים 8 דקות.',
        'עושים שלוש גומות ושוברים לכל אחת ביצה.',
        'מכסים ומבשלים 5 דקות, עד שהחלבון מתייצב.',
        'מגישים עם הפיתה.',
      ],
    },
  ),
  recipe(
    'rec-lentils-rice-onions', 'recovery', [...VEGAN, 'glutenFree'], 35,
    { en: 'Lentils and rice with caramelised onions', he: 'עדשים ואורז עם בצל מקורמל' },
    { en: 'A classic plant-based plate with protein and carbohydrate together.', he: 'מנה צמחית קלאסית שמשלבת חלבון ופחמימה.' },
    {
      en: [
        '3/4 cup brown or green lentils',
        '3/4 cup white rice',
        '2 large onions, sliced',
        '2 tbsp olive oil',
        '1 tsp cumin',
        'Salt',
      ],
      he: [
        '3/4 כוס עדשים חומות או ירוקות',
        '3/4 כוס אורז לבן',
        '2 בצלים גדולים פרוסים',
        '2 כפות שמן זית',
        'כפית כמון',
        'מלח',
      ],
    },
    {
      en: [
        'Boil the lentils in water for 15 minutes.',
        'Meanwhile fry the onions in the oil on medium heat until deep golden, about 15 minutes.',
        'Add the rice, cumin, salt and 1.5 cups water to the lentils.',
        'Cover and cook 15 minutes until the rice is soft.',
        'Top with the onions. Makes about 3 portions and keeps 3 days in the fridge.',
      ],
      he: [
        'מבשלים את העדשים במים 15 דקות.',
        'בינתיים מטגנים את הבצל בשמן על אש בינונית עד שהוא זהוב עמוק, כ-15 דקות.',
        'מוסיפים לעדשים את האורז, הכמון, מלח וכוס וחצי מים.',
        'מכסים ומבשלים 15 דקות, עד שהאורז רך.',
        'מניחים מעל את הבצל. יוצאות כ-3 מנות, ואפשר לשמור 3 ימים במקרר.',
      ],
    },
  ),
  recipe(
    'rec-tuna-pasta-tomato', 'recovery', ['dairyFree'], 20,
    { en: 'Tuna pasta with tomatoes', he: 'פסטה עם טונה ועגבניות' },
    { en: 'Fast carbohydrate with solid protein from the tuna.', he: 'פחמימה מהירה וחלבון טוב מהטונה.' },
    {
      en: ['100 g dry pasta', '1 can tuna in water, drained', '2 tomatoes, diced', '1 clove garlic, sliced', '1 tbsp olive oil', 'Black pepper, lemon juice'],
      he: ['100 גרם פסטה יבשה', 'קופסת טונה במים, מסוננת', '2 עגבניות חתוכות לקוביות', 'שן שום פרוסה', 'כף שמן זית', 'פלפל שחור ומיץ לימון'],
    },
    {
      en: ['Cook the pasta as the packet says.', 'Warm the garlic in the oil for a minute.', 'Add the tomatoes and cook 3 minutes.', 'Stir in the tuna, the drained pasta, pepper and lemon.'],
      he: ['מבשלים את הפסטה לפי הוראות היצרן.', 'מחממים את השום בשמן דקה.', 'מוסיפים עגבניות ומבשלים 3 דקות.', 'מערבבים פנימה את הטונה, את הפסטה המסוננת, פלפל ולימון.'],
    },
  ),
  recipe(
    'rec-sweet-potato-cottage', 'recovery', ['vegetarian', 'glutenFree'], 15,
    { en: 'Baked sweet potato with cottage cheese', he: "בטטה אפויה עם קוטג'" },
    { en: 'Carbohydrate from the potato and about 20 g protein from the cottage cheese.', he: "פחמימה מהבטטה וכ-20 גרם חלבון מהקוטג'." },
    {
      en: ['1 large sweet potato (about 300 g)', '250 g cottage cheese', '1 tsp olive oil', 'Black pepper, chives or parsley'],
      he: ['בטטה גדולה אחת (כ-300 גרם)', "250 גרם קוטג'", 'כפית שמן זית', 'פלפל שחור, עירית או פטרוזיליה'],
    },
    {
      en: ['Prick the sweet potato and microwave 8 to 10 minutes, or bake at 200 °C for 45 minutes.', 'Split it open and drizzle with the oil.', 'Top with the cottage cheese, pepper and herbs.'],
      he: ['דוקרים את הבטטה במזלג ומחממים במיקרוגל 8 עד 10 דקות, או אופים ב-200 מעלות 45 דקות.', 'פותחים לאורך ומזלפים שמן זית.', "מוסיפים מעל קוטג', פלפל ועשבי תיבול."],
    },
  ),
  recipe(
    'rec-tofu-rice-noodles', 'recovery', VEGAN, 20,
    { en: 'Tofu and vegetable rice noodles', he: 'אטריות אורז עם טופו וירקות' },
    { en: 'Plant protein and quick carbohydrate in one pan.', he: 'חלבון צמחי ופחמימה מהירה במחבת אחת.' },
    {
      en: ['150 g firm tofu, cubed', '80 g rice noodles', '1 carrot and 1 zucchini, in strips', '1 tbsp soy sauce', '1 tsp sesame oil', '1 tsp grated ginger'],
      he: ['150 גרם טופו קשה בקוביות', '80 גרם אטריות אורז', 'גזר וקישוא בפסים', 'כף רוטב סויה', 'כפית שמן שומשום', "כפית ג'ינג'ר מגורר"],
    },
    {
      en: ['Soak the noodles in hot water as the packet says.', 'Fry the tofu in the sesame oil until golden.', 'Add the vegetables and ginger for 3 minutes.', 'Add the drained noodles and the soy sauce and toss.'],
      he: ['משרים את האטריות במים חמים לפי הוראות היצרן.', 'מטגנים את הטופו בשמן שומשום עד שהוא זהוב.', "מוסיפים את הירקות והג'ינג'ר ל-3 דקות.", 'מוסיפים את האטריות המסוננות ואת רוטב הסויה ומערבבים.'],
    },
  ),

  // ───────── Breakfast ─────────
  recipe(
    'bf-oatmeal-milk-banana', 'breakfast', ['vegetarian'], 5,
    { en: 'Oatmeal with milk and banana', he: 'דייסת שיבולת שועל עם חלב ובננה' },
    { en: 'Steady carbohydrate and some protein to start the day.', he: 'פחמימה יציבה וקצת חלבון להתחלת היום.' },
    {
      en: ['50 g rolled oats', '250 ml milk', '1 banana', '1 tsp cinnamon', '1 tbsp walnuts (optional)'],
      he: ['50 גרם שיבולת שועל', '250 מ״ל חלב', 'בננה אחת', 'כפית קינמון', 'כף אגוזי מלך (לא חובה)'],
    },
    {
      en: ['Heat the oats and milk, stirring, for 4 minutes.', 'Slice in the banana and add the cinnamon.', 'Top with walnuts if you like.'],
      he: ['מחממים את השיבולת עם החלב תוך כדי ערבוב 4 דקות.', 'פורסים פנימה את הבננה ומוסיפים קינמון.', 'מפזרים אגוזים אם רוצים.'],
    },
  ),
  recipe(
    'bf-egg-veg-sandwich', 'breakfast', ['vegetarian', 'dairyFree'], 10,
    { en: 'Egg and vegetable sandwich', he: 'כריך ביצה וירקות' },
    { en: 'Protein and carbohydrate, easy to make before work.', he: 'חלבון ופחמימה, קל להכין לפני העבודה.' },
    {
      en: ['2 eggs', '2 slices whole-wheat bread', '1 tomato, sliced', 'A few cucumber slices', '1 tsp olive oil', 'Salt and pepper'],
      he: ['2 ביצים', '2 פרוסות לחם מלא', 'עגבנייה אחת בפרוסות', 'כמה פרוסות מלפפון', 'כפית שמן זית', 'מלח ופלפל'],
    },
    {
      en: ['Fry the eggs in the oil the way you like them.', 'Toast the bread.', 'Layer the eggs, tomato and cucumber between the slices.', 'Season and eat.'],
      he: ['מטגנים את הביצים בשמן כמו שאוהבים.', 'מקלים את הלחם.', 'מניחים ביצים, עגבנייה ומלפפון בין הפרוסות.', 'מתבלים ואוכלים.'],
    },
  ),
  recipe(
    'bf-yogurt-fruit-walnuts', 'breakfast', ['vegetarian', 'glutenFree'], 5,
    { en: 'Yogurt with fruit and walnuts', he: 'יוגורט עם פירות ואגוזים' },
    { en: 'Protein from the yogurt, fruit for carbohydrate, nothing to cook.', he: 'חלבון מהיוגורט, פחמימה מהפרי, ובלי לבשל.' },
    {
      en: ['250 g plain yogurt', '1 apple or 1 cup berries', '20 g walnuts', '1 tbsp honey'],
      he: ['250 גרם יוגורט טבעי', 'תפוח אחד או כוס פירות יער', '20 גרם אגוזי מלך', 'כף דבש'],
    },
    {
      en: ['Spoon the yogurt into a bowl.', 'Chop the fruit and the walnuts and add them.', 'Drizzle with the honey.'],
      he: ['שמים את היוגורט בקערה.', 'קוצצים את הפרי ואת האגוזים ומוסיפים.', 'מזלפים דבש.'],
    },
  ),
  recipe(
    'bf-hummus-toast-tomato', 'breakfast', VEGAN, 5,
    { en: 'Hummus toast with tomato', he: 'טוסט חומוס עם עגבנייה' },
    { en: 'Plant protein and carbohydrate on one slice.', he: 'חלבון צמחי ופחמימה בפרוסה אחת.' },
    {
      en: ['2 slices whole-wheat bread', '4 tbsp hummus', '1 tomato, sliced', "Za'atar and olive oil"],
      he: ['2 פרוסות לחם מלא', '4 כפות חומוס', 'עגבנייה אחת בפרוסות', 'זעתר ושמן זית'],
    },
    {
      en: ['Toast the bread.', 'Spread the hummus.', "Add the tomato, a sprinkle of za'atar and a little oil."],
      he: ['מקלים את הלחם.', 'מורחים חומוס.', 'מוסיפים עגבנייה, קצת זעתר וטיפה שמן.'],
    },
  ),
  recipe(
    'bf-overnight-oats-soy', 'breakfast', VEGAN, 5,
    { en: 'Overnight oats with soy drink and dates', he: 'שיבולת שועל מהמקרר עם משקה סויה ותמרים' },
    { en: 'Made the night before, so breakfast is ready when you wake up.', he: 'מכינים בערב, וארוחת הבוקר מוכנה כשקמים.' },
    {
      en: ['50 g rolled oats', '200 ml unsweetened soy drink', '1 tbsp chia seeds', '3 dates, chopped', '1 banana'],
      he: ['50 גרם שיבולת שועל', '200 מ״ל משקה סויה לא ממותק', "כף זרעי צ'יה", '3 תמרים קצוצים', 'בננה אחת'],
    },
    {
      en: ['Mix the oats, soy drink, chia and dates in a jar.', 'Close the jar and leave it in the fridge overnight.', 'In the morning, top with the sliced banana.'],
      he: ["מערבבים בצנצנת את השיבולת, משקה הסויה, הצ'יה והתמרים.", 'סוגרים ומשאירים במקרר ללילה.', 'בבוקר מוסיפים מעל את הבננה הפרוסה.'],
    },
  ),
  recipe(
    'bf-light-israeli', 'breakfast', ['vegetarian'], 10,
    { en: 'Light Israeli breakfast', he: 'ארוחת בוקר ישראלית קלה' },
    { en: 'Familiar, balanced and filling without being heavy.', he: 'מוכרת, מאוזנת ומשביעה בלי להכביד.' },
    {
      en: ['2 boiled eggs', '1 cucumber and 2 tomatoes, diced', '2 tbsp labneh', '1 slice bread', '1 tsp olive oil, salt, lemon'],
      he: ['2 ביצים קשות', 'מלפפון ו-2 עגבניות בקוביות', '2 כפות לבנה', 'פרוסת לחם', 'כפית שמן זית, מלח ולימון'],
    },
    {
      en: ['Boil the eggs for 9 minutes and cool them in cold water.', 'Dice the vegetables and dress with oil, lemon and salt.', 'Serve with the labneh, the bread and the peeled eggs.'],
      he: ['מבשלים את הביצים 9 דקות ומצננים במים קרים.', 'חותכים את הירקות לקוביות ומתבלים בשמן, לימון ומלח.', 'מגישים עם הלבנה, הלחם והביצים המקולפות.'],
    },
  ),

  // ───────── Rest day ─────────
  recipe(
    'rest-chickpea-veg-salad', 'restDay', [...VEGAN, 'glutenFree'], 10,
    { en: 'Chickpea and vegetable salad', he: 'סלט גרגירי חומוס וירקות' },
    { en: 'Plant protein and fibre, a good everyday lunch.', he: 'חלבון צמחי וסיבים, ארוחת צהריים יומיומית טובה.' },
    {
      en: ['1 can chickpeas, drained', '1 cucumber, diced', '2 tomatoes, diced', '1/2 red onion, chopped', '2 tbsp tahini', 'Lemon juice, parsley, salt'],
      he: ['קופסת גרגירי חומוס, מסוננת', 'מלפפון בקוביות', '2 עגבניות בקוביות', 'חצי בצל סגול קצוץ', '2 כפות טחינה', 'מיץ לימון, פטרוזיליה ומלח'],
    },
    {
      en: ['Mix the chickpeas, cucumber, tomatoes and onion.', 'Whisk the tahini with lemon juice, a splash of water and salt.', 'Pour it over the salad and add the parsley.'],
      he: ['מערבבים את גרגירי החומוס, המלפפון, העגבניות והבצל.', 'מערבבים טחינה עם מיץ לימון, קצת מים ומלח.', 'יוצקים על הסלט ומוסיפים פטרוזיליה.'],
    },
  ),
  recipe(
    'rest-salmon-potatoes-greens', 'restDay', ['dairyFree', 'glutenFree'], 35,
    { en: 'Baked salmon with potatoes and greens', he: 'סלמון אפוי עם תפוחי אדמה וירק ירוק' },
    { en: 'Good protein, with potatoes and greens to fill out the plate.', he: 'חלבון טוב, ותפוחי האדמה והירק משלימים את הצלחת.' },
    {
      en: ['1 salmon fillet (about 150 g)', '3 small potatoes, halved', '1 cup green beans or broccoli', '1 tbsp olive oil', 'Lemon, salt, pepper'],
      he: ['פילה סלמון אחד (כ-150 גרם)', '3 תפוחי אדמה קטנים חצויים', 'כוס שעועית ירוקה או ברוקולי', 'כף שמן זית', 'לימון, מלח ופלפל'],
    },
    {
      en: ['Heat the oven to 200 °C.', 'Roast the potatoes with half the oil for 15 minutes.', 'Add the salmon and green beans, season, and roast 15 minutes more.', 'Finish with lemon.'],
      he: ['מחממים תנור ל-200 מעלות.', 'אופים את תפוחי האדמה עם חצי מהשמן 15 דקות.', 'מוסיפים את הסלמון והשעועית, מתבלים ואופים עוד 15 דקות.', 'מסיימים עם לימון.'],
    },
  ),
  recipe(
    'rest-red-lentil-soup', 'restDay', [...VEGAN, 'glutenFree'], 30,
    { en: 'Red lentil soup', he: 'מרק עדשים כתומות' },
    { en: 'Warm, cheap and full of plant protein, and it makes several portions.', he: 'חם, זול ועשיר בחלבון צמחי, ויוצאות ממנו כמה מנות.' },
    {
      en: ['1 cup red lentils', '1 onion, chopped', '2 carrots, chopped', '1 tbsp olive oil', '1 tsp cumin', '1 litre water', 'Salt and lemon'],
      he: ['כוס עדשים כתומות', 'בצל קצוץ', '2 גזרים קצוצים', 'כף שמן זית', 'כפית כמון', 'ליטר מים', 'מלח ולימון'],
    },
    {
      en: ['Soften the onion and carrots in the oil for 5 minutes.', 'Add the lentils, cumin and water.', 'Simmer 20 minutes until the lentils fall apart.', 'Blend if you like it smooth, then add salt and lemon.'],
      he: ['מטגנים קלות את הבצל והגזר בשמן 5 דקות.', 'מוסיפים עדשים, כמון ומים.', 'מבשלים 20 דקות, עד שהעדשים מתפרקות.', 'טוחנים בבלנדר מוט אם רוצים מרק חלק, ומוסיפים מלח ולימון.'],
    },
  ),
  recipe(
    'rest-tray-chicken-veg', 'restDay', ['dairyFree', 'glutenFree'], 45,
    { en: 'Oven chicken with roasted vegetables', he: 'עוף בתנור עם ירקות קלויים' },
    { en: 'One tray, plenty of protein, and leftovers for tomorrow.', he: 'תבנית אחת, הרבה חלבון, ושאריות למחר.' },
    {
      en: ['2 chicken thighs or 1 chicken breast', '1 sweet potato, cubed', '1 zucchini and 1 red pepper, chopped', '1 tbsp olive oil', 'Paprika, garlic powder, salt'],
      he: ['2 שוקי עוף או חזה עוף אחד', 'בטטה אחת בקוביות', 'קישוא ופלפל אדום חתוכים', 'כף שמן זית', 'פפריקה, אבקת שום ומלח'],
    },
    {
      en: ['Heat the oven to 200 °C.', 'Toss everything with the oil and spices on a tray.', 'Roast 35 to 40 minutes until the chicken is cooked through.'],
      he: ['מחממים תנור ל-200 מעלות.', 'מערבבים הכול עם השמן והתבלינים בתבנית.', 'אופים 35 עד 40 דקות, עד שהעוף מבושל לגמרי.'],
    },
  ),
  recipe(
    'rest-quinoa-roasted-bowl', 'restDay', [...VEGAN, 'glutenFree'], 30,
    { en: 'Quinoa bowl with roasted vegetables and tahini', he: 'קערת קינואה עם ירקות קלויים וטחינה' },
    { en: 'A balanced bowl with protein, carbohydrate and vegetables.', he: 'קערה מאוזנת עם חלבון, פחמימה וירקות.' },
    {
      en: ['3/4 cup dry quinoa', '1 small eggplant, cubed', '1 red pepper, chopped', '1 tbsp olive oil', '2 tbsp tahini', 'Lemon and salt'],
      he: ['3/4 כוס קינואה יבשה', 'חציל קטן בקוביות', 'פלפל אדום קצוץ', 'כף שמן זית', '2 כפות טחינה', 'לימון ומלח'],
    },
    {
      en: ['Roast the eggplant and pepper with the oil at 220 °C for 25 minutes.', 'Cook the quinoa in 1.5 cups water for 15 minutes.', 'Spoon the quinoa into a bowl and add the vegetables.', 'Drizzle with tahini thinned with lemon and water.'],
      he: ['אופים את החציל והפלפל עם השמן ב-220 מעלות 25 דקות.', 'מבשלים את הקינואה ב-1.5 כוסות מים 15 דקות.', 'מעבירים את הקינואה לקערה ומוסיפים את הירקות.', 'מזלפים טחינה מדוללת בלימון ובמים.'],
    },
  ),
  recipe(
    'rest-sabich-bowl', 'restDay', ['vegetarian', 'dairyFree'], 25,
    { en: 'Sabich bowl', he: 'קערת סביח' },
    { en: 'A familiar favourite with eggs, vegetables and pita.', he: 'מנה אהובה ומוכרת עם ביצים, ירקות ופיתה.' },
    {
      en: ['2 hard-boiled eggs', '1 eggplant, sliced', '2 tbsp tahini', '1 tomato and 1 cucumber, diced', '1 pita', 'Lemon, salt, parsley'],
      he: ['2 ביצים קשות', 'חציל פרוס', '2 כפות טחינה', 'עגבנייה ומלפפון בקוביות', 'פיתה', 'לימון, מלח ופטרוזיליה'],
    },
    {
      en: ['Roast the eggplant slices at 220 °C for 20 minutes.', 'Boil the eggs for 9 minutes.', 'Mix the tahini with lemon, water and salt.', 'Fill a bowl with eggplant, eggs and salad, drizzle with tahini and serve with the pita.'],
      he: ['אופים את פרוסות החציל ב-220 מעלות 20 דקות.', 'מבשלים את הביצים 9 דקות.', 'מערבבים טחינה עם לימון, מים ומלח.', 'מסדרים בקערה חציל, ביצים וסלט, מזלפים טחינה ומגישים עם הפיתה.'],
    },
  ),

  // ───────── Quick ─────────
  recipe(
    'quick-tuna-cucumber-pita', 'quick', ['dairyFree'], 5,
    { en: 'Tuna and cucumber pita', he: 'פיתה עם טונה ומלפפון' },
    { en: 'Five minutes, a good dose of protein, no cooking.', he: 'חמש דקות, מנה טובה של חלבון, בלי בישול.' },
    {
      en: ['1 pita', '1 can tuna, drained', '1 cucumber, sliced', '1 tsp olive oil', 'Lemon juice, pepper'],
      he: ['פיתה אחת', 'קופסת טונה מסוננת', 'מלפפון פרוס', 'כפית שמן זית', 'מיץ לימון ופלפל'],
    },
    {
      en: ['Mix the tuna with the oil, lemon and pepper.', 'Open the pita and fill it with the tuna and cucumber.'],
      he: ['מערבבים את הטונה עם השמן, הלימון והפלפל.', 'פותחים את הפיתה וממלאים בטונה ובמלפפון.'],
    },
  ),
  recipe(
    'quick-cottage-toast', 'quick', ['vegetarian'], 5,
    { en: 'Cottage cheese toast with tomato', he: "טוסט עם קוטג' ועגבנייה" },
    { en: 'Protein-rich and ready in minutes.', he: 'עשיר בחלבון ומוכן תוך דקות.' },
    {
      en: ['2 slices bread', '150 g cottage cheese', '1 tomato, sliced', 'Black pepper, a little olive oil'],
      he: ['2 פרוסות לחם', "150 גרם קוטג'", 'עגבנייה פרוסה', 'פלפל שחור וקצת שמן זית'],
    },
    {
      en: ['Toast the bread.', 'Top with the cottage cheese and tomato.', 'Finish with pepper and a drop of oil.'],
      he: ['מקלים את הלחם.', "מניחים מעל קוטג' ועגבנייה.", 'מסיימים עם פלפל וטיפת שמן.'],
    },
  ),
  recipe(
    'quick-chocolate-milk-banana', 'quick', ['vegetarian', 'glutenFree'], 2,
    { en: 'Chocolate milk and a banana', he: 'שוקו ובננה' },
    { en: 'A classic recovery pair of carbohydrate and protein, with nothing to prepare.', he: 'זוג קלאסי להתאוששות, פחמימה וחלבון, בלי שום הכנה.' },
    {
      en: ['300 ml chocolate milk', '1 banana'],
      he: ['300 מ״ל שוקו', 'בננה אחת'],
    },
    {
      en: ['Pour the chocolate milk.', 'Eat the banana alongside.'],
      he: ['שופכים את השוקו.', 'אוכלים לצדו את הבננה.'],
    },
  ),
  recipe(
    'quick-hummus-veg-pita', 'quick', VEGAN, 5,
    { en: 'Hummus and vegetable pita', he: 'פיתה עם חומוס וירקות' },
    { en: 'Plant protein and carbohydrate from things you can find anywhere.', he: 'חלבון צמחי ופחמימה ממה שאפשר למצוא בכל מקום.' },
    {
      en: ['1 pita', '4 tbsp hummus', '1 cucumber and 1 tomato, sliced', 'Pickles (optional)'],
      he: ['פיתה אחת', '4 כפות חומוס', 'מלפפון ועגבנייה פרוסים', 'מלפפונים חמוצים (לא חובה)'],
    },
    {
      en: ['Open the pita and spread the hummus.', 'Add the vegetables and the pickles.'],
      he: ['פותחים את הפיתה ומורחים חומוס.', 'מוסיפים את הירקות ואת החמוצים.'],
    },
  ),
  recipe(
    'quick-scrambled-eggs-toast', 'quick', ['vegetarian', 'dairyFree'], 8,
    { en: 'Scrambled eggs on toast', he: 'ביצה מקושקשת על טוסט' },
    { en: 'Quick protein and carbohydrate from a couple of pantry staples.', he: 'חלבון ופחמימה מהירים ממוצרי יסוד שיש בבית.' },
    {
      en: ['2 eggs', '2 slices bread', '1 tsp olive oil', 'Salt and pepper'],
      he: ['2 ביצים', '2 פרוסות לחם', 'כפית שמן זית', 'מלח ופלפל'],
    },
    {
      en: ['Beat the eggs with salt and pepper.', 'Scramble them in the oil over medium heat for about 2 minutes.', 'Serve on the toast.'],
      he: ['טורפים את הביצים עם מלח ופלפל.', 'מקשקשים בשמן על אש בינונית כ-2 דקות.', 'מגישים על הטוסט.'],
    },
  ),
  recipe(
    'quick-banana-berry-smoothie', 'quick', ['vegetarian', 'glutenFree'], 5,
    { en: 'Banana-berry yogurt smoothie', he: 'שייק בננה ופירות יער עם יוגורט' },
    { en: 'Carbohydrate and protein you can drink when you do not feel like eating.', he: 'פחמימה וחלבון לשתייה כשלא בא לאכול.' },
    {
      en: ['1 banana', '1/2 cup frozen berries', '200 g plain yogurt', '100 ml water or milk', '1 tsp honey'],
      he: ['בננה אחת', 'חצי כוס פירות יער קפואים', '200 גרם יוגורט טבעי', '100 מ״ל מים או חלב', 'כפית דבש'],
    },
    {
      en: ['Put everything in a blender.', 'Blend until smooth and drink.'],
      he: ['שמים הכול בבלנדר.', 'טוחנים עד לקבלת משקה חלק ושותים.'],
    },
  ),
];

/** Library recipes first, then `extra`, for one slot, keeping only those that satisfy every tag in `prefs`. */
export function recipesFor(slot: RecipeSlot, prefs: FoodTag[], extra: Recipe[] = []): Recipe[] {
  return [...RECIPES, ...extra].filter((r) => r.slot === slot && prefs.every((p) => r.tags.includes(p)));
}
