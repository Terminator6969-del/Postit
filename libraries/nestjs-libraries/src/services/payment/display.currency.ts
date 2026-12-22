// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.

export const DISPLAY_CURRENCIES = ['ZAR', 'USD', 'EUR', 'GBP'] as const;
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];

// Fixed ZAR-to-display rates used for regional list prices and for the
// equivalent ZAR amount Yoco settles. Source: open.er-api.com/v6/latest/ZAR,
// 22 December 2026.
export const CURRENCY_RATES_AS_OF = '22 December 2026';
export const ZAR_TO_DISPLAY_CURRENCY: Record<DisplayCurrency, number> = {
  ZAR: 1,
  USD: 0.056412,
  EUR: 0.05271,
  GBP: 0.044144,
};

const EURO_COUNTRIES = new Set([
  'AD', 'AT', 'BE', 'BG', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR',
  'IE', 'IT', 'LT', 'LU', 'LV', 'MC', 'MT', 'NL', 'PT', 'SI', 'SK', 'SM',
  'VA',
]);

export function currencyForCountry(country?: string | null): DisplayCurrency {
  const code = String(country || '').trim().toUpperCase();
  if (code === 'ZA') return 'ZAR';
  if (code === 'GB') return 'GBP';
  if (EURO_COUNTRIES.has(code)) return 'EUR';
  return 'USD';
}

export function currencyFromAcceptLanguage(
  acceptLanguage?: string | null
): DisplayCurrency | null {
  const choices = String(acceptLanguage || '')
    .split(',')
    .map((item, index) => {
      const [locale, ...params] = item.split(';');
      const qParam = params
        .map((param) => param.trim())
        .find((param) => param.toLowerCase().startsWith('q='));
      const parsed = qParam ? Number(qParam.slice(2)) : 1;
      return {
        locale: locale.trim(),
        q: Number.isFinite(parsed) ? parsed : 0,
        index,
      };
    })
    .sort((a, b) => b.q - a.q || a.index - b.index);
  for (const { locale } of choices) {
    if (!locale) continue;
    try {
      const region = new Intl.Locale(locale).maximize().region;
      if (region) return currencyForCountry(region);
    } catch {
      // Ignore malformed tags and try the next one.
    }
  }
  return null;
}

export function displayCurrencyForLocation(
  country?: string | null,
  acceptLanguage?: string | null
): DisplayCurrency {
  const countryCode = String(country || '').trim().toUpperCase();
  if (countryCode && countryCode !== 'XX') {
    if (countryCode === 'US') return 'USD';
    return currencyForCountry(countryCode);
  }
  return currencyFromAcceptLanguage(acceptLanguage) || 'USD';
}

export function formatCurrencyAmount(
  amount: number,
  currency: DisplayCurrency
): string {
  const whole = Number.isInteger(amount);
  if (currency === 'ZAR') {
    return (
      'R' +
      new Intl.NumberFormat('en-US', {
        minimumFractionDigits: whole ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(amount)
    );
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })
    .format(amount)
    .replace(/\u00a0/g, ' ');
}
