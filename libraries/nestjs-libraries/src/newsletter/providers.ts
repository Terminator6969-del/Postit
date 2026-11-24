// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { BeehiivProvider } from '@postitza/nestjs-libraries/newsletter/providers/beehiiv.provider';
import { EmailEmptyProvider } from '@postitza/nestjs-libraries/newsletter/providers/email-empty.provider';
import { ListmonkProvider } from '@postitza/nestjs-libraries/newsletter/providers/listmonk.provider';

export const newsletterProviders = [
  new BeehiivProvider(),
  new ListmonkProvider(),
  new EmailEmptyProvider(),
];
