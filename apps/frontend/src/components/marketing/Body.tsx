"use client";

import { useState } from "react";
import { CHANNEL_GRID } from "@postitza/frontend/components/marketing/data";

const AGENTIC_CARDS = [
  {
    title: "Plan with AI",
    desc: "Draft and refine captions right inside the composer, then send them straight to your calendar.",
    icon: "/svgs/agents/chatgpt.svg",
    box: "box-three",
    reverse: true,
    video: "/videos/chatgpt.mp4",
    poster: "/images/agentic/chatgpt.webp",
  },
  {
    title: "One calendar",
    desc: "Plan a week of posts in one place, then review everything in a single calendar.",
    icon: "/svgs/agents/claude.svg",
    box: "box-two",
    reverse: false,
    video: "/videos/claude-mcp.mp4",
    poster: "/images/agentic/claude.webp",
  },
  {
    title: "Cross-post",
    desc: "Write a post once and send it to Instagram, TikTok and Facebook together.",
    icon: "/svgs/agents/claude-code.svg",
    box: "box-one",
    reverse: true,
    video: "/videos/claude.mp4",
    poster: "/images/agentic/claude-code.webp",
  },
  {
    title: "Stay consistent",
    desc: "Keep your queue full by scheduling posts weeks ahead of time.",
    icon: "/svgs/agents/grok-bot.svg",
    box: "box-four",
    reverse: false,
    video: "/videos/grok-bot.mp4",
    poster: "/images/agentic/grok.webp",
  },
  {
    title: "Automate the routine",
    desc: "Let repeat posts and scheduled slots handle the routine while you focus on the work.",
    icon: "/svgs/agents/hermes.svg",
    box: "box-two",
    reverse: true,
    video: "/videos/hermes.mp4",
    poster: "/images/agentic/hermes.webp",
  },
  {
    title: "Preview each channel",
    desc: "Turn one idea into posts for each platform, with a preview before you publish.",
    icon: "/svgs/agents/muse.svg",
    box: "box-three",
    reverse: false,
    video: "/videos/muse.mp4",
    poster: "/images/agentic/muse.webp",
  },
];

const FEATURE_CARDS = [
  {
    tag: "planning",
    title: "Schedule everywhere at once",
    desc: "Write a post once and publish it to every channel you pick, on the schedule you set. Preview it all in a visual calendar before it goes out.",
    gradient: "bg-[linear-gradient(to_bottom_right,#4A0047,#B611B0)]",
    dir: "flex-col-reverse 2xl:flex-col",
    width: "2xl:w-[778px]",
    video: "/videos/scheduling.mp4",
    desktop: "/images/features/scheduling.webp",
    mobile: "/images/features/scheduling-mobile.webp",
    alt: "Schedule everywhere at once",
  },
  {
    tag: "writing",
    title: "Draft with AI",
    desc: "Write and refine captions in the composer, then schedule them to your channels without leaving the app.",
    gradient: "bg-[linear-gradient(to_bottom_right,#9033ED,#3C0078)]",
    dir: "flex-col-reverse 2xl:flex-col-reverse",
    width: "2xl:w-[530px]",
    video: "/videos/ai-agents.mp4",
    desktop: "/images/features/ai-agents.webp",
    mobile: "/images/features/ai-agents-mobile.webp",
    alt: "Draft with AI",
  },
  {
    tag: "AI Image",
    title: "Design it with AI",
    desc: "Design post images in a built-in, Canva-like editor, or generate them from a prompt with AI.",
    gradient: "box-blue",
    dir: "flex-col-reverse 2xl:flex-row 2xl:items-center",
    width: "2xl:w-[1320px]",
    video: "/videos/design-ai.mp4",
    desktop: "/images/features/design-ai.webp",
    mobile: "/images/features/design-ai-mobile.webp",
    alt: "Design it with AI",
  },
  {
    tag: "organizing",
    title: "Built for teams",
    desc: "Invite your team, assign posts, and keep every channel organized in one workspace.",
    gradient: "bg-[linear-gradient(to_bottom_right,#002584,#24005E)]",
    dir: "flex-col-reverse 2xl:flex-col",
    width: "2xl:w-[530px]",
    video: null,
    desktop: "/tools/Tool-Organizing.png",
    mobile: "/tools/Tool-Organizing-mobile.png",
    alt: "Built for teams",
  },
  {
    tag: "plugs",
    title: "Auto actions",
    desc: "Set a milestone, like 100 likes on a post, and PostitZA will auto-post, auto-like, or auto-comment for you, so your best content keeps picking up engagement.",
    gradient: "bg-[linear-gradient(to_bottom_right,#4C27E1,#2F007B)]",
    dir: "flex-col-reverse 2xl:flex-col-reverse",
    width: "2xl:w-[778px]",
    video: null,
    desktop: "/tools/Tool-Improvement.png",
    mobile: "/tools/Tool-Improvement.png",
    alt: "Auto actions",
  },
  {
    tag: "analytics",
    title: "Comprehensive analytics",
    desc: "See which posts and channels perform best, then double down on what works.",
    gradient: "bg-[linear-gradient(to_bottom_left,#7B08D5,#390053)]",
    dir: "flex-col-reverse 2xl:flex-row 2xl:items-center",
    width: "2xl:w-[1320px]",
    video: null,
    desktop: "/tools/Tool-Analytics.png",
    mobile: "/tools/Tool-Analytics-mobile.png",
    alt: "Comprehensive analytics",
  },
];

const WHO = [
  {
    icon: "/svgs/smiley.svg",
    title: "Creators",
    text: "Write a post once and schedule it to Instagram, TikTok, YouTube and Threads. Keep your calendar full without posting every day.",
  },
  {
    icon: "/svgs/briefcase.svg",
    title: "Small businesses",
    text: "Show up consistently on the channels your customers actually use. One calendar, one place to reply, no juggling seven apps.",
  },
  {
    icon: "/svgs/home.svg",
    title: "Agencies",
    text: "Give every client a clean workspace with their own channels, calendar and team members. Nothing gets crossed over.",
  },
];

// The cloned source ships this section with an empty container — the live
// site fills it from a database via react-fast-marquee. Recreate the same
// cards statically so the page matches.
const RESULT_CARDS = [
  { t: 'x2', s: 'Boost in engagement rate', i: 'Reddit', n: 'Lisa Anders', g: 'linear-gradient(to left, #1457db, #002ea6)' },
  { t: 'x4', s: 'Increase in traffic', i: 'Facebook', n: 'Cindy Goodman', g: 'linear-gradient(to left, #1427db, #002991)' },
  { t: '+15%', s: 'Followers', i: 'Dribbble', n: 'Larry Williams', g: 'linear-gradient(to left, #4714db, #260091)' },
  { t: '+50%', s: 'Increase in followers', i: 'Linkedin', n: 'Paula Wright', g: 'linear-gradient(to left, #5f14db, #260091)' },
  { t: '+3k', s: 'Saved per month', i: 'Instagram', n: 'Gilbert Ward', g: 'linear-gradient(to left, #6c10df, #410093)' },
  { t: '+20%', s: 'Followers', i: 'Youtube', n: 'Sherry Porter', g: 'linear-gradient(to left, #9110df, #4b0086)' },
  { t: '+10%', s: 'Grew following', i: 'TikTok', n: 'Raymond Harrison', g: 'linear-gradient(to left, #8d00bf, #5e008a)' },
  { t: '+3k', s: 'Followers', i: 'Linkedin', n: 'Frank Grant', g: 'linear-gradient(to left, #6c10df, #410093)' },
  { t: '2k', s: 'Saved per month', i: 'Reddit', n: 'Bernice Wilson', g: 'linear-gradient(to left, #9110df, #4b0086)' },
  { t: '+10%', s: 'Increase in impressions', i: 'TikTok', n: 'Joel Johnson', g: 'linear-gradient(to left, #8d00bf, #5e008a)' },
  { t: '+15%', s: 'Increase in engagement', i: 'Dribbble', n: 'Jason Smith', g: 'linear-gradient(to left, #ae19d7, #62007d)' },
  { t: '2x', s: 'Boost in engagement rate', i: 'Reddit', n: 'Sherry Porter', g: 'linear-gradient(to left, #ce27c6, #780072)' },
  { t: '3x', s: 'Increase in traffic', i: 'Instagram', n: 'Betty McGee', g: 'linear-gradient(to left, #dd1499, #7d0069)' },
  { t: '3k', s: 'Saved per month', i: 'Facebook', n: 'Jonathan Turner', g: 'linear-gradient(to left, #ce2777, #7d0052)' },
];

function ResultCard({ card }: { card: (typeof RESULT_CARDS)[number] }) {
  return (
    <div
      className="w-[160px] sm:w-[270px] p-3 sm:p-6 rounded-[12px] sm:rounded-[20px] space-y-2 sm:space-y-[14px] shrink-0"
      style={{ background: card.g }}
    >
      <div className="space-y-0 sm:space-y-[2px]">
        <p className="text-[20px] leading-[22px] sm:text-[34px] sm:leading-[37.4px] font-jakarta font-bold">{card.t}</p>
        <p className="text-[12px] leading-[15.62px] sm:text-[18px] sm:leading-[23.4px]">{card.s}</p>
      </div>
      <div className="flex items-center gap-2">
        <img src={`/svgs/socials/${card.i}.svg`} alt="" width={70} height={70} className="w-3 h-3 sm:w-6 sm:h-6" />
        <p className="text-[8px] leading-[9.6px] sm:text-[16px] sm:leading-[19.2px] opacity-60">{card.n}</p>
      </div>
    </div>
  );
}

export function TrustedBy() {
  return (
    <section className="flex flex-col items-center max-w-[1440px] px-0 space-y-[40px] sm:space-y-[60px] overflow-hidden">
      <p className="text-[22px] leading-[24.2px] sm:text-[34px] sm:leading-[37.4px] font-jakarta font-bold text-center">
        Trusted by customers all over the world
      </p>
      <div className="space-y-1 sm:space-y-3 max-w-full w-full">
        {[0, 1].map((row) => (
          <div className="lp-marquee" key={row}>
            <div className="lp-marquee-track" style={{ animationDirection: row === 0 ? 'normal' : 'reverse' }}>
              {[...RESULT_CARDS, ...RESULT_CARDS].map((card, i) => (
                <div key={i} className="flex gap-1 sm:gap-3 mr-1 sm:mr-3">
                  <ResultCard card={card} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function WhoIsFor() {
  return (
    <section className="py-[64px] sm:py-[120px] space-y-[40px] sm:space-y-[60px]">
      <h2>Who is PostitZA for?</h2>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-[40px] gap-y-[40px] w-full">
        {WHO.map((item) => (
          <div key={item.title} className="flex flex-col items-center h-full text-center">
            <img
              src={item.icon}
              alt=""
              width={120}
              height={120}
              className="w-[88px] h-[88px] sm:w-[104px] sm:h-[104px] -mt-[8px] mb-[8px] sm:mb-[10px]"
            />
            <h3 className="text-[22px] leading-[28px] sm:text-[30px] sm:leading-[38px] font-jakarta font-bold mb-[10px] sm:mb-[12px]">
              {item.title}
            </h3>
            <p className="max-w-[420px] text-[17px] leading-[25px] sm:text-[19px] sm:leading-[28px] font-normal text-white">
              {item.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DemoVideo() {
  const [playing, setPlaying] = useState(false);
  return (
    <section className="flex flex-col items-center space-y-[40px] sm:space-y-[60px] w-full">
      <div className="space-y-3 text-center">
        <h2 className="max-w-[768px]">See PostitZA in action</h2>
        <p className="text-[18px] leading-[23.44px] sm:text-[22px] sm:leading-[28.64px] text-white/80 max-w-[600px] mx-auto">
          Take a look at the calendar, composer and channel setup.
        </p>
      </div>
      <div className="w-full max-w-[900px] lg:max-w-[1100px] xl:max-w-[1280px] relative">
        <div className="absolute -inset-1 bg-[linear-gradient(to_right,#8217C3,#4C27E1,#B611B0)] rounded-[24px] blur-lg opacity-50" />
        <div className="relative aspect-video rounded-[20px] overflow-hidden border border-white/10 bg-black/50">
          {playing ? (
            <iframe
              className="absolute inset-0 w-full h-full"
              src="https://www.youtube-nocookie.com/embed/BdsCVvEYgHU?autoplay=1"
              title="PostitZA Demo Video"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button
              type="button"
              aria-label="Play video: PostitZA Demo Video"
              onClick={() => setPlaying(true)}
              className="group absolute inset-0 w-full h-full flex items-center justify-center cursor-pointer"
            >
              <img
                src="/images/demo-poster.jpg"
                alt=""
                className="absolute inset-0 w-full h-full object-cover"
              />
              <span
                aria-hidden="true"
                className="relative flex items-center justify-center w-[68px] h-[48px] rounded-[12px] bg-[#ff0033] group-hover:bg-[#ff1a49] transition-all"
              >
                <svg width="20" height="22" viewBox="0 0 20 22" fill="#fff" aria-hidden="true">
                  <path d="M0 0.5L20 11L0 21.5V0.5Z" />
                </svg>
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function Squiggle() {
  return (
    <svg
      width="66"
      height="70"
      viewBox="0 0 66 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      preserveAspectRatio="none"
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none max-sm:w-[51px] max-sm:h-[38px]"
      aria-hidden="true"
    >
      <path
        d="M54.0195 5.0508C42.1617 -0.614368 15.6244 -3.65939 4.33747 29.4818C-9.77114 70.9083 32.495 72.005 48.5847 65.5972C58.2116 61.7632 64.5001 52.3826 64.5001 38.8107C64.5001 27.1263 53.2631 4.68084 33.5001 8.00027"
        stroke="#FC7CFF"
        strokeWidth="3"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function AgenticGrid() {
  return (
    <section>
      <div className="mb-[60px] max-sm:mb-[40px] flex justify-center">
        <h2 className="max-w-[768px] whitespace-pre max-sm:whitespace-normal">
          {"Power Your Content\nwith "}
          <span className="relative inline-block">
            one
            <Squiggle />
          </span>{" "}
          calendar
        </h2>
      </div>
      <div className="grid grid-cols-2 max-sm:grid-cols-1 w-full gap-[12px]">
        {AGENTIC_CARDS.map((card) => (
          <div
            key={card.title}
            className={`flex gap-[40px] max-sm:gap-[20px] p-[40px] max-sm:p-[20px] rounded-[32px] max-sm:rounded-[24px] min-h-[636px] max-sm:min-h-0 flex-col ${card.box} ${
              card.reverse ? "max-sm:flex-col-reverse" : ""
            } ${card.reverse ? "" : "flex-col-reverse"}`}
          >
            <div className="flex flex-col gap-[16px] max-sm:gap-[12px]">
              <div className="flex items-center gap-[12px]">
                <img src={card.icon} alt="" width={38} height={38} className="w-[38px] h-[38px]" />
                <h3 className="font-jakarta font-semibold text-[38px] leading-[1.1] max-sm:text-[22px]">
                  {card.title}
                </h3>
              </div>
              <p className="font-dm text-[22px] max-sm:text-[18px] leading-normal text-white/90">{card.desc}</p>
            </div>
            <div className="relative w-full overflow-hidden rounded-[24px] max-sm:rounded-[16px] bg-black aspect-[574/400] mt-auto">
              <video
                className="absolute inset-0 w-full h-full object-cover"
                autoPlay
                muted
                loop
                playsInline
                poster={card.poster}
                src={card.video}
              />
            </div>
          </div>
        ))}

        <div className="col-span-2 max-sm:col-span-1 box-one rounded-[32px] max-sm:rounded-[24px] p-[40px] max-sm:p-[20px] flex items-center gap-[40px] max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-[20px] min-h-[430px] max-sm:min-h-0">
          <div className="flex flex-col gap-[16px] max-sm:gap-[12px] w-[375px] shrink-0 max-sm:w-full">
            <div className="flex flex-col gap-[20px] max-sm:flex-row max-sm:items-center max-sm:gap-[12px]">
              <img src="/svgs/agents/terminal.svg" alt="" width={44} height={44} className="w-[44px] h-[44px]" />
              <h3 className="font-jakarta font-semibold text-[38px] leading-[1.1] max-sm:text-[22px] max-w-[329px]">
                Your workflow
              </h3>
            </div>
            <p className="font-dm font-medium max-sm:font-normal text-[22px] max-sm:text-[18px] leading-normal text-white/80 max-sm:text-white/90 max-w-[312px] max-sm:max-w-none">
              PostitZA is self-hostable under AGPL-3.0, with your data and your own social accounts under your control.
            </p>
          </div>
          <div className="relative w-full overflow-hidden rounded-[24px] max-sm:rounded-[16px] bg-black flex-1 aspect-[825/350] max-sm:aspect-[574/400]">
            <video
              className="absolute inset-0 w-full h-full object-cover"
              autoPlay
              muted
              loop
              playsInline
              poster="/images/agentic/automate.webp"
              src="/videos/api.mp4"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function Features() {
  return (
    <section id="features" className="section-flush flex flex-col items-center space-y-10 sm:space-y-20">
      <div className="space-y-3 relative">
        <h2 className="max-w-[768px] max-sm:whitespace-pre">
          {"All the tools you need \n for social media \n growth in one place"}
        </h2>
        <img
          alt="All the tools you need for social media growth in one place"
          width={316}
          height={22}
          src="/media/inoneplace-underline.svg"
          className="block mobile:hidden md:block scale-[0.6] md:scale-100 absolute bottom-[-23px] right-[-28px] md:bottom-[-36px] md:right-[60px]"
        />
      </div>

      <div className="flex flex-col 2xl:flex-row 2xl:flex-wrap justify-center gap-2 sm:gap-3">
        {FEATURE_CARDS.map((card) => (
          <div
            key={card.title}
            className={`flex ${card.dir} justify-between p-5 sm:p-10 ${card.gradient} border border-white/10 rounded-[16px] sm:rounded-[32px] w-[335px] sm:w-[550px] gap-5 sm:gap-[38px] ${card.width}`}
          >
            <div className="space-y-4 sm:space-y-5">
              <div className="w-fit px-4 pt-[6px] pb-[7px] sm:pt-[8px] sm:pb-[9px] bg-white/15 rounded-full">
                <p className="text-[14px] leading-[18.23px] sm:text-[18px] sm:leading-[23.44px] font-medium text-white/80 uppercase">
                  {card.tag}
                </p>
              </div>
              <div className="space-y-3">
                <p className="text-balance text-[22px] leading-[24.2px] sm:text-[38px] sm:leading-[41.8px] font-jakarta font-semibold">
                  {card.title}
                </p>
                <p className="text-[18px] leading-[23.44px] sm:text-[22px] sm:leading-[28.64px] text-white/90 max-w-[570px]">
                  {card.desc}
                </p>
              </div>
            </div>
            <div className="relative w-full 2xl:max-w-[698px] 2xl:shrink-0">
              {card.video ? (
                <video
                  className="w-full h-auto block rounded-[8px]"
                  autoPlay
                  muted
                  loop
                  playsInline
                  poster={card.desktop}
                  src={card.video}
                />
              ) : (
                <>
                  <img src={card.desktop} alt={card.alt} className="hidden sm:block w-full h-auto rounded-[8px]" />
                  <img src={card.mobile} alt={`${card.alt} mobile`} className="sm:hidden w-full h-auto rounded-[8px]" />
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Channels() {
  return (
    <section id="channels" className="flex flex-col items-center space-y-10 sm:space-y-[60px]">
      <h2 className="max-w-[700px]">
        Publish to seven social media{" "}
        <span className="relative inline-block">
          channels
          <img
            alt=""
            aria-hidden="true"
            width={238}
            height={31}
            src="/media/providers-underline.svg"
            className="absolute left-1/2 -translate-x-1/2 top-full -mt-[6px] md:-mt-[2px] w-[140px] md:w-[238px] max-w-none h-auto pointer-events-none select-none"
          />
        </span>
      </h2>
      <p className="max-w-[700px] px-2 text-[18px] leading-[23.44px] sm:text-[22px] sm:leading-[28.64px] font-normal text-[#d1d1d1] text-center">
        Connect Instagram, TikTok, Facebook, YouTube, LinkedIn, Threads and Pinterest, and manage them all from one calendar.
      </p>

      <div className="flex flex-col gap-2 relative w-full">
        {CHANNEL_GRID.map((row, ri) => (
          <div key={ri} className="flex flex-wrap justify-center gap-2 md:gap-3">
            {row.map((name, ci) => (
              <div
                key={`${ri}-${ci}`}
                className="flex justify-center items-center w-[60px] h-[60px] md:w-[96px] md:h-[96px] xl:w-[128px] xl:h-[128px] border border-[#B491FF] border-opacity-15 rounded-[12px] md:rounded-[18px] xl:rounded-[24px] bg-[#190B30]"
              >
                <img
                  src={`/svgs/socials/${name}.svg`}
                  alt={name}
                  width={70}
                  height={70}
                  className="w-8 h-8 md:w-[52px] md:h-[52px] xl:w-[72px] xl:h-[72px]"
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function CtaBanner() {
  return (
    <section>
      <div
        className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-10 px-5 py-10 sm:p-[60px] rounded-[20px] w-full"
        style={{ backgroundColor: "#8217C3" }}
      >
        <div className="space-y-5 sm:space-y-4">
          <h3 className="text-left text-[30px] leading-[33px] sm:text-[48px] sm:leading-[52.8px] font-jakarta font-bold">
            Ready to get started?
          </h3>
          <p className="max-w-[620px] text-white text-left text-[18px] leading-[23.44px] sm:text-[22px] sm:leading-[28.64px] font-normal">
            Connect your channels and schedule your first post in minutes. No payment details needed to try the local build.
          </p>
        </div>
        <div className="relative">
          <div className="min-w-[192px]">
            <a
              className="flex items-center justify-center gap-[6px] whitespace-nowrap rounded-full transition-all bg-white hover:bg-pink text-black hover:text-white px-6 py-4 font-medium text-[16px] leading-[20.83px] sm:text-[19px] sm:leading-[25px] h-[57px]"
              href="/auth"
            >
              Get started
              <svg width="24" height="24" viewBox="0 0 25 25" className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="inherit" aria-hidden="true">
                <path d="M6.36768 17.4844L11.3677 12.4844L6.36768 7.48438M13.3677 17.4844L18.3677 12.4844L13.3677 7.48438" stroke="inherit" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
          <img
            alt="cta doodle"
            width={115}
            height={126}
            src="/media/doodle-cta.svg"
            className="absolute top-[-50px] left-[-130px] hidden lg:block"
          />
          <img
            alt="cta mobile doodle"
            width={87}
            height={93}
            src="/media/doodle-cta-mobile.svg"
            className="absolute top-[-36px] left-[156px] sm:top-[-30px] sm:left-[200px] block lg:hidden"
          />
        </div>
      </div>
    </section>
  );
}

// Upstream's "Wall of love" shows real tweets endorsing Postiz. Presenting
// those as PostitZA endorsements would be false, so show product facts in the
// same card layout instead.
const REASONS = [
  "Built in South Africa, priced in rand.",
  "Seven channels in one calendar.",
  "Schedule in Africa/Johannesburg time.",
  "Self-hostable under AGPL-3.0.",
  "Your data, your own social accounts.",
  "Free to explore in the local build.",
  "No payment details needed to try it.",
  "One composer for every platform.",
  "Give each client their own workspace.",
];

export function WallOfLove() {
  return (
    <section className="flex flex-col items-center gap-[60px]">
      <div className="flex flex-col-reverse sm:flex-row items-center gap-[13px]">
        <h2>Why PostitZA</h2>
        <img alt="" width={57} height={51} src="/media/heart.svg" />
      </div>
      <div className="w-full gap-3 columns-1 md:columns-2 lg:columns-3">
        {REASONS.map((reason) => (
          <div
            key={reason}
            className="block w-full border border-white/10 rounded-[20px] p-[29px] bg-[#1A1919]/60 mb-3 break-inside-avoid"
          >
            <p className="text-[18px] leading-[22.23px]">{reason}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
