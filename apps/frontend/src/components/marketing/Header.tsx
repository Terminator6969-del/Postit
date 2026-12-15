"use client";

import Link from "next/link";
import { useState } from "react";
export default function Header() {
  const [mobile, setMobile] = useState(false);

  return (
    <header className="items-center w-full bg-black fixed z-[9999] flex flex-col">
      <div className="flex justify-between items-center w-full max-w-[1440px] h-[60px] sm:h-[81px] lg:gap-[24px] px-[20px] sm:px-[60px] lg:px-[40px] xl:px-[60px] py-[16px] sm:py-[18px]">
        <div className="flex w-full lg:w-auto lg:shrink-0 justify-between items-center">
          <Link aria-label="Postit home" href="/" className="flex items-center">
            <img
              src="/postit-logo.png?v=2"
              alt="Postit"
              width={150}
              height={55}
              className="h-[34px] w-auto sm:h-[46px]"
            />
          </Link>
          <button
            aria-label="Open menu"
            className="block lg:hidden"
            onClick={() => setMobile(!mobile)}
          >
            <img src="/media/menu-open.svg" alt="" width={28} height={28} />
          </button>
        </div>

        <nav
          aria-label="Main"
          className="flex-row hidden lg:flex gap-[40px] xl:gap-[50px] whitespace-nowrap"
        >
          <ul className="contents">
            <li className="text-[16px] leading-[20.83px] hover:text-pink transition-all">
              <a href="/#channels">Channels</a>
            </li>
            <li className="text-[16px] leading-[20.83px] hover:text-pink transition-all">
              <a href="/#features">Features</a>
            </li>
            <li className="text-[16px] leading-[20.83px] hover:text-pink transition-all">
              <a href="/pricing">Pricing</a>
            </li>
            <li className="text-[16px] leading-[20.83px] hover:text-pink transition-all">
              <a href="/#faq">FAQ</a>
            </li>
          </ul>
        </nav>

        <div className="items-center gap-2 hidden lg:flex lg:shrink-0">
          <a
            className="flex items-center justify-center gap-[6px] w-fit h-fit whitespace-nowrap rounded-full transition-all border border-white hover:border-pink px-6 py-3 font-medium text-white text-[16px] leading-[20.83px] h-[48.63px]"
            href="/auth/login"
          >
            Log In
          </a>
          <div>
            <a
              className="flex items-center justify-center gap-[6px] w-fit h-fit whitespace-nowrap rounded-full transition-all bg-white hover:bg-pink px-6 py-3 font-medium text-black hover:text-white text-[16px] leading-[20.83px] h-[57px]"
              href="/auth"
            >
              Get started →
            </a>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobile ? (
        <div className="fixed top-[60px] sm:top-[81px] z-[99999] left-0 w-full h-[calc(100dvh-60px)] sm:h-[calc(100dvh-81px)] flex flex-col bg-black overflow-y-auto lg:hidden">
          <div className="p-5 space-y-4">
            <>
              
                <a href="/#channels" className="block text-[18px] hover:text-pink" onClick={() => setMobile(false)}>Channels</a>
                <a href="/#features" className="block text-[18px] hover:text-pink" onClick={() => setMobile(false)}>Features</a>
                <a href="/pricing" className="block text-[18px] hover:text-pink" onClick={() => setMobile(false)}>Pricing</a>
                <a href="/#faq" className="block text-[18px] hover:text-pink" onClick={() => setMobile(false)}>FAQ</a>
                <div className="flex flex-col gap-3 pt-4">
                  <a
                    className="flex items-center justify-center rounded-full border border-white px-6 py-3 font-medium text-white text-[16px]"
                    href="/auth/login"
                  >
                    Log In
                  </a>
                  <a
                    className="flex items-center justify-center rounded-full bg-white px-6 py-3 font-medium text-black text-[16px]"
                    href="/auth"
                  >
                    Get started
                  </a>
                </div>
              </>
          </div>
        </div>
      ) : null}
    </header>
  );
}
