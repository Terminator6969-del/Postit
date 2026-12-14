import { ConfigurationChecker } from './configuration.checker';

const validConfig = {
  DATABASE_URL: 'postgresql://user:password@localhost:5432/postitza',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'test-jwt-secret',
  MAIN_URL: 'https://postitza.example',
  FRONTEND_URL: 'http://localhost:4200',
  NEXT_PUBLIC_BACKEND_URL: 'https://api.postitza.example',
  BACKEND_INTERNAL_URL: 'http://backend:3000',
  STORAGE_PROVIDER: 'local',
};

function configure(overrides: Record<string, string | undefined> = {}) {
  const checker = new ConfigurationChecker();
  checker.cfg = { ...validConfig, ...overrides };
  checker.check();
  return checker;
}

function check(overrides?: Record<string, string | undefined>) {
  return configure(overrides).getIssues();
}

describe('ConfigurationChecker', () => {
  it('allows the baseline configuration without encryption or billing', () => {
    expect(check()).toEqual([]);
    expect(check({ ENCRYPTION_PROVIDER: '', BILLING_ENABLED: '' })).toEqual([]);
  });

  it.each([undefined, ''])(
    'requires an encryption provider only in production (%p)',
    (ENCRYPTION_PROVIDER) => {
      const checker = configure({
        NODE_ENV: 'production',
        ENCRYPTION_PROVIDER,
        REDIS_URL: '',
      });
      expect(checker.getCriticalIssues()).toEqual([
        'ENCRYPTION_PROVIDER must be set to local or aws-kms in production',
      ]);
      expect(checker.getIssues()).toEqual([
        'REDIS_URL not set',
        ...checker.getCriticalIssues(),
      ]);
      expect(
        configure({
          NODE_ENV: 'development',
          ENCRYPTION_PROVIDER,
        }).getCriticalIssues()
      ).toEqual([]);
    }
  );

  it.each(['NOT_SECURED=true', 'NOT_SECURED=1'])(
    'blocks an insecure cookie flag in production (%s)',
    (flag) => {
      const [key, value] = flag.split('=');
      const checker = configure({
        NODE_ENV: 'production',
        ENCRYPTION_PROVIDER: 'local',
        ENCRYPTION_KEY: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
        [key]: value,
      });

      expect(checker.getCriticalIssues()).toEqual([
        'NOT_SECURED is set: session cookies would not be Secure or httpOnly in production. Remove it from the server environment.',
      ]);
    }
  );

  it('ignores NOT_SECURED outside production', () => {
    expect(
      configure({ NODE_ENV: 'development', NOT_SECURED: 'true' }).getCriticalIssues()
    ).toEqual([]);
  });

  it.each(['redis://localhost:6379', 'rediss://:password@cache.example:6380/'])(
    'accepts %s as a Redis URL',
    (REDIS_URL) => {
      expect(check({ REDIS_URL })).toEqual([]);
    }
  );

  it.each([undefined, ''])(
    'reports an unset Redis URL only once (%p)',
    (REDIS_URL) => {
      expect(check({ REDIS_URL })).toEqual(['REDIS_URL not set']);
    }
  );

  it.each([
    'not-a-url',
    'redis://',
    'rediss:cache.example',
    'REDISS://cache.example',
    ' rediss://cache.example',
  ])('rejects an invalid Redis URL (%s)', (REDIS_URL) => {
    expect(check({ REDIS_URL })).toEqual(['REDIS_URL is not a valid URL']);
  });

  it('rejects a different Redis URL protocol', () => {
    expect(check({ REDIS_URL: 'http://localhost:6379/' })).toEqual([
      'REDIS_URL must start with redis:// or rediss://',
    ]);
  });

  it.each([
    'MAIN_URL',
    'FRONTEND_URL',
    'NEXT_PUBLIC_BACKEND_URL',
    'BACKEND_INTERNAL_URL',
  ])('requires %s to be an HTTP(S) URL', (key) => {
    expect(check({ [key]: undefined })).toEqual([
      expect.stringContaining(`${key} not set.`),
    ]);
    expect(check({ [key]: 'https:postitza.example' })).toEqual([
      `${key} is not a valid URL`,
    ]);
    expect(check({ [key]: 'ftp://postitza.example' })).toEqual([
      `${key} must start with http:// or https://`,
    ]);
  });

  it('keeps the trailing-slash check for valid application and database URLs', () => {
    expect(
      check({
        MAIN_URL: 'https://postitza.example/',
        DATABASE_URL: 'postgresql://localhost/postitza/',
      })
    ).toEqual([
      'DATABASE_URL should not end with /',
      'MAIN_URL should not end with /',
    ]);
  });

  it('only reports a parse error for malformed application or database URLs', () => {
    expect(
      check({ MAIN_URL: 'https://', DATABASE_URL: 'relative/path/' })
    ).toEqual([
      'DATABASE_URL is not a valid URL',
      'MAIN_URL is not a valid URL',
    ]);
  });

  it('requires the local key even when encryption is read-only', () => {
    expect(
      check({ ENCRYPTION_PROVIDER: 'local', ENCRYPTION_READ_ONLY: 'true' })
    ).toEqual([expect.stringContaining('ENCRYPTION_KEY not set.')]);
    expect(
      check({ ENCRYPTION_PROVIDER: 'local', ENCRYPTION_KEY: 'dGVzdA==' })
    ).toEqual(['ENCRYPTION_KEY must decode to 32 bytes from base64']);
    expect(
      check({
        ENCRYPTION_PROVIDER: 'local',
        ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
      })
    ).toEqual([]);
  });

  it('rejects corrupt base64 local keys even when Node decodes them to 32 bytes', () => {
    const key = Buffer.alloc(32).toString('base64');
    expect(
      check({ ENCRYPTION_PROVIDER: 'local', ENCRYPTION_KEY: `${key}!` })
    ).toEqual(['ENCRYPTION_KEY must decode to 32 bytes from base64']);
    expect(
      check({
        ENCRYPTION_PROVIDER: 'local',
        ENCRYPTION_KEY: key.replace(/=+$/, ''),
      })
    ).toEqual([]);
    expect(
      check({ ENCRYPTION_PROVIDER: 'local', ENCRYPTION_KEY: '  ' })
    ).toEqual(['ENCRYPTION_KEY not set.']);
  });

  it('requires the AWS KMS region and encrypted data key instead of the local key', () => {
    expect(check({ ENCRYPTION_PROVIDER: 'aws-kms' })).toEqual([
      expect.stringContaining('ENCRYPTION_KMS_REGION not set.'),
      expect.stringContaining('ENCRYPTION_KMS_DATA_KEY not set.'),
    ]);

    const kmsConfig = {
      ENCRYPTION_PROVIDER: 'aws-kms',
      ENCRYPTION_KMS_REGION: 'af-south-1',
      ENCRYPTION_KMS_DATA_KEY: 'Y2lwaGVydGV4dA==',
    };
    expect(check(kmsConfig)).toEqual([]);
    expect(
      check({ ...kmsConfig, ENCRYPTION_KMS_ACCESS_KEY: 'test-access-key' })
    ).toEqual([
      expect.stringContaining('ENCRYPTION_KMS_SECRET_ACCESS_KEY not set.'),
    ]);
    expect(
      check({
        ...kmsConfig,
        ENCRYPTION_KMS_ACCESS_KEY: 'test-access-key',
        ENCRYPTION_KMS_SECRET_ACCESS_KEY: 'test-secret-key',
      })
    ).toEqual([]);
  });

  it('reports malformed KMS config without exposing its contents', () => {
    expect(
      check({
        ENCRYPTION_PROVIDER: 'aws-kms',
        ENCRYPTION_KMS_REGION: 'af-south-1\n',
        ENCRYPTION_KMS_DATA_KEY: 'secret-value!',
        ENCRYPTION_KMS_SECRET_ACCESS_KEY: 'test-secret-key',
      })
    ).toEqual([
      'ENCRYPTION_KMS_REGION is not a valid region identifier',
      'ENCRYPTION_KMS_DATA_KEY must be base64',
      'ENCRYPTION_KMS_ACCESS_KEY not set.',
    ]);
  });

  it('rejects an unknown encryption provider', () => {
    expect(check({ ENCRYPTION_PROVIDER: 'kms' })).toEqual([
      'ENCRYPTION_PROVIDER must be local or aws-kms when set',
    ]);
  });

  it.each(['true', 'false'])(
    'reports missing Yoco credentials when BILLING_ENABLED=%s',
    (BILLING_ENABLED) => {
      expect(check({ BILLING_ENABLED })).toEqual([
        expect.stringContaining('YOCO_SECRET_KEY not set.'),
        expect.stringContaining('YOCO_WEBHOOK_SECRET not set.'),
      ]);
      expect(
        check({
          BILLING_ENABLED,
          YOCO_SECRET_KEY: 'sk_test_test-checkout-key',
          YOCO_WEBHOOK_SECRET: 'whsec_d2ViaG9vay1zZWNyZXQ=',
        })
      ).toEqual([]);
    }
  );

  it('only checks Yoco secrets when billing is enabled and accepts base64 without a prefix', () => {
    const credentials = {
      YOCO_SECRET_KEY: 'private-value!',
      YOCO_WEBHOOK_SECRET: 'whsec_@',
    };
    expect(check(credentials)).toEqual([]);
    expect(check({ ...credentials, BILLING_ENABLED: 'true' })).toEqual([
      'YOCO_SECRET_KEY must be a Yoco checkout secret key (sk_live_ or sk_test_)',
      'YOCO_WEBHOOK_SECRET must be base64, optionally prefixed with whsec_',
    ]);
    expect(
      check({
        BILLING_ENABLED: 'true',
        YOCO_SECRET_KEY: 'sk_live_test-checkout-key',
        YOCO_WEBHOOK_SECRET: 'd2ViaG9vay1zZWNyZXQ',
      })
    ).toEqual([]);
  });
});
