// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import React from 'react';

export const LogoTextComponent = () => {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/postit-logo.png"
      alt="Postit"
      width={150}
      height={48}
      className="h-[40px] w-auto object-contain object-left"
    />
  );
};
