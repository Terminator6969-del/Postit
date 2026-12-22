import {
  currencyForCountry,
  currencyFromAcceptLanguage,
  displayCurrencyForLocation,
  formatCurrencyAmount,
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

  it('uses location before language', () => {
    expect(displayCurrencyForLocation('ZA', 'en-US')).toBe('ZAR');
    expect(displayCurrencyForLocation('', 'en-GB,en;q=0.9')).toBe('GBP');
    expect(displayCurrencyForLocation(null, 'en-ZA,en;q=0.9')).toBe('ZAR');
    expect(currencyFromAcceptLanguage('fr-FR,fr;q=0.9')).toBe('EUR');
    expect(currencyFromAcceptLanguage('en-US;q=0.5,de-DE;q=1')).toBe('EUR');
    expect(displayCurrencyForLocation(null, null)).toBe('USD');
  });

  it('formats fixed regional list prices in their own currency', () => {
    expect(formatCurrencyAmount(29, 'USD')).toBe('$29');
    expect(formatCurrencyAmount(59, 'USD')).toBe('$59');
    expect(formatCurrencyAmount(27, 'EUR')).toBe('€27');
    expect(formatCurrencyAmount(23, 'GBP')).toBe('£23');
    expect(formatCurrencyAmount(199, 'ZAR')).toBe('R199');
    expect(formatCurrencyAmount(1990, 'ZAR')).toBe('R1,990');
    expect(formatCurrencyAmount(290 / 12, 'USD')).toBe('$24.17');
  });
});
