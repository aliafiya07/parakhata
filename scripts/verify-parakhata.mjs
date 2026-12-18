import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Geniffy } from 'geniffy';

const ROOT = process.cwd();
const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function loadDotEnvLocal() {
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return {};
  const out = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
    }
  }
  return out;
}

const dotEnv = loadDotEnvLocal();
const GENIFFY_KEY = process.env.GENIFFY_API_KEY || dotEnv.GENIFFY_API_KEY || '';
const tempDbPath = path.join(os.tmpdir(), `parakhata-test-${Date.now()}.db`);
const tempShopId = `shop_para_test_${Date.now()}`;

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still starting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

async function api(route, init) {
  const res = await fetch(`${BASE_URL}${route}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const json = await res.json();
  return { status: res.status, ok: res.ok, json };
}

function startServer(envOverrides) {
  const nextBin = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');
  return spawn(process.execPath, [nextBin, 'start', '-p', String(PORT), '-H', '127.0.0.1'], {
    cwd: ROOT,
    env: {
      ...process.env,
      ...envOverrides,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function stopServer(proc) {
  if (!proc || proc.killed) return;
  proc.kill();
  await new Promise((resolve) => {
    proc.once('exit', resolve);
    setTimeout(resolve, 3000);
  });
}

async function run() {
  const sharedEnv = {
    PARAKHATA_DB_PATH: tempDbPath,
    PARAKHATA_SHOP_ID: tempShopId,
    GENIFFY_API_KEY: GENIFFY_KEY,
  };

  let server = startServer(sharedEnv);
  try {
    await waitForServer(`${BASE_URL}/api/health`);

    const health = await api('/api/health');
    assert.equal(health.ok, true);
    assert.equal(health.json.status, 'ok');
    assert.equal(health.json.shopId, tempShopId);

    // TEST 1: Rina baseline order Rs. 700, paid Rs. 250 => outstanding Rs. 450
    console.log('Running TEST 1: Rina baseline order Rs. 700, paid Rs. 250 -> Rs. 450 due...');
    const rinaProfile1 = await api('/api/customers/c-rina');
    assert.equal(rinaProfile1.ok, true);
    assert.equal(rinaProfile1.json.customer.totalPurchases, 700);
    assert.equal(rinaProfile1.json.customer.totalPayments, 250);
    assert.equal(rinaProfile1.json.customer.outstanding, 450);

    // Also verify fresh customer full flow (draft -> confirm -> partial payment -> outstanding = 450)
    const createdCust = await api('/api/customers', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Buyer',
        phone: 'TEST-9111111111',
        address: '10 Park Street, Kolkata',
        preferredLanguage: 'en',
      }),
    });
    assert.equal(createdCust.status, 201);
    const buyerId = createdCust.json.customer.id;
    const draftBuyer = await api('/api/orders/draft', {
      method: 'POST',
      body: JSON.stringify({
        customerId: buyerId,
        message: '5 kg atta, 1 L mustard oil, 2 kg dal, 2 kg potato',
      }),
    });
    assert.equal(draftBuyer.ok, true);
    assert.equal(draftBuyer.json.draft.total, 700);
    // Before confirmation, outstanding must still be 0
    assert.equal((await api(`/api/customers/${buyerId}`)).json.customer.outstanding, 0);

    const confirmedBuyer = await api('/api/orders/confirm', {
      method: 'POST',
      body: JSON.stringify({
        customerId: buyerId,
        originalMessage: draftBuyer.json.draft.originalMessage,
        language: 'en',
        items: draftBuyer.json.draft.items,
      }),
    });
    assert.equal(confirmedBuyer.status, 201);
    assert.equal(confirmedBuyer.json.outstanding, 700);

    const partPay = await api('/api/payments', {
      method: 'POST',
      body: JSON.stringify({
        customerId: buyerId,
        amount: 250,
        method: 'cash',
        idempotencyKey: 'test1-pay-250',
      }),
    });
    assert.equal(partPay.status, 201);
    assert.equal(partPay.json.outstanding, 450);

    // Duplicate payment protection check
    const dupPay = await api('/api/payments', {
      method: 'POST',
      body: JSON.stringify({
        customerId: buyerId,
        amount: 250,
        method: 'cash',
        idempotencyKey: 'test1-pay-250',
      }),
    });
    assert.equal(dupPay.json.duplicate, true);
    assert.equal(dupPay.json.outstanding, 450);
    console.log('PASS TEST 1');

    // Restart server to simulate a completely new application session
    await stopServer(server);
    server = startServer(sharedEnv);
    await waitForServer(`${BASE_URL}/api/dashboard`);

    // TEST 2: New session - Rina sends "Same as last week, plus 2 kg atta."
    console.log('Running TEST 2: New session recall & draft ("Same as last week, plus 2 kg atta.")...');
    const rinaDraft = await api('/api/orders/draft', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'c-rina',
        message: 'Same as last week, plus 2 kg atta.',
      }),
    });
    assert.equal(rinaDraft.ok, true);
    const attaLine = rinaDraft.json.draft.items.find((i) => i.name === 'atta');
    assert.ok(attaLine, 'Expected atta in recalled draft');
    assert.equal(attaLine.qty, 7, 'Expected 5 kg + 2 kg = 7 kg atta');
    assert.equal(rinaDraft.json.draft.total, 800, 'Expected updated total Rs. 800 (700 + 100)');
    // Unconfirmed draft must NOT change Rina's outstanding balance (still 450)
    const rinaBeforeConfirm = await api('/api/customers/c-rina');
    assert.equal(rinaBeforeConfirm.json.customer.outstanding, 450);

    // Bengali input test
    const bnDraft = await api('/api/orders/draft', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'c-rina',
        message: 'গত সপ্তাহের মতোই ২ কেজি আটা দাও।',
      }),
    });
    assert.equal(bnDraft.ok, true);
    assert.equal(bnDraft.json.draft.detectedLanguage, 'bn');
    assert.equal(bnDraft.json.draft.items.find((i) => i.name === 'atta')?.qty, 7);
    assert.equal(bnDraft.json.draft.total, 800);

    // Remove item test ("Remove sugar" on Meera's previous order which had 2 kg atta, 1 L mustard oil, 1 kg sugar)
    const meeraRemoveDraft = await api('/api/orders/draft', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'c-meera',
        message: 'Same as last time, remove the sugar from my previous order.',
      }),
    });
    assert.equal(meeraRemoveDraft.ok, true);
    assert.equal(meeraRemoveDraft.json.draft.items.some((i) => i.name === 'sugar'), false);
    assert.equal(meeraRemoveDraft.json.draft.total, 260);
    console.log('PASS TEST 2');

    // TEST 3: Rina pays remaining Rs. 450 => outstanding Rs. 0
    console.log('Running TEST 3: Rina pays remaining Rs. 450 -> Rs. 0...');
    const payRemaining = await api('/api/payments', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'c-rina',
        amount: 450,
        method: 'upi',
        idempotencyKey: 'test3-rina-450',
      }),
    });
    assert.equal(payRemaining.status, 201);
    assert.equal(payRemaining.json.outstanding, 0);
    console.log('PASS TEST 3');

    // TEST 4: Different customer (Suman) does not receive any of Rina's items/memory
    console.log('Running TEST 4: Customer isolation check (Suman vs Rina)...');
    const sumanDraft = await api('/api/orders/draft', {
      method: 'POST',
      body: JSON.stringify({
        customerId: 'c-suman',
        message: 'Same as last week.',
      }),
    });
    assert.equal(sumanDraft.ok, true);
    assert.equal(sumanDraft.json.draft.items.length, 1);
    assert.equal(sumanDraft.json.draft.items[0].name, 'rice');
    assert.equal(sumanDraft.json.draft.items[0].qty, 10);
    assert.equal(sumanDraft.json.draft.total, 620);
    assert.equal(sumanDraft.json.draft.items.some((i) => i.name === 'atta'), false);
    console.log('PASS TEST 4');

    // TEST 5 & Live Geniffy Verification (runs only with a real GENIFFY_API_KEY)
    if (GENIFFY_KEY) {
      console.log('Running TEST 5 (LIVE GENIFFY): Shop-space isolation, recall, and memory correction...');
      const client = new Geniffy({ apiKey: GENIFFY_KEY });
      const space = client.space(tempShopId);
      try {
        const src = await space.memories.add({
          text: 'Rina Das prefers cold-pressed Fortune mustard oil and never buys palm oil.',
          title: 'Rina preference test',
          labels: { shop: tempShopId, customer: 'c-rina', project: 'c-rina', category: 'preference' },
        });
        await space.sources.wait(src.id, { timeoutMs: 25000 });

        const memGet = await api('/api/memory?customerId=c-rina');
        assert.equal(memGet.ok, true);
        const memories = memGet.json.snapshot.memories || [];
        assert.ok(memories.length > 0, 'Expected learned Geniffy memory for Rina');

        // Verify Suman has zero Rina memories in Geniffy context
        const sumanMemGet = await api('/api/memory?customerId=c-suman');
        assert.equal(sumanMemGet.ok, true);
        const sumanJoined = JSON.stringify(sumanMemGet.json.snapshot);
        assert.equal(/Fortune|cold-pressed|Rina/i.test(sumanJoined), false, 'Rina memory leaked to Suman!');

        // Correct a memory on Rina
        const targetMem = memories[0];
        const corrRes = await api('/api/memory', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'correct',
            customerId: 'c-rina',
            memoryId: targetMem.id,
            correction: 'Rina Das prefers Dhara mustard oil 1L bottle.',
          }),
        });
        assert.equal(corrRes.ok, true);
        console.log('PASS TEST 5 (Live Geniffy)');
      } finally {
        await client.forgetSpace(tempShopId);
      }
    } else {
      console.log('SKIPPED LIVE GENIFFY TEST 5: GENIFFY_API_KEY is empty in .env.local / environment.');
    }

    console.log('\nALL EXECUTED PARAKHATA TESTS PASSED.');
  } finally {
    await stopServer(server);
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(`${tempDbPath}${suffix}`)) {
        fs.unlinkSync(`${tempDbPath}${suffix}`);
      }
    }
  }
}

run().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
