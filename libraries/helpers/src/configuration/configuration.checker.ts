import { readFileSync, existsSync } from 'fs';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

// Node's decoder silently drops invalid characters. Compare against the
// canonical encoding, allowing omitted padding, before trusting the bytes.
function decodeBase64(value: string): Buffer | undefined {
  const decoded = Buffer.from(value, 'base64');
  const encoded = decoded.toString('base64');
  if (
    decoded.length &&
    (value === encoded || value === encoded.replace(/=+$/, ''))
  ) {
    return decoded;
  }
}

export class ConfigurationChecker {
  cfg: dotenv.DotenvParseOutput;
  issues: string[] = [];
  private criticalIssues: string[] = [];

  readEnvFromFile() {
    const envFile = resolve(__dirname, '../../../.env');

    if (!existsSync(envFile)) {
      console.error('Env file not found!: ', envFile);
      return;
    }

    const handle = readFileSync(envFile, 'utf-8');

    this.cfg = dotenv.parse(handle);
  }

  readEnvFromProcess() {
    this.cfg = process.env;
  }

  check() {
    this.issues = [];
    this.checkNodeVersion();
    this.checkDatabaseServers();
    this.checkNonEmpty('JWT_SECRET');
    for (const key of [
      'MAIN_URL',
      'FRONTEND_URL',
      'NEXT_PUBLIC_BACKEND_URL',
      'BACKEND_INTERNAL_URL',
    ]) {
      this.checkIsValidUrl(key, { protocols: ['http:', 'https:'] });
    }
    this.checkNonEmpty('STORAGE_PROVIDER', 'Needed to setup storage.');
    this.criticalIssues = [
      ...this.checkEncryption(),
      ...this.checkYoco(),
      ...this.checkEmail(),
      ...this.checkInsecureDevFlags(),
    ];
    this.issues.push(...this.criticalIssues);
  }

  // Every Node major ships a different undici inside the global `fetch`, while
  // our SSRF dispatcher is built from the standalone undici package. On a
  // mismatch every outbound provider call fails with "invalid onError method",
  // which reads like a network problem. Warn, but keep serving.
  checkNodeVersion() {
    const actual = process.versions.node.split('.')[0];
    if (actual !== '22') {
      console.warn(
        `Running Node ${process.versions.node}; this project targets Node 22.x. ` +
          'Outbound requests may fail with "invalid onError method" on other majors.'
      );
    }
  }

  checkNonEmpty(key: string, description?: string): boolean {    const v = this.get(key);

    if (!description) {
      description = '';
    }

    if (!v) {
      this.issues.push(key + ' not set. ' + description);
      return false;
    }

    if (v.length === 0) {
      this.issues.push(key + ' is empty.' + description);
      return false;
    }

    return true;
  }

  get(key: string): string | undefined {
    return this.cfg[key as keyof typeof this.cfg];
  }

  checkDatabaseServers() {
    this.checkRedis();
    this.checkIsValidUrl('DATABASE_URL');
  }

  checkRedis() {
    if (!this.get('REDIS_URL')) {
      this.issues.push('REDIS_URL not set');
      return;
    }

    this.checkIsValidUrl('REDIS_URL', {
      protocols: ['redis:', 'rediss:'],
      allowTrailingSlash: true,
    });
  }

  checkIsValidUrl(
    key: string,
    {
      protocols,
      allowTrailingSlash = false,
    }: { protocols?: string[]; allowTrailingSlash?: boolean } = {}
  ) {
    if (!this.checkNonEmpty(key)) {
      return;
    }

    const urlString = this.get(key);
    let url: URL;
    try {
      url = new URL(urlString);
    } catch {
      this.issues.push(key + ' is not a valid URL');
      return;
    }

    if (protocols) {
      if (!protocols.includes(url.protocol)) {
        const schemes = protocols
          .map((protocol) => `${protocol}//`)
          .join(' or ');
        this.issues.push(`${key} must start with ${schemes}`);
        return;
      }

      // URL normalizes the prefix, but ioredis uses the raw `rediss://` prefix to enable TLS.
      if (!url.hostname || !urlString.startsWith(`${url.protocol}//`)) {
        this.issues.push(key + ' is not a valid URL');
        return;
      }
    }

    if (!allowTrailingSlash && urlString.endsWith('/')) {
      this.issues.push(key + ' should not end with /');
    }
  }

  private checkEncryption(): string[] {
    const issues: string[] = [];
    switch (this.get('ENCRYPTION_PROVIDER')) {
      case 'local': {
        const key = this.get('ENCRYPTION_KEY');
        if (!key?.trim()) {
          issues.push('ENCRYPTION_KEY not set.');
        } else if (decodeBase64(key)?.length !== 32) {
          issues.push('ENCRYPTION_KEY must decode to 32 bytes from base64');
        }
        break;
      }
      case 'aws-kms': {
        const region = this.get('ENCRYPTION_KMS_REGION');
        const dataKey = this.get('ENCRYPTION_KMS_DATA_KEY');
        if (!region?.trim()) {
          issues.push('ENCRYPTION_KMS_REGION not set.');
        } else if (/[^a-z0-9-]/.test(region)) {
          issues.push('ENCRYPTION_KMS_REGION is not a valid region identifier');
        }
        if (!dataKey?.trim()) {
          issues.push('ENCRYPTION_KMS_DATA_KEY not set.');
        } else if (!decodeBase64(dataKey)) {
          issues.push('ENCRYPTION_KMS_DATA_KEY must be base64');
        }

        // With neither explicit credential, the AWS default credential chain is used.
        const accessKey = this.get('ENCRYPTION_KMS_ACCESS_KEY');
        const secretKey = this.get('ENCRYPTION_KMS_SECRET_ACCESS_KEY');
        if (accessKey || secretKey) {
          for (const [key, value] of [
            ['ENCRYPTION_KMS_ACCESS_KEY', accessKey],
            ['ENCRYPTION_KMS_SECRET_ACCESS_KEY', secretKey],
          ]) {
            if (!value?.trim()) {
              issues.push(`${key} not set.`);
            } else if (/\s/.test(value)) {
              issues.push(`${key} must not contain whitespace`);
            }
          }
        }
        break;
      }
      case undefined:
      case '':
        if (this.get('NODE_ENV') === 'production') {
          issues.push(
            'ENCRYPTION_PROVIDER must be set to local or aws-kms in production'
          );
        }
        break;
      default:
        issues.push('ENCRYPTION_PROVIDER must be local or aws-kms when set');
    }
    return issues;
  }

  // The environment under test is the parsed config first, falling back to the
  // live process; the checker is used both against files and against a stub.
  private isProduction() {
    return (this.get('NODE_ENV') || process.env.NODE_ENV) === 'production';
  }

  // NOT_SECURED turns off the Secure/httpOnly flags on the session cookie and
  // exposes auth headers through CORS. It exists for local http only; a laptop
  // .env copied to a server would silently downgrade every session.
  private checkInsecureDevFlags(): string[] {
    if (!this.isProduction()) {
      return [];
    }

    const issues: string[] = [];
    const insecure = (this.get('NOT_SECURED') || '').toLowerCase();
    if (insecure && insecure !== 'false' && insecure !== '0') {
      issues.push(
        'NOT_SECURED is set: session cookies would not be Secure or httpOnly in production. Remove it from the server environment.'
      );
    }

    return issues;
  }

  // The console provider writes mail to a file and delivers nothing. Useful
  // locally, catastrophic in production: customers would never receive their
  // activation or password-reset link.
  private checkEmail(): string[] {
    if (process.env.NODE_ENV !== 'production') {
      return [];
    }

    const provider = (this.get('EMAIL_PROVIDER') || '').toLowerCase();

    if (provider === 'console') {
      return [
        'EMAIL_PROVIDER=console does not deliver email; use resend, ses or nodemailer in production.',
      ];
    }

    if (!provider) {
      this.issues.push(
        'EMAIL_PROVIDER is not set: activation and password-reset emails will not be sent.'
      );
    }

    return [];
  }

  private checkYoco(): string[] {
    // The application enables billing for any non-empty value.
    if (!this.get('BILLING_ENABLED')) {
      return [];
    }

    const issues: string[] = [];
    const secretKey = this.get('YOCO_SECRET_KEY');
    if (!secretKey?.trim()) {
      issues.push('YOCO_SECRET_KEY not set.');
    } else if (
      /\s/.test(secretKey) ||
      !/^sk_(?:live|test)_[A-Za-z0-9_-]+$/.test(secretKey)
    ) {
      issues.push(
        'YOCO_SECRET_KEY must be a Yoco checkout secret key (sk_live_ or sk_test_)'
      );
    }

    const webhookSecret = this.get('YOCO_WEBHOOK_SECRET');
    if (!webhookSecret?.trim()) {
      issues.push('YOCO_WEBHOOK_SECRET not set.');
    } else if (!decodeBase64(webhookSecret.replace(/^whsec_/, ''))) {
      issues.push(
        'YOCO_WEBHOOK_SECRET must be base64, optionally prefixed with whsec_'
      );
    }
    return issues;
  }

  getCriticalIssues() {
    return this.criticalIssues;
  }

  hasIssues() {
    return this.issues.length > 0;
  }

  getIssues() {
    return this.issues;
  }

  getIssuesCount() {
    return this.issues.length;
  }
}
