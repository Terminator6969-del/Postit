const mockCreate = jest.fn();
const mockListen = jest.fn();
const mockWarn = jest.fn();
const mockError = jest.fn();
const mockLoadAppModule = jest.fn();

jest.mock('@nestjs/common', () => ({
  Logger: { warn: mockWarn, log: jest.fn(), error: mockError },
  ValidationPipe: jest.fn(),
}));
jest.mock('@nestjs/core', () => ({ NestFactory: { create: mockCreate } }));
jest.mock('./app.module', () => {
  mockLoadAppModule();
  return { AppModule: class {} };
});
jest.mock('@postitza/nestjs-libraries/sentry/initialize.sentry', () => ({
  initializeSentry: jest.fn(),
}));
jest.mock('@temporalio/worker', () => ({ Runtime: { install: jest.fn() } }));
jest.mock('@postitza/helpers/swagger/load.swagger', () => ({
  loadSwagger: jest.fn(),
}));
jest.mock(
  '@postitza/backend/services/auth/permissions/subscription.exception',
  () => ({
    SubscriptionExceptionFilter: jest.fn(),
  })
);
jest.mock('@postitza/backend/api/routes/posts.validation.exception', () => ({
  PostValidationExceptionFilter: jest.fn(),
}));
jest.mock('@postitza/nestjs-libraries/services/exception.filter', () => ({
  HttpExceptionFilter: jest.fn(),
}));
jest.mock('@postitza/nestjs-libraries/chat/start.mcp', () => ({
  startMcp: jest.fn(),
}));

function startBackend() {
  jest.isolateModules(() => {
    require('./main');
  });
}

function finishStartup() {
  return new Promise<void>((resolve) => setImmediate(resolve));
}

describe('backend startup configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      NODE_ENV: 'production',
      ENCRYPTION_PROVIDER: 'local',
      ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
      PORT: '3000',
    };
    mockListen.mockReset().mockResolvedValue(undefined);
    mockCreate.mockResolvedValue({
      listen: mockListen,
      useGlobalPipes: jest.fn(),
      useGlobalFilters: jest.fn(),
      use: jest.fn(),
      getHttpServer: () => ({}),
    });
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    jest.restoreAllMocks();
  });

  it('fails before loading the application when production encryption is not configured', () => {
    delete process.env.ENCRYPTION_PROVIDER;

    expect(startBackend).toThrow('ENCRYPTION_PROVIDER');
    expect(mockLoadAppModule).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockListen).not.toHaveBeenCalled();
    expect(mockWarn).toHaveBeenCalledWith(
      'REDIS_URL not set',
      'Configuration issue'
    );
  });

  it('rejects malformed production encryption and billing secrets without echoing their values', () => {
    const invalidConfig = {
      ENCRYPTION_KEY: 'invalid-encryption-value!',
      BILLING_ENABLED: 'false',
      YOCO_SECRET_KEY: 'invalid-checkout-value!',
      YOCO_WEBHOOK_SECRET: 'invalid-webhook-value!',
    };
    Object.assign(process.env, invalidConfig);

    expect(startBackend).toThrow(
      new Error(
        'Backend startup blocked by critical configuration issues: ' +
          'ENCRYPTION_KEY must decode to 32 bytes from base64; ' +
          'YOCO_SECRET_KEY must be a Yoco checkout secret key (sk_live_ or sk_test_); ' +
          'YOCO_WEBHOOK_SECRET must be base64, optionally prefixed with whsec_'
      )
    );
    expect(JSON.stringify(mockWarn.mock.calls)).not.toMatch(
      /invalid-(?:encryption|checkout|webhook)-value/
    );
    expect(mockLoadAppModule).not.toHaveBeenCalled();
    expect(mockListen).not.toHaveBeenCalled();
  });

  it('blocks startup when billing is enabled and Yoco credentials are missing', () => {
    process.env.BILLING_ENABLED = 'true';

    expect(startBackend).toThrow(
      /YOCO_SECRET_KEY not set.*YOCO_WEBHOOK_SECRET not set/
    );
    expect(mockLoadAppModule).not.toHaveBeenCalled();
    expect(mockListen).not.toHaveBeenCalled();
  });

  it('listens in production with valid critical config and warning-only findings', async () => {
    process.env.BILLING_ENABLED = 'true';
    process.env.YOCO_SECRET_KEY = 'sk_live_test-checkout-key';
    process.env.YOCO_WEBHOOK_SECRET = 'whsec_d2ViaG9vay1zZWNyZXQ=';

    startBackend();
    await finishStartup();

    expect(mockListen).toHaveBeenCalledWith('3000');
    expect(mockWarn).toHaveBeenCalledWith(
      'REDIS_URL not set',
      'Configuration issue'
    );
  });

  it('does not enforce critical issues in development', async () => {
    process.env.NODE_ENV = 'development';
    process.env.BILLING_ENABLED = 'true';
    delete process.env.ENCRYPTION_PROVIDER;

    startBackend();
    await finishStartup();

    expect(mockListen).toHaveBeenCalledWith('3000');
    expect(mockWarn).toHaveBeenCalledWith(
      'YOCO_SECRET_KEY not set.',
      'Configuration issue'
    );
    expect(mockWarn).toHaveBeenCalledWith(
      'YOCO_WEBHOOK_SECRET not set.',
      'Configuration issue'
    );
  });

  it('exits non-zero when runtime app initialization rejects', async () => {
    const startupError = new Error('failed to resolve encryption key');
    mockListen.mockRejectedValueOnce(startupError);
    const exit = jest
      .spyOn(process, 'exit')
      .mockImplementation(() => undefined as never);

    startBackend();
    await finishStartup();

    expect(mockError).toHaveBeenCalledWith(
      'Backend failed to start',
      startupError
    );
    expect(exit).toHaveBeenCalledWith(1);
  });
});
