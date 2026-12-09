// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigurationChecker } from '@postitza/helpers/configuration/configuration.checker';

// Fail loudly rather than shipping a public "skip sign in" button.
if (
  process.env.NODE_ENV === 'production' &&
  process.env.DEV_AUTH_BYPASS === 'true'
) {
  throw new Error(
    'DEV_AUTH_BYPASS=true is not allowed in production. Remove it from the environment.'
  );
}

// Run before importing AppModule and creating services with external connections.
const checker = new ConfigurationChecker();
checker.readEnvFromProcess();
checker.check();
const criticalIssues = checker.getCriticalIssues();
if (process.env.NODE_ENV === 'production' && criticalIssues.length) {
  for (const issue of checker.getIssues()) {
    if (!criticalIssues.includes(issue)) {
      Logger.warn(issue, 'Configuration issue');
    }
  }
  throw new Error(
    `Backend startup blocked by critical configuration issues: ${criticalIssues.join(
      '; '
    )}`
  );
}

import { initializeSentry } from '@postitza/nestjs-libraries/sentry/initialize.sentry';
initializeSentry('backend', true);
import compression from 'compression';

import { loadSwagger } from '@postitza/helpers/swagger/load.swagger';
import { json } from 'express';
import { Runtime } from '@temporalio/worker';
Runtime.install({ shutdownSignals: [] });

process.env.TZ = 'UTC';

import cookieParser from 'cookie-parser';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

import { SubscriptionExceptionFilter } from '@postitza/backend/services/auth/permissions/subscription.exception';
import { PostValidationExceptionFilter } from '@postitza/backend/api/routes/posts.validation.exception';
import { HttpExceptionFilter } from '@postitza/nestjs-libraries/services/exception.filter';
import { startMcp } from '@postitza/nestjs-libraries/chat/start.mcp';

async function start() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    cors: {
      // The origin list below is explicit, never a wildcard, so allowing
      // credentials cannot open the API to other sites. CopilotKit's runtime
      // calls (and the cookie session generally) request with credentials, and
      // the browser blocks them without this header, whatever NOT_SECURED says.
      credentials: true,
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'auth',
        'showorg',
        'impersonate',
        'x-postitza-org',
        'x-postitza-include-deleted',
        'x-copilotkit-runtime-client-gql-version',
      ],
      exposedHeaders: [
        'reload',
        'onboarding',
        'activate',
        'x-copilotkit-runtime-client-gql-version',
        ...(process.env.NOT_SECURED ? ['auth', 'showorg', 'impersonate'] : []),
      ],
      origin: [
        process.env.FRONTEND_URL,
        ...(process.env.NODE_ENV !== 'production'
          ? ['http://localhost:6274']
          : []),
        ...(process.env.MAIN_URL ? [process.env.MAIN_URL] : []),
        // Optional: the Canva app calls the public API from its iframe origin
        // (browsers send it lowercase, e.g. https://app-aabbcc.canva-apps.com)
        ...(process.env.CANVA_APP_ORIGIN
          ? [
              process.env.CANVA_APP_ORIGIN.trim()
                .replace(/\/+$/, '')
                .toLowerCase(),
            ]
          : []),
      ],
    },
  });

  await startMcp(app);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
    })
  );

  app.use(['/copilot/{*splat}', '/posts'], (req: any, res: any, next: any) => {
    json({ limit: '50mb' })(req, res, next);
  });

  app.use(cookieParser());
  app.use(compression());
  app.useGlobalFilters(new SubscriptionExceptionFilter());
  app.useGlobalFilters(new PostValidationExceptionFilter());
  app.useGlobalFilters(new HttpExceptionFilter());

  loadSwagger(app);

  const port = process.env.PORT || 3000;

  await app.listen(port);

  // Keep idle connections open longer than the load balancer does (AWS ALB
  // idle timeout is 900s). Node's default of 5s lets the backend close a
  // connection the ALB is about to reuse, which the ALB returns as a 502.
  const server = app.getHttpServer();
  server.keepAliveTimeout = 905_000;
  server.headersTimeout = 906_000;

  console.log('Backend started successfully on port ' + port);

  // Keep warning-only diagnostics visible at the end of the startup log.
  reportConfiguration();

  Logger.log(`🚀 Backend is running on: http://localhost:${port}`);
}

function reportConfiguration() {
  if (checker.hasIssues()) {
    for (const issue of checker.getIssues()) {
      Logger.warn(issue, 'Configuration issue');
    }

    Logger.warn('Configuration issues found: ' + checker.getIssuesCount());
  } else {
    Logger.log('Configuration check completed without any issues');
  }
}

start().catch((error) => {
  Logger.error('Backend failed to start', error);
  process.exit(1);
});
