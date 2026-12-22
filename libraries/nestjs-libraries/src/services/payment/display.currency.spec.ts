import {
  currencyForCountry,
  currencyFromAcceptLanguage,
  formatDisplayPrice,
  resolveDisplayCurrency,
} from './display.currency';

describe('display currency', () => {
  it('maps the audience to a display currency', () => {
    expect(currencyForCountry('ZA')).toBe('ZAR');
    expect(currencyForCountry('US')).toBe('USD');
    expect(currencyForCountry('GB')).toBe('GBP');
    expect(currencyForCountry('DE')).toBe('EUR');
    expect(currencyForCountry('IE')).toBe('EUR');
    expect(currencyForCountry('BR')).toBe('USD');
    expect(currencyForCountry('XX')).toBe('USD');
  });

  it('uses a saved choice before location and language', () => {
    expect(resolveDisplayCurrency('GBP', 'ZA', 'en-ZA')).toBe('GBP');
    expect(resolveDisplayCurrency(null, 'ZA', 'en-US')).toBe('ZAR');
    expect(resolveDisplayCurrency(undefined, '', 'en-GB,en;q=0.9')).toBe('GBP');
    expect(resolveDisplayCurrency(null, null, 'en-ZA,en;q=0.9')).toBe('ZAR');
    expect(currencyFromAcceptLanguage('fr-FR,fr;q=0.9')).toBe('EUR');
    expect(currencyFromAcceptLanguage('en-US;q=0.5,de-DE;q=1')).toBe('EUR');
    expect(resolveDisplayCurrency(null, null, null)).toBe('USD');
  });

  it('shows indicative local currency without changing the ZAR price', () => {
    expect(formatDisplayPrice(199, 'ZAR')).toBe('R199');
    expect(formatDisplayPrice(199, 'USD')).toBe('$11.23');
    expect(formatDisplayPrice(399, 'EUR')).toBe('€21.03');
    expect(formatDisplayPrice(799, 'GBP')).toBe('£35.27');
    expect(formatDisplayPrice(1990, 'ZAR')).toBe('R1,990');
    expect(formatDisplayPrice(1990, 'USD')).toBe('$112.26');
  });
});
