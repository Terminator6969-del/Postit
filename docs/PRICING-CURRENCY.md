# Multi-currency pricing display

Plan prices stay in the ZAR catalogue (`pricingZa`). Marketing and billing
views display a converted amount for the visitor's location.

## Detection

`resolveDisplayCurrency(savedCurrency, country, acceptLanguage)` uses:

1. `postit_currency` cookie (manual choice from the currency selector)
2. `cf-ipcountry` (Cloudflare) or `x-vercel-ip-country`
3. `Accept-Language` region
4. USD fallback

Mapping: ZA → ZAR; US → USD; GB → GBP; eurozone → EUR; everywhere else → USD.
The header detector runs in the marketing and app root layouts, so the first
server render and client hydration use the same amount.

## Display rates

Indicative exchange rates are from `open.er-api.com/v6/latest/ZAR` on
22 December 2026:

- USD: 0.056412 per ZAR
- EUR: 0.05271 per ZAR
- GBP: 0.044144 per ZAR

This means R199 / R399 / R799 display as about $11.23 / $22.51 / $45.07,
€10.49 / €21.03 / €42.12, or £8.78 / £17.61 / £35.27. When rates change,
update `ZAR_TO_DISPLAY_CURRENCY` and `CURRENCY_RATES_AS_OF` in
`display.currency.ts`.

## Billing boundary

**Checkout is still in ZAR through Yoco.** Converted amounts are labelled
indicative and both pricing and billing surfaces tell the customer the charge
is in rand. International card acceptance has not been confirmed; the copy
says acceptance and conversion fees depend on Yoco and the issuer. The
checkout request and analytics event keep the exact ZAR amount. Adding
USD/EUR/GBP charging needs a merchant account / international payment
provider; this change does not enable it.

The currency selector is in the marketing pricing section. It writes the
one-year `postit_currency` cookie and updates every price on the page.
Invoices and payment history remain in the currency actually charged (ZAR).
