#!/usr/bin/env node
// Pre-deploy check for Postit. Run it on the server, from the repo root,
// before `docker compose up` (or before starting pm2):
//
//   node deploy/preflight.mjs
//
// It reads .env, refuses the settings that silently break production, and
// proves the database, Redis and Temporal are actually reachable from this
// machine. Exit code 1 means do not start.

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];
const warnings = [];
// Before `docker compose up`, the database, Redis and Temporal do not exist on
// the host yet, so their probes can only pass once the stack is running. Pass
// --config-only to check the settings first and prove connectivity afterwards
// (inside the app container, or with the full check).
const configOnly = process.argv.includes('--config-only');

function parseEnv(file) {
  const out = {};
  for (const raw of readFileSync(file, 'utf-8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

const envFile = resolve(root, '.env');
let env;
if (existsSync(envFile)) {
  env = { ...parseEnv(envFile), ...process.env };
} else if (process.env.DATABASE_URL) {
  // Inside the app container the settings come from the environment, not a file.
  warnings.push('No .env file; checking the process environment instead');
  env = { ...process.env };
} else {
  console.error('No .env found at ' + envFile);
  process.exit(1);
}
const isProduction = env.NODE_ENV === 'production';

function require_(key, detail) {
  if (!env[key]?.trim()) {
    failures.push(`${key} is not set${detail ? ` (${detail})` : ''}`);
    return false;
  }
  return true;
}

// A non-empty string is truthy in JavaScript, so BILLING_ENABLED="false" would
// otherwise enable billing and demand Yoco keys. Accept the spellings people
// actually write for off.
function flag(key) {
  const value = (env[key] || '').trim().toLowerCase();
  return !!value && !['false', '0', 'no', 'off'].includes(value);
}

function check(key, ok, message) {
  if (!ok) failures.push(message ?? `${key} is invalid`);
}

// --- runtime -------------------------------------------------------------
const major = Number(process.versions.node.split('.')[0]);
if (major !== 22) {
  warnings.push(
    `Node ${process.versions.node} is running; the project targets 22.x. Outbound requests may fail with "invalid onError method".`
  );
}

// --- core settings -------------------------------------------------------
for (const key of [
  'DATABASE_URL',
  'REDIS_URL',
  'JWT_SECRET',
  'FRONTEND_URL',
  'MAIN_URL',
  'NEXT_PUBLIC_BACKEND_URL',
  'BACKEND_INTERNAL_URL',
]) {
  require_(key);
}

check(
  'JWT_SECRET',
  !env.JWT_SECRET || env.JWT_SECRET.length >= 32,
  'JWT_SECRET should be at least 32 characters'
);

if (isProduction) {
  if (env.DEV_AUTH_BYPASS === 'true' || env.NEXT_PUBLIC_DEV_AUTH_BYPASS === 'true') {
    failures.push(
      'DEV_AUTH_BYPASS is true: the backend refuses to start in production with it'
    );
  }

  if (!['local', 'aws-kms'].includes(env.ENCRYPTION_PROVIDER)) {
    failures.push('ENCRYPTION_PROVIDER must be local or aws-kms in production');
  }
  require_('ENCRYPTION_KEY', 'social tokens are encrypted with it');

  with_(['FRONTEND_URL', 'MAIN_URL'], (key) => {
    check(
      key,
      (env[key] || '').startsWith('https://'),
      `${key} must be https in production`
    );
  });
}

function with_(keys, fn) {
  keys.forEach(fn);
}

// --- billing -------------------------------------------------------------
if (flag('BILLING_ENABLED')) {
  require_('YOCO_SECRET_KEY', 'billing is enabled');
  require_('YOCO_WEBHOOK_SECRET', 'billing is enabled');

  if (!/^sk_(live|test)_[A-Za-z0-9_-]+$/.test(env.YOCO_SECRET_KEY || '')) {
    failures.push('YOCO_SECRET_KEY must be a Yoco key (sk_live_ or sk_test_)');
  }

  const webhookSecret = (env.YOCO_WEBHOOK_SECRET || '').replace(/^whsec_/, '');
  if (webhookSecret && !Buffer.from(webhookSecret, 'base64').length) {
    failures.push('YOCO_WEBHOOK_SECRET must be base64');
  }

  if (isProduction && (env.YOCO_SECRET_KEY || '').startsWith('sk_test_')) {
    warnings.push(
      'YOCO_SECRET_KEY is a test key: checkouts will not charge anyone'
    );
  }
}

// --- email ---------------------------------------------------------------
const emailProvider = (env.EMAIL_PROVIDER || '').toLowerCase();
if (emailProvider === 'console') {
  const message =
    'EMAIL_PROVIDER=console writes mail to a file and delivers nothing';
  if (isProduction) failures.push(message);
  else warnings.push(message);
} else if (!emailProvider) {
  warnings.push(
    'EMAIL_PROVIDER is not set: activation and password-reset emails will not be sent'
  );
} else {
  require_('EMAIL_FROM_ADDRESS');
  require_('EMAIL_FROM_NAME');
  if (emailProvider === 'resend') require_('RESEND_API_KEY');
}

// --- connectivity --------------------------------------------------------
function tcp(target, label, port) {
  return new Promise((done) => {
    const socket = net.connect({ host: target, port }, () => {
      socket.destroy();
      done({ label, ok: true });
    });
    socket.setTimeout(4000);
    socket.on('timeout', () => {
      socket.destroy();
      done({ label, ok: false, error: 'timed out' });
    });
    socket.on('error', (error) => {
      done({ label, ok: false, error: error.message });
    });
  });
}

function fromUrl(value) {
  try {
    const url = new URL(value);
    return {
      host: url.hostname,
      port: Number(url.port || (url.protocol === 'redis:' ? 6379 : 5432)),
    };
  } catch {
    return null;
  }
}

const probes = [];
const database = fromUrl(env.DATABASE_URL || '');
if (database) probes.push(['database', database]);
const redis = fromUrl(env.REDIS_URL || '');
if (redis) probes.push(['redis', redis]);
const temporal = (env.TEMPORAL_ADDRESS || 'localhost:7233').split(':');
probes.push([
  'temporal',
  { host: temporal[0], port: Number(temporal[1] || 7233) },
]);

const results = configOnly
  ? []
  : await Promise.all(
      probes.map(([label, target]) => tcp(target.host, label, target.port))
    );

for (const result of results) {
  if (!result.ok) {
    failures.push(`${result.label} is not reachable (${result.error})`);
  }
}

// --- report --------------------------------------------------------------
console.log('');
console.log(`Postit preflight --" ${new Date().toISOString()}`);
console.log(`Node ${process.versions.node}`);
console.log('');

if (configOnly) {
  console.log(
    '  SKIP  connectivity checks (--config-only); run once more after the stack is up'
  );
}

for (const result of results) {
  console.log(
    `  ${result.ok ? 'OK  ' : 'FAIL'}  ${result.label}${
      result.ok ? '' : ` --" ${result.error}`
    }`
  );
}

if (warnings.length) {
  console.log('');
  for (const warning of warnings) console.log(`  WARN  ${warning}`);
}

if (failures.length) {
  console.log('');
  for (const failure of failures) console.log(`  FAIL  ${failure}`);
  console.log('');
  console.log(`Not safe to start: ${failures.length} problem(s).`);
  process.exit(1);
}

console.log('');
console.log('All checks passed. Safe to start the stack.');
