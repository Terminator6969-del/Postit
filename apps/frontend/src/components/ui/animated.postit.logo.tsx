'use client';

import { FC } from 'react';

const EYE_OVERLAY_STYLE = {
  left: '31.1146%',
  top: '42.7136%',
  width: '10.0619%',
  height: '17.8392%',
};

export const AnimatedPostitLogo: FC<{
  className?: string;
  alt?: string;
  decorative?: boolean;
}> = ({ className = '', alt = 'Postit', decorative = false }) => (
  <span
    className={`relative inline-block ${className}`}
    style={{ aspectRatio: '1292 / 398' }}
    aria-hidden={decorative || undefined}
  >
    <img
      src="/postit-logo-base.png?v=1"
      alt={alt}
      width={1292}
      height={398}
      draggable={false}
      className="block h-full w-full object-contain"
    />
    <img
      src="/postit-logo-eyes.png?v=1"
      alt=""
      aria-hidden="true"
      width={130}
      height={71}
      draggable={false}
      className="postit-logo-eyes pointer-events-none absolute select-none"
      style={EYE_OVERLAY_STYLE}
    />
  </span>
);
