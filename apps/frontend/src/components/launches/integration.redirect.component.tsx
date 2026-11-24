// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FC, useEffect } from 'react';
import { newDayjs } from '@postitza/frontend/components/layout/set.timezone';
export const IntegrationRedirectComponent: FC = () => {
  const offset = newDayjs().utcOffset();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const newUrl = `${pathname}/continue?${searchParams.toString()}&timezone=${offset}`;
  useEffect(() => {
    router.push(newUrl);
  }, [newUrl]);
  return null;
};
