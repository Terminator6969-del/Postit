// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { initializeSentryServer } from '@postitza/react/sentry/initialize.sentry.server';

initializeSentryServer(process.env.NODE_ENV!, process.env.NEXT_PUBLIC_SENTRY_DSN!);
