"use client";

import { useState } from "react";
import type { Faq } from "@postitza/frontend/components/marketing/data";

export default function Faq({ faqs }: { faqs: Faq[] }) {
  // The live site renders all FAQs collapsed on first paint.
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="faq" className="flex flex-col lg:flex-row items-center lg:items-start gap-5 lg:gap-[60px]">
      <div className="flex flex-col space-y-[13px] items-center lg:items-start">
        <h2 className="max-w-[344px] text-center lg:text-left">Frequently asked questions</h2>
        <img alt="" width={228} height={62} src="/media/questions-underline.svg" className="max-w-none" />
      </div>

      <div className="flex-1 w-full space-y-[12px]">
        {faqs.map((faq, i) => {
          const isOpen = open === i;
          return (
            <div
              key={faq.q}
              className="p-[30px] flex flex-col flex-1 space-y-[20px] bg-[#1A1919]/60 border border-white/10 rounded-[20px] cursor-pointer"
              onClick={() => setOpen(isOpen ? null : i)}
            >
              <div className="flex justify-between cursor-pointer gap-2">
                <h3 className="select-none text-[20px] leading-[22px] sm:text-[24px] sm:leading-[26.4px] font-jakarta font-bold pr-2 text-left">
                  {faq.q}
                </h3>
                <button
                  aria-label={`arrow ${faq.q}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(isOpen ? null : i);
                  }}
                  className="shrink-0"
                >
                  <img
                    src="/media/chevron-up.svg"
                    alt=""
                    width={24}
                    height={24}
                    className={`w-6 h-6 transition-transform duration-200 ${isOpen ? "" : "rotate-180"}`}
                  />
                </button>
              </div>
              <div
                className={`text-left max-w-[780px] text-[#d1d1d1] content ${
                  isOpen ? "" : "hidden"
                }`}
                dangerouslySetInnerHTML={{ __html: faq.a }}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
