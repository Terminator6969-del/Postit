#!/usr/bin/env node
// Deploy one image tag with a health gate and rollback.
//
//   IMAGE_TAG=<sha> node deploy/release.mjs
//   IMAGE_TAG=<sha> node deploy/release.mjs --dry-run
//
// Steps: pull, recreate the app container, wait for /health, run the smoke test,
// and put the previous tag back if either fails. The server never builds.
//
// Environment:
//   IMAGE_TAG      tag to deploy (default: latest)
//   DOMAIN         public domain, used for the health check (default localhost:3000)
//   COMPOSE_FILE   default deploy/docker-compose.image.yaml
//   HEALTH_URL     override the health URL completely
//   SKIP_SMOKE     set to 1 to skip the smoke test

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const dryRun = process.argv.includes('--dry-run');
const composeFile = process.env.COMPOSE_FILE || 'deploy/docker-compose.image.yaml';
const domain = process.env.DOMAIN;
const tag = process.env.IMAGE_TAG || 'latest';
const stateFile = '.release-tag';

const healthUrl =
  process.env.HEALTH_URL ||
  (domain ? `https://${domain}/api/health` : 'http://localhost:3000/health');

const run = (args, options = {}) => {
  const printable = args.join(' ');
  if (dryRun) {
    console.log(`  [dry-run] ${printable}`);
    return '';
  }
  return execFileSync(args[0], args.slice(1), {
    stdio: options.capture ? 'pipe' : 'inherit',
    encoding: 'utf-8',
    env: { ...process.env, IMAGE_TAG: tag },
  });
};

const compose = (...args) => ['docker', 'compose', '-f', composeFile, ...args];

const previous = existsSync(stateFile)
  ? readFileSync(stateFile, 'utf-8').trim()
  : '';

const waitForHealth = async (seconds = 120) => {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(healthUrl);
      const body = await response.json().catch(() => ({}));
      if (response.ok && body.ok) return true;
      console.log(`  health: HTTP ${response.status}`);
    } catch (error) {
      console.log(`  health: ${error instanceof Error ? error.message : error}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 4000));
  }
  return false;
};

console.log(`Releasing ${tag} (previous: ${previous || 'none'})`);
if (dryRun) console.log('Dry run: nothing will change.\n');

run(compose('pull', 'app'));
run(compose('up', '-d', '--no-deps', 'app'));

const healthy = dryRun ? true : await waitForHealth();
if (!healthy) {
  console.error('New tag never became healthy.');
  if (previous && !dryRun) {
    console.error(`Rolling back to ${previous}`);
    execFileSync('docker', compose('up', '-d', '--no-deps', 'app'), {
      stdio: 'inherit',
      env: { ...process.env, IMAGE_TAG: previous },
    });
  }
  process.exit(1);
}

if (!process.env.SKIP_SMOKE && !dryRun) {
  try {
    execFileSync('node', ['deploy/smoke.mjs'], {
      stdio: 'inherit',
      env: {
        ...process.env,
        BASE_URL: domain ? `https://${domain}/api` : 'http://localhost:3000',
        FRONTEND_URL: domain ? `https://${domain}` : '',
      },
    });
  } catch (error) {
    console.error('Smoke test failed after deploy.');
    if (previous) {
      console.error(`Rolling back to ${previous}`);
      execFileSync('docker', compose('up', '-d', '--no-deps', 'app'), {
        stdio: 'inherit',
        env: { ...process.env, IMAGE_TAG: previous },
      });
    }
    process.exit(1);
  }
}

if (!dryRun) {
  writeFileSync(stateFile, tag);
  // Each app image is several GB, so pruning the old one after a successful
  // release keeps repeated deploys from filling the disk before the daily
  // prune cron runs.
  try {
    execFileSync('docker', ['image', 'prune', '-af'], { stdio: 'inherit' });
  } catch (error) {
    console.warn(
      'Could not prune unused Docker images (the daily prune cron still runs).'
    );
  }
}
console.log(`Released ${tag}.`);
