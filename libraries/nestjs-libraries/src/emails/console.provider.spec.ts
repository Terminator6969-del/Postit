import { existsSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { ConsoleProvider } from './console.provider';

describe('console email provider', () => {
  const file = join(tmpdir(), `postitza-email-test-${Date.now()}.log`);
  const previous = process.env.EMAIL_CONSOLE_FILE;

  beforeEach(() => {
    process.env.EMAIL_CONSOLE_FILE = file;
  });

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.EMAIL_CONSOLE_FILE;
    } else {
      process.env.EMAIL_CONSOLE_FILE = previous;
    }
    if (existsSync(file)) {
      rmSync(file);
    }
  });

  it('writes the message where a developer can read it', async () => {
    const provider = new ConsoleProvider();

    const result = await provider.sendEmail(
      'someone@example.com',
      'Reset your password',
      '<a href="http://localhost:4200/auth/forgot/token">here</a>',
      'PostitZA',
      'hello@postitza.dev'
    );

    expect(result).toEqual({ provider: 'console', file });
    const written = readFileSync(file, 'utf-8');
    expect(written).toContain('To: someone@example.com');
    expect(written).toContain('Subject: Reset your password');
    expect(written).toContain('/auth/forgot/token');
  });

  it('appends instead of overwriting, so a whole flow stays readable', async () => {
    const provider = new ConsoleProvider();

    await provider.sendEmail('a@example.com', 'First', '<p>one</p>', 'P', 'f@x');
    await provider.sendEmail('b@example.com', 'Second', '<p>two</p>', 'P', 'f@x');

    const written = readFileSync(file, 'utf-8');
    expect(written).toContain('Subject: First');
    expect(written).toContain('Subject: Second');
  });
});
