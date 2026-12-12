import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createApp } from '../src/app.js';
import { SimulationStore } from '../src/services/simulationStore.js';

async function withServer(runFn) {
  const tempFile = path.join(os.tmpdir(), `sanchaya-sim-${Date.now()}-${Math.random()}.json`);
  const store = new SimulationStore(tempFile);
  const app = createApp({ simulationStore: store });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await runFn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(tempFile, { force: true });
  }
}

test('GET /, /api/health and /api/simulator/presets respond successfully', async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('<h1>What-if Emergency Simulator</h1>'));
    assert.ok(!html.includes('Member 4'));

    const presetsRes = await fetch(`${baseUrl}/api/simulator/presets`);
    assert.equal(presetsRes.status, 200);
    const presets = await presetsRes.json();
    assert.ok(presets.householdProfiles.length >= 3);
    assert.ok(presets.emergencyPresets.length >= 4);
  });
});

test('POST /api/simulator/run and /history CRUD flow work end-to-end', async () => {
  await withServer(async (baseUrl) => {
    const payload = {
      label: 'Monsoon Crop Failure Check',
      financials: {
        liquidSavings: 15000,
        goalJarSavings: 10000,
        monthlyRegularIncome: 10000,
        annualSeasonalIncome: 96000,
        monthlyEssentialExpenses: 14000,
        monthlyDiscretionaryExpenses: 3000,
        monthlyGoalContribution: 1500,
      },
      scenario: {
        horizonMonths: 6,
        cropFailure: {
          enabled: true,
          incomeLossPercent: 75,
          affectedMonths: 4,
          recoveryCost: 12000,
          insuranceCoverage: 2000,
        },
      },
      appliedAdjustmentIds: ['trim-discretionary'],
    };

    const runRes = await fetch(`${baseUrl}/api/simulator/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(runRes.status, 200);
    const sim = await runRes.json();
    assert.ok(sim.summary.unadjustedPeakShortfall > sim.summary.peakShortfall);
    assert.equal(sim.timeline.length, 6);
    assert.equal(sim.adjustedTimeline.length, 6);

    const saveRes = await fetch(`${baseUrl}/api/simulator/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.equal(saveRes.status, 201);
    const saved = await saveRes.json();
    assert.equal(saved.entry.label, 'Monsoon Crop Failure Check');

    const listRes = await fetch(`${baseUrl}/api/simulator/history`);
    assert.equal(listRes.status, 200);
    const listed = await listRes.json();
    assert.equal(listed.history.length, 1);

    const delRes = await fetch(`${baseUrl}/api/simulator/history/${saved.entry.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  });
});
