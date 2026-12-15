// Modified for Postit (fork of Postiz, AGPL-3.0). See NOTICE.
import React from 'react';

export const LogoTextComponent = () => {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/postit-logo.png?v=2"
      alt="Postit"
      width={150}
      height={55}
      className="h-[40px] w-auto object-contain object-left"
    />
  );
};
