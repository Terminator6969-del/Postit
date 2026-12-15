'use client';

export const Logo = () => {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/postit-icon.png?v=3"
      alt="Postit"
      width={60}
      height={60}
      className="mt-[8px] w-[60px] h-[60px]"
    />
  );
};
