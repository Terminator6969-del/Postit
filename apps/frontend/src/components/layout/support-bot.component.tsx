'use client';

import { FC, useEffect, useRef, useState } from 'react';

// The number comes from the business details we submitted to Meta. Keep it
// overridable so support can move to a dedicated WhatsApp line without a code
// change.
const SUPPORT_WHATSAPP = (
  process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || '27699973243'
).replace(/\D/g, '');
const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@getpostit.co.za';

const WHATSAPP_URL = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
  'Hi Postit Support, I need help with...'
)}`;
const EMAIL_URL = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
  'Postit support request'
)}`;

export const SupportBot: FC = () => {
  const [open, setOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="fixed bottom-[20px] right-[20px] z-[600] flex flex-col items-end gap-[12px] text-white"
    >
      {open && (
        <div
          id="postit-support-options"
          role="dialog"
          aria-label="Postit support"
          className="w-[320px] max-w-[calc(100vw-40px)] overflow-hidden rounded-[22px] border border-[#4a2e66] bg-[#171223] text-white shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
        >
          <div className="relative flex items-center gap-[10px] px-[18px] pt-[14px]">
            <img
              src={
                reducedMotion
                  ? '/support/postit-bot-still.png'
                  : '/support/postit-bot.webp'
              }
              alt=""
              aria-hidden="true"
              width={84}
              height={84}
              className="h-[84px] w-[84px] shrink-0 object-contain"
            />
            <div className="min-w-0">
              <div className="text-[16px] font-[700] leading-[21px]">
                Postit Support
              </div>
              <p className="mt-[2px] text-[13px] leading-[18px] text-white opacity-70">
                Hi! How can we help you?
              </p>
            </div>
            <button
              type="button"
              aria-label="Close support options"
              onClick={() => setOpen(false)}
              className="absolute right-[10px] top-[10px] grid h-[28px] w-[28px] place-items-center rounded-full text-white opacity-60 hover:bg-white hover:bg-opacity-10 hover:opacity-100"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="flex flex-col gap-[8px] px-[18px] pb-[18px]">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-[46px] items-center justify-center gap-[10px] rounded-[12px] bg-[#25D366] text-[14px] font-[700] text-[#062b16] no-underline transition hover:brightness-110"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.8 14.02c-.24.69-1.43 1.32-1.97 1.39-.5.08-1.14.13-1.83-.11-.42-.13-.95-.31-1.64-.61-2.88-1.25-4.77-4.17-4.92-4.37-.15-.2-1.18-1.56-1.18-2.98s.75-2.11 1.02-2.4c.27-.3.59-.37.79-.37.2 0 .39 0 .57.01.18.01.42-.07.65.5.24.58.81 1.97.88 2.11.07.15.12.32.02.51-.1.2-.15.32-.3.49-.15.17-.31.37-.44.5-.15.14-.3.3-.13.59.17.3.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.36 1.46.3.15.47.13.65-.08.17-.2.75-.87.95-1.17.2-.3.4-.25.67-.15.28.1 1.76.83 2.06.98.3.15.5.22.57.35.08.13.08.75-.16 1.45z" />
              </svg>
              Chat on WhatsApp
            </a>

            <a
              href={EMAIL_URL}
              className="flex min-h-[52px] flex-col items-center justify-center gap-[1px] rounded-[12px] border border-[#5a3b7a] bg-[#211731] text-white no-underline transition hover:bg-[#2a1e3f]"
            >
              <span className="flex items-center gap-[10px] text-[14px] font-[600]">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                Email us
              </span>
              <span className="text-[12px] text-white opacity-60">
                {SUPPORT_EMAIL}
              </span>
            </a>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={
          open ? 'Close Postit support options' : 'Contact Postit support'
        }
        aria-expanded={open}
        aria-controls="postit-support-options"
        className="group relative grid h-[76px] w-[76px] place-items-center rounded-full border border-[#6c4599] bg-[#171223] shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-transform hover:scale-105"
      >
        <img
          src={
            reducedMotion
              ? '/support/postit-bot-still.png'
              : '/support/postit-bot.webp'
          }
          alt="Postit support robot"
          width={74}
          height={74}
          draggable={false}
          className="pointer-events-none h-[74px] w-[74px] select-none object-contain"
        />
      </button>
    </div>
  );
};
