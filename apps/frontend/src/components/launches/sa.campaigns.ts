import dayjs, { type Dayjs } from 'dayjs';

export type SaCampaignKind = 'public-holiday' | 'commercial';

export type SaCampaign = {
  date: string;
  name: string;
  kind: SaCampaignKind;
  idea: string;
  observed?: boolean;
};

const PUBLIC_IDEAS: Record<string, string> = {
  "New Year's Day":
    'Share your goals, a fresh-start offer or a behind-the-scenes look at the year ahead.',
  'Human Rights Day':
    'Share a community story or show how your business includes and respects people.',
  'Good Friday':
    'A quiet, respectful post or an Easter weekend trading-hours reminder.',
  'Family Day':
    'Family-focused content, a weekend idea or a family special.',
  'Freedom Day':
    'Celebrate local freedom and community, or share a proudly South African story.',
  "Workers' Day":
    'Thank your team or spotlight the people behind the business.',
  'Youth Day': 'Youth stories, young customers or a youth-focused offer.',
  "National Women's Day":
    'Celebrate the women in your team or community, or share a women-focused offer.',
  'Heritage Day':
    'Share your heritage, local culture, team traditions or braai-day content.',
  'Day of Reconciliation':
    'A message of unity and community, or a year-end reflection.',
  'Christmas Day':
    'Festive hours, gift ideas, a thank-you message or booking deadlines.',
  'Day of Goodwill':
    'A second-day festive wish or a message of thanks and giving.',
};

const FIXED_PUBLIC_HOLIDAYS = [
  { month: 1, day: 1, name: "New Year's Day" },
  { month: 3, day: 21, name: 'Human Rights Day' },
  { month: 4, day: 27, name: 'Freedom Day' },
  { month: 5, day: 1, name: "Workers' Day" },
  { month: 6, day: 16, name: 'Youth Day' },
  { month: 8, day: 9, name: "National Women's Day" },
  { month: 9, day: 24, name: 'Heritage Day' },
  { month: 12, day: 16, name: 'Day of Reconciliation' },
  { month: 12, day: 25, name: 'Christmas Day' },
  { month: 12, day: 26, name: 'Day of Goodwill' },
];

// Public holidays are defined by the Public Holidays Act (Act No 36 of 1994).
// The official list at gov.za also shows the Monday when a holiday falls on a
// Sunday, so both the day and the observed Monday are included.
const easterSunday = (year: number) => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
};

const nudgeToSunday = (month: number, year: number) => {
  const first = new Date(Date.UTC(year, month - 1, 1));
  return first.getUTCDay() === 0
    ? 1
    : 1 + (7 - first.getUTCDay());
};

const nthSunday = (year: number, month: number, nth: number) =>
  nudgeToSunday(month, year) + (nth - 1) * 7;

const buildYear = (year: number): SaCampaign[] => {
  const events: SaCampaign[] = [];
  const dateFor = (month: number, day: number) =>
    new Date(Date.UTC(year, month - 1, day));
  const dateKey = (date: Date) => date.toISOString().slice(0, 10);
  const push = (date: Date, name: string, kind: SaCampaignKind, observed?: boolean) => {
    events.push({
      date: dateKey(date),
      name: observed ? `${name} (observed)` : name,
      kind,
      idea: PUBLIC_IDEAS[name] || 'Plan a relevant post around this moment.',
      ...(observed ? { observed: true } : {}),
    });
  };

  for (const holiday of FIXED_PUBLIC_HOLIDAYS) {
    const date = dateFor(holiday.month, holiday.day);
    push(date, holiday.name, 'public-holiday');
    if (date.getUTCDay() === 0) {
      push(
        new Date(date.getTime() + 24 * 60 * 60 * 1000),
        holiday.name,
        'public-holiday',
        true
      );
    }
  }

  const easter = easterSunday(year);
  push(new Date(easter.getTime() - 2 * 24 * 60 * 60 * 1000), 'Good Friday', 'public-holiday');
  push(new Date(easter.getTime() + 24 * 60 * 60 * 1000), 'Family Day', 'public-holiday');

  // Commercial moments that small businesses commonly plan content around.
  events.push(
    {
      date: `${year}-02-14`,
      name: "Valentine's Day",
      kind: 'commercial',
      idea: 'A gift, date-night offer or a message to the people who love your brand.',
    },
    {
      date: `${year}-05-${String(nthSunday(year, 5, 2)).padStart(2, '0')}`,
      name: "Mother's Day",
      kind: 'commercial',
      idea: 'Celebrate the moms in your community or launch a gift offer.',
    },
    {
      date: `${year}-06-${String(nthSunday(year, 6, 3)).padStart(2, '0')}`,
      name: "Father's Day",
      kind: 'commercial',
      idea: 'Celebrate dads or launch a gift offer.',
    }
  );

  const novemberFirst = dateFor(11, 1);
  const firstThursday =
    novemberFirst.getUTCDay() === 4
      ? 1
      : 1 + ((4 - novemberFirst.getUTCDay() + 7) % 7);
  const blackFriday = new Date(Date.UTC(year, 10, firstThursday + 22));
  events.push(
    {
      date: dateKey(blackFriday),
      name: 'Black Friday',
      kind: 'commercial',
      idea: 'Plan your offer, tease it early and save the final booking or order deadline.',
    },
    {
      date: dateKey(new Date(blackFriday.getTime() + 3 * 24 * 60 * 60 * 1000)),
      name: 'Cyber Monday',
      kind: 'commercial',
      idea: 'An online-only offer or a last-chance follow-up to your Black Friday post.',
    }
  );

  return events;
};

export const getUpcomingSaCampaigns = (from: Dayjs = dayjs(), limit = 24) => {
  const start = from.startOf('day');
  const byDate = new Map<string, SaCampaign[]>();
  for (const year of [start.year(), start.year() + 1]) {
    for (const event of buildYear(year)) {
      if (dayjs(event.date).isBefore(start, 'day')) continue;
      const current = byDate.get(event.date) || [];
      current.push(event);
      byDate.set(event.date, current);
    }
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([, events]) => events)
    .slice(0, limit);
};

export const daysUntilSaCampaign = (date: string, from: Dayjs = dayjs()) =>
  dayjs(date).startOf('day').diff(from.startOf('day'), 'day');
