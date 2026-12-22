# Regional pricing and currency

Plan prices are chosen by location and set in **USD, EUR, GBP or ZAR**.
`priceForCurrency(tier, period, currency)` in `pricing.za.ts` is the shared
price source for marketing, authenticated billing and checkout.

## Price book

| Plan | ZAR / month | USD / month | EUR / month | GBP / month |
|---|---:|---:|---:|---:|
| Standard | R199 | $29 | €27 | £23 |
| Pro | R399 | $59 | €55 | £47 |
| Ultimate | R799 | $119 | €111 | £95 |

Yearly is ten times the monthly price in every currency (the two-months-free
offer). South African prices and credit allowances are unchanged.

## Location detection

`displayCurrencyForLocation(country, acceptLanguage)` uses:

1. `cf-ipcountry` (Cloudflare) or `x-vercel-ip-country`
2. `Accept-Language` region
3. USD fallback

Mapping: ZA → ZAR; US → USD; GB → GBP; eurozone → EUR; everywhere else → USD.
The marketing and app root layouts read the same server headers, so SSR and
client hydration show the same prices. There is no manual currency picker or
pricing cookie: a visitor cannot select the cheaper ZAR book.

For checkout, `BillingController.subscribe` overwrites `body.currency` from
the request's country before calling the provider. Client-supplied currency
is ignored, and the Yoco provider computes the amount from the server-chosen
regional price.

## Settlement

Yoco settles in ZAR. `chargeZarForCurrency(tier, period, currency)` converts
the selected regional list price at the fixed rates in
`display.currency.ts` (USD 0.056412, EUR 0.05271, GBP 0.044144 per ZAR,
retrieved from `open.er-api.com/v6/latest/ZAR` on 22 December 2026). For
example, a USD Standard monthly price is charged as R514.08, and GBP Pro
monthly as R1,064.70. The regional list price is stored in Yoco checkout
metadata as `priceCurrency`, `listAmount` and `chargedZar`.

Update `ZAR_TO_DISPLAY_CURRENCY` and `CURRENCY_RATES_AS_OF` when the published
rates change. Display and settlement must share the same rates.

## Important limitation

Yoco still charges in **ZAR**. The marketing and billing copy tells customers
the checkout is charged in rand at the equivalent amount. International card
acceptance has not been confirmed with Yoco; the copy says card acceptance
and conversion fees depend on Yoco and the issuer. Before spending on global
ads, confirm that Yoco accepts the target country's cards or add an
international payment provider. Invoices/payment history remain in ZAR.
