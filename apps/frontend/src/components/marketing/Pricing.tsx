"use client";

import { useState } from "react";
import {
  pricingZa,
  zaPriceFor,
  zaTiers as allZaTiers,
  yearlySavingPercent,
  ZaTier,
} from "@postitza/nestjs-libraries/services/payment/pricing.za";
import {
  CURRENCY_RATES_AS_OF,
  DISPLAY_CURRENCIES,
  DISPLAY_CURRENCY_LABELS,
  DisplayCurrency,
  formatDisplayPrice,
} from "@postitza/nestjs-libraries/services/payment/display.currency";
import { useCurrency } from "@postitza/frontend/components/layout/currency.context";

type Period = "MONTHLY" | "YEARLY";

// Displayed cheapest first, which is also the order the cards read in.
const TIERS: ZaTier[] = ["STANDARD", "PRO", "ULTIMATE"];

const TAGLINES: Record<ZaTier, string> = {
  STANDARD: "For a creator running a few channels",
  PRO: "For agencies managing many channels",
  ULTIMATE: "For high-volume publishers",
};

const count = (value: number) =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

// The smallest discount on the page, so the toggle never promises more than
// the cheapest plan actually gives.
const yearlySaving = Math.min(...allZaTiers.map(yearlySavingPercent));

const perMonthOnYearly = (tier: ZaTier) => pricingZa[tier].year / 12;

const Check = () => (
  <svg
    viewBox="0 0 16 16"
    width="16"
    height="16"
    aria-hidden="true"
    className="shrink-0"
  >
    <path
      d="M2.5 8.5l3.5 3.5 7.5-8"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const Dash = () => (
  <span aria-hidden="true" className="text-white/25">
    &ndash;
  </span>
);

function planHighlights(tier: ZaTier) {
  const features = pricingZa[tier].features;
  const items = [
    `${features.channel} channels`,
    features.team_members ? "Unlimited team members" : "One seat",
    `${count(features.credits)} AI credits a month`,
    features.advanced_analytics
      ? "Advanced analytics and trend comparisons"
      : null,
    features.brand_kit
      ? "Brand Kit, weekly report and client approvals"
      : null,
    features.bulk_upload ? "CSV bulk upload" : null,
    features.research
      ? "Research suite: outlier research, hook generation and script breakdowns"
      : null,
    features.autoPost ? "Auto-post and repeat posts" : null,
    features.webhooks >= 1000
      ? "Unlimited webhooks"
      : `${features.webhooks} webhooks`,
    "Unlimited posts and scheduling",
    "Public API and analytics",
  ];

  return items.filter(Boolean) as string[];
}

function PlanCard({
  tier,
  period,
  featured,
}: {
  tier: ZaTier;
  period: Period;
  featured: boolean;
}) {
  const price = zaPriceFor(tier, period);
  const { currency } = useCurrency();

  return (
    <div
      className={[
        "relative flex flex-col gap-6 self-stretch rounded-[24px] p-6 text-left",
        featured
          ? "box-three border border-[#B491FF]/40"
          : "border border-[#B491FF]/15 bg-[#190B30]",
      ].join(" ")}
    >
      {featured && (
        <span className="absolute right-5 top-5 rounded-full bg-white/15 px-3 py-1 text-[13px] font-medium">
          Most popular
        </span>
      )}

      <div className="space-y-2">
        <h3 className="font-jakarta text-[24px] font-bold leading-[30px]">
          {tier.charAt(0) + tier.slice(1).toLowerCase()}
        </h3>
        <p className="min-h-[40px] text-[15px] leading-[22px] text-white/70">
          {TAGLINES[tier]}
        </p>
      </div>

      <div>
        <div className="flex items-baseline gap-1.5">
          <span className="font-jakarta text-[44px] font-bold leading-[48px] tracking-[-0.02em]">
            {formatDisplayPrice(price, currency)}
          </span>
          <span className="text-[15px] text-white/70">
            {period === "MONTHLY" ? "/ month" : "/ year"}
          </span>
        </div>
        <p className="mt-1 text-[14px] leading-[20px] text-white/55">
          {period === "MONTHLY"
            ? "Billed for one month"
            : `${formatDisplayPrice(perMonthOnYearly(tier), currency)} a month, paid once`}
        </p>
      </div>

      <ul className="flex flex-col gap-3 text-[15px] leading-[21px]">
        {planHighlights(tier).map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <span className="mt-0.5 text-[#C9A9FF]">
              <Check />
            </span>
            <span className="text-white/85">{item}</span>
          </li>
        ))}
      </ul>

      <a
        href={`/auth?plan=${tier}&period=${period}`}
        className={[
          // mt-auto keeps every card's button on the same line, whatever the
          // bullet count above it.
          "mt-auto flex h-[49px] items-center justify-center rounded-full text-[15px] font-medium transition-all",
          featured
            ? "bg-white text-black hover:bg-pink hover:text-white"
            : "border border-white/25 text-white hover:border-pink hover:text-pink",
        ].join(" ")}
      >
        Start with {tier.charAt(0) + tier.slice(1).toLowerCase()}
      </a>
    </div>
  );
}

function yesNo(value: boolean) {
  return value ? (
    <span className="inline-flex text-[#C9A9FF]">
      <Check />
    </span>
  ) : (
    <Dash />
  );
}

const webhookLabel = (count: number) =>
  count >= 1000 ? "Unlimited" : String(count);

const comparisons: {
  label: string;
  value: (tier: ZaTier, currency: DisplayCurrency) => string | boolean;
}[] = [
  {
    label: "Channels",
    value: (tier) => String(pricingZa[tier].features.channel),
  },
  {
    label: "Team members",
    value: (tier) => pricingZa[tier].features.team_members,
  },
  {
    label: "Monthly price",
    value: (tier, currency) =>
      formatDisplayPrice(pricingZa[tier].month, currency),
  },
  {
    label: "Yearly price",
    value: (tier, currency) =>
      formatDisplayPrice(pricingZa[tier].year, currency),
  },
  {
    label: "AI credits a month",
    value: (tier) => count(pricingZa[tier].features.credits),
  },
  {
    label: "Image generation",
    value: (tier) => pricingZa[tier].features.image_generator,
  },
  {
    label: "AI assistant",
    value: (tier) => pricingZa[tier].features.ai,
  },
  {
    label: "Research suite",
    value: (tier) => pricingZa[tier].features.research === true,
  },
  {
    label: "Webhooks",
    value: (tier) => webhookLabel(pricingZa[tier].features.webhooks),
  },
  {
    label: "Public API",
    value: (tier) => pricingZa[tier].features.public_api,
  },
  {
    label: "Auto-post and repeat posts",
    value: (tier) => pricingZa[tier].features.autoPost,
  },
  {
    label: "Community features",
    value: (tier) => pricingZa[tier].features.community_features,
  },
];

export default function Pricing({
  showIntro = true,
}: {
  // The dedicated /pricing page supplies its own h1 and supporting line, so the
  // section only adds the toggle, the cards and the comparison there.
  showIntro?: boolean;
} = {}) {
  const [period, setPeriod] = useState<Period>("MONTHLY");
  const { currency, setCurrency } = useCurrency();

  return (
    <section id="pricing" className="flex flex-col items-center">
      {showIntro && (
        <div className="max-w-[760px] space-y-5 text-center">
          <h2>Simple pricing, paid one period at a time</h2>
          <p className="text-[18px] font-normal leading-[23.44px] text-[#d1d1d1] sm:text-[22px] sm:leading-[28.64px]">
            {currency === "ZAR"
              ? "Pick a plan, pay for a month or a year with Yoco, and publish until the period ends. No card is kept on file, nothing renews on its own, and every price below is in rand."
              : "Prices are shown in your selected currency at indicative exchange rates. Pick a plan and pay for one month or year in South African rand via Yoco. No card is kept on file and nothing renews on its own."}
          </p>
        </div>
      )}

      <div
        className="mt-8 flex items-center gap-1 rounded-full border border-white/15 p-1"
        role="group"
        aria-label="Billing period"
      >
        {(["MONTHLY", "YEARLY"] as Period[]).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={period === option}
            onClick={() => setPeriod(option)}
            className={[
              "rounded-full px-5 py-2 text-[15px] font-medium transition-colors",
              period === option
                ? "bg-white text-black"
                : "text-white/70 hover:text-white",
            ].join(" ")}
          >
            {option === "MONTHLY" ? "Monthly" : "Yearly"}
            {option === "YEARLY" && (
              <span className="ml-2 text-[13px] opacity-70">
                save {yearlySaving}%
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-center gap-2 text-[14px] text-white/60">
        <label htmlFor="pricing-currency">Currency</label>
        <select
          id="pricing-currency"
          aria-label="Display currency"
          value={currency}
          onChange={(event) =>
            setCurrency(event.target.value as DisplayCurrency)
          }
          className="rounded-full border border-white/20 bg-[#190B30] px-3 py-1.5 text-[14px] text-white outline-none focus:border-white/50"
        >
          {DISPLAY_CURRENCIES.map((value) => (
            <option key={value} value={value}>
              {DISPLAY_CURRENCY_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-10 grid w-full auto-rows-fr gap-4 text-left md:grid-cols-2 xl:grid-cols-3">
        {TIERS.map((tier) => (
          <PlanCard
            key={tier}
            tier={tier}
            period={period}
            featured={tier === "PRO"}
          />
        ))}
      </div>

      <p className="mt-6 max-w-[720px] text-center text-[15px] leading-[22px] text-white/55">
        {currency === "ZAR"
          ? "Prices are in South African rand. Yoco accepts South African cards and instant EFT."
          : `Prices are shown in ${currency} at indicative exchange rates (${CURRENCY_RATES_AS_OF}). Checkout is charged in South African rand via Yoco. Card acceptance and any conversion fees depend on Yoco and your card issuer.`}
      </p>

      <div className="mt-20 w-full">
        <h3 className="text-center font-jakarta text-[26px] font-bold leading-[32px] sm:text-[32px] sm:leading-[38px]">
          Compare the plans
        </h3>
        <p className="mx-auto mt-3 max-w-[620px] text-center text-[15px] leading-[22px] text-white/60">
          Every plan includes unlimited posts, the calendar, analytics and the
          public API. Higher plans add channels, AI credits, clipping minutes
          and team seats.
        </p>

        <div className="mt-8 w-full overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-[15px]">
            <caption className="sr-only">
              Channels, AI credits and limits for each Postit plan, in the selected currency
            </caption>
            <thead>
              <tr>
                <th scope="col" className="w-[34%] p-3 text-left font-medium" />
                {TIERS.map((tier) => (
                  <th
                    key={tier}
                    scope="col"
                    className={[
                      "p-3 text-center font-jakarta text-[16px] font-bold",
                      tier === "PRO" ? "text-[#C9A9FF]" : "text-white",
                    ].join(" ")}
                  >
                    {tier.charAt(0) + tier.slice(1).toLowerCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {comparisons.map((row) => (
                <tr key={row.label} className="border-t border-white/10">
                  <th
                    scope="row"
                    className="py-3 pr-4 text-left font-normal text-white/70"
                  >
                    {row.label}
                  </th>
                  {TIERS.map((tier) => {
                    const value = row.value(tier, currency);
                    return (
                      <td
                        key={tier}
                        className={[
                          "py-3 text-center",
                          tier === "PRO" ? "bg-white/[0.04]" : "",
                        ].join(" ")}
                      >
                        {typeof value === "boolean" ? yesNo(value) : value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
