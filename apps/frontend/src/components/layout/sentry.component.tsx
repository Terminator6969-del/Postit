// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
'use client';

import { FC, ReactNode, useEffect } from 'react';
import { useVariables } from '@postitza/react/helpers/variable.context';
import { initializeSentryClient } from '@postitza/react/sentry/initialize.sentry.client';

export const SentryComponent: FC<{ children: ReactNode }> = ({ children }) => {
  const { sentryDsn: dsn, environment } = useVariables();

  useEffect(() => {
    if (!dsn) {
      return;
    }

    initializeSentryClient(environment, dsn);
  }, [dsn]);

  // Always render children - don't block the app
  return <>{children}</>;
};
