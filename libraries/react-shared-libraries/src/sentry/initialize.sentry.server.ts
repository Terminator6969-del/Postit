// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import * as Sentry from '@sentry/nextjs';
import { initializeSentryBasic } from '@postitza/react/sentry/initialize.sentry.next.basic';

export const initializeSentryServer = (environment: string, dsn: string) =>
  initializeSentryBasic(environment, dsn, {});
