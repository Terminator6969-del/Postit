#!/usr/bin/env node
// Post-deploy smoke test. Run it after `compose up` and after every release:
//
//   BASE_URL=https://postitza.co.za node deploy/smoke.mjs
//   BASE_URL=http://localhost:3000 FRONTEND_URL=http://localhost:4200 \
//     SMOKE_EMAIL=... SMOKE_PASSWORD=... node deploy/smoke.mjs
//
// It only uses public endpoints plus one login, and never writes data.

const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const frontend = (process.env.FRONTEND_URL || '').replace(/\/$/, '');
const email = process.env.SMOKE_EMAIL;
const password = process.env.SMOKE_PASSWORD;

const results = [];
const check = async (name, run) => {
  const started = Date.now();
  try {
    const detail = await run();
    results.push({ name, ok: true, ms: Date.now() - started, detail });
  } catch (error) {
    results.push({
      name,
      ok: false,
      ms: Date.now() - started,
      detail: error instanceof Error ? error.message : String(error),
    });
  }
};

const get = async (path) => {
  const response = await fetch(base + path);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response;
};

await check('api is reachable', async () => {
  const response = await get('/auth/can-register');
  return `HTTP ${response.status}`;
});

await check('dependencies are healthy', async () => {
  const response = await fetch(base + '/health');
  const body = await response.json().catch(() => ({}));
  if (!body.ok) {
    const broken = Object.entries(body.checks || {})
      .filter(([, value]) => !value.ok)
      .map(([name]) => name)
      .join(', ');
    throw new Error(broken ? `failing: ${broken}` : `HTTP ${response.status}`);
  }
  const timings = Object.entries(body.checks || {})
    .map(([name, value]) => `${name} ${value.ms}ms`)
    .join(', ');
  return timings;
});


if (frontend) {
  await check('pricing page renders', async () => {
    const html = await (await fetch(frontend + '/pricing')).text();
    if (!html.includes('R199')) throw new Error('no R199 on /pricing');
    if (html.toLowerCase().includes('start with team')) {
      throw new Error('the retired Team plan is still on the page');
    }
    return 'pricing rendered';
  });
}

if (email && password) {
  const login = await fetch(base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, provider: 'LOCAL' }),
  });
  const cookies = (login.headers.getSetCookie?.() || []).join('; ');

  await check('login works', async () => {
    if (!login.ok) throw new Error(`HTTP ${login.status}`);
    if (!cookies) throw new Error('no session cookie returned');
    return 'session issued';
  });

  const authed = (path) =>
    fetch(base + path, { headers: { cookie: cookies } });

  await check('credits endpoint answers', async () => {
    const body = await (await authed('/copilot/credits')).json();
    if (typeof body.credits !== 'number') throw new Error('no credits field');
    return body.total
      ? `${body.credits} of ${body.total} credits`
      : `${body.credits} credits (free plan)`;
  });

  await check('billing catalogue is ZAR', async () => {
    // Read from the authenticated endpoint: the catalogue is not public.
    const body = await (await authed('/user/subscription/tiers')).json();
    const tiers = Array.isArray(body) ? body : [];
    if (tiers.length !== 3) throw new Error(`${tiers.length} tiers, expected 3`);
    const standard = tiers.find((tier) => tier.tier === 'STANDARD');
    if (!standard || Number(standard.month) !== 199) {
      throw new Error('STANDARD is not R199');
    }
    if (standard.currency !== 'ZAR') throw new Error('not priced in ZAR');
    return tiers.map((tier) => `${tier.tier} R${tier.month}`).join(', ');
  });

  await check('webhooks endpoint answers', async () => {
    const response = await authed('/webhooks');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    return `${Array.isArray(body) ? body.length : 0} hooks`;
  });

  await check('billing capabilities answer', async () => {
    const body = await (await authed('/billing/capabilities')).json();
    return `checkout ${body.checkoutAvailable ? 'live' : 'not live yet'}`;
  });
} else {
  results.push({
    name: 'authenticated checks',
    ok: true,
    ms: 0,
    detail: 'skipped (set SMOKE_EMAIL and SMOKE_PASSWORD)',
  });
}

console.log(`\nSmoke test -- ${base}\n`);
for (const result of results) {
  console.log(
    `  ${result.ok ? 'PASS' : 'FAIL'}  ${result.name} -- ${result.detail} (${result.ms}ms)`
  );
}

const failed = results.filter((result) => !result.ok);
console.log('');
if (failed.length) {
  console.log(`${failed.length} check(s) failed.`);
  process.exit(1);
}
console.log('All checks passed.');
