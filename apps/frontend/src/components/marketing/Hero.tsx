"use client";

import { useState } from "react";
import { HERO_SOCIALS } from "@postitza/frontend/components/marketing/data";

export default function Hero() {
  const [agentic, setAgentic] = useState(true);

  const desktopPoster = agentic ? "/videos/hero-agentic-poster.jpg" : "/videos/hero-poster.jpg";
  const mobilePoster = agentic ? "/videos/hero-mobile-agentic-poster.jpg" : "/videos/hero-mobile-poster.jpg";
  const videoSrc = agentic ? "/videos/hero-agentic.mp4" : "/videos/hero.mp4";

  return (
    <>
      <section className="section-hero space-y-[30px]">
        <div className="flex flex-col items-center">
          <div className="min-h-[12px] sm:min-h-[10px]" />

          <div className="max-w-[350px] sm:max-w-[1054px] xl:max-w-none">
            <h1>
              Plan, schedule and publish<br className="max-sm:hidden" /> social posts
            </h1>
          </div>

          <div className="mt-[18px] flex flex-wrap items-center justify-center gap-x-[12px] gap-y-[4px] sm:mt-[24px]">
            <span className="text-[13px] font-medium uppercase tracking-[0.22em] text-white/40 sm:text-[15px]">
              OR
            </span>
            <a
              href="/auth"
              className="group inline-flex items-center gap-[6px] rounded-full text-[15px] font-medium text-white transition-colors hover:text-pink sm:text-[18px]"
            >
              <img
                src="/agents/bloub-look.webp"
                alt=""
                aria-hidden="true"
                width={56}
                height={56}
                draggable={false}
                className="h-[48px] w-[48px] object-contain sm:h-[56px] sm:w-[56px]"
              />
              <span className="underline decoration-white/25 underline-offset-[5px] transition-colors group-hover:decoration-pink">
                Let the agent do it for you
              </span>
            </a>
          </div>

          <div className="min-h-[24px] sm:min-h-[32px]" />

          <p className="max-w-[335px] text-balance sm:max-w-[771px] text-[18px] leading-[23.44px] sm:text-[22px] sm:leading-[28.64px] font-normal text-[#d1d1d1] text-center">
            Postit is a social media scheduler built in South Africa. Write once, schedule to seven channels,
            and review everything in one visual calendar.
          </p>
        </div>

        <div className="flex justify-center">
          <a
            className="flex items-center justify-center gap-[6px] whitespace-nowrap rounded-full transition-all bg-white hover:bg-pink text-black hover:text-white pl-[24px] pr-[16px] py-[12px] font-medium text-[16px] leading-[20.83px] sm:text-[19px] sm:leading-[25px] sm:pl-8 sm:pr-6 sm:py-4 h-[57px]"
            href="/auth"
          >
            Get started for free
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-[16px] sm:gap-[24px]">
          {HERO_SOCIALS.map((name) => (
            <img
              key={name}
              src={`/svgs/socials/${name}.svg`}
              alt={name}
              width={70}
              height={70}
              className="w-[48px] h-[48px] sm:w-[64px] sm:h-[64px] mx-auto"
            />
          ))}
        </div>

        <img
          alt=""
          width={243}
          height={200}
          src="/media/doodle-main-left.svg"
          className="hidden lg:block absolute top-[120px] left-0 pointer-events-none"
        />
        <img
          alt=""
          width={243}
          height={187}
          src="/media/doodle-main-right.svg"
          className="hidden lg:block absolute top-[120px] right-0 pointer-events-none"
        />
      </section>

      <section className="section-demo">
        <div className="mb-[18px] flex gap-[8px] h-[53px] p-[6px] justify-center items-center text-[16px] max-sm:text-[12px]">
          <div>One calendar</div>
          <button
            aria-label="Toggle scheduling mode"
            className="p-[2px] w-[36px] h-[20px] rounded-[100px] relative transition-colors"
            style={{ backgroundColor: "#FC69FF" }}
            onClick={() => setAgentic((v) => !v)}
          >
            <span className="w-full h-full block relative">
              <span
                className="absolute top-0 w-[16px] h-[16px] bg-white rounded-full transition-[left]"
                style={{ left: agentic ? 0 : 16 }}
              />
            </span>
          </button>
          <div>Seven channels</div>
        </div>

        <div className="w-full bg-cover rounded-[16px] sm:rounded-[32px] overflow-hidden relative">
          <div className="relative">
            <picture>
              <source media="(min-width: 641px)" srcSet={desktopPoster} width={1920} height={1018} />
              <img
                src={mobilePoster}
                width={1062}
                height={1080}
                alt=""
                aria-hidden="true"
                decoding="async"
                fetchPriority="high"
                className="w-full h-auto block"
              />
            </picture>
            <video
              key={videoSrc}
              className="absolute inset-0 w-full h-full object-cover"
              autoPlay
              muted
              loop
              playsInline
              poster={desktopPoster}
              src={videoSrc}
            />
          </div>
        </div>
      </section>

    </>
  );
}
