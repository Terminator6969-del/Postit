import { appendFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { EmailInterface } from './email.interface';

// Development-only provider: writes every message to a file instead of sending
// it, so signup activation and password reset can be exercised without an email
// account. The path is printed on boot and echoed per message.
export class ConsoleProvider implements EmailInterface {
  name = 'console';
  validateEnvKeys: string[] = [];

  async sendEmail(
    to: string,
    subject: string,
    html: string,
    emailFromName: string,
    emailFromAddress: string
  ) {
    const file = process.env.EMAIL_CONSOLE_FILE || join(tmpdir(), 'postitza-emails.log');
    const entry = [
      '='.repeat(70),
      `Date: ${new Date().toISOString()}`,
      `To: ${to}`,
      `From: ${emailFromName} <${emailFromAddress}>`,
      `Subject: ${subject}`,
      '',
      html,
      '',
    ].join('\n');

    appendFileSync(file, entry, 'utf-8');
    console.log(
      `[email:console] "${subject}" to ${to} written to ${file} (not delivered)`
    );

    return { provider: 'console', file };
  }
}
