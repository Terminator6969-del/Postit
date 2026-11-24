// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC } from 'react';
import { fromUtc } from '@postitza/frontend/components/layout/set.timezone';
export const UtcToLocalDateRender: FC<{
  date: string;
  format: string;
}> = (props) => {
  const { date, format } = props;
  return <>{fromUtc(date).format(format)}</>;
};
