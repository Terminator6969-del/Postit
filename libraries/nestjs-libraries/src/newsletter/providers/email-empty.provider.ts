// Modified for PostitZA (fork of Postiz, AGPL-3.0). See NOTICE.
import { NewsletterInterface } from '@postitza/nestjs-libraries/newsletter/newsletter.interface';

export class EmailEmptyProvider implements NewsletterInterface {
  name = 'empty';
  async register(email: string) {
    console.log('Could have registered to newsletter:', email);
  }
}
