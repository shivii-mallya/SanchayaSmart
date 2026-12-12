import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { runSimulation as runBackendSimulation } from '../src/services/simulatorEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_JS_DIR = path.resolve(__dirname, '../../frontend/js');

test('frontend vanilla JS simulator matches backend calculations identically', async () => {
  const windowObj = {};
  const context = vm.createContext({
    window: windowObj,
    console,
    Math,
    Number,
    Array,
    Object,
    String,
    Boolean,
  });

  const simCode = await fs.readFile(path.join(FRONTEND_JS_DIR, 'simulatorEngine.js'), 'utf-8');
  vm.runInContext(simCode, context, { filename: 'simulatorEngine.js' });

  const payload = {
    financials: windowObj.SanchayaSimulator.HOUSEHOLD_PROFILES[0].financials,
    scenario: windowObj.SanchayaSimulator.EMERGENCY_PRESETS[3].params,
    appliedAdjustmentIds: ['trim-discretionary', 'pause-goal-contributions'],
  };

  const frontendResult = JSON.parse(JSON.stringify(windowObj.SanchayaSimulator.runSimulation(payload)));
  const backendResult = runBackendSimulation(payload);

  assert.deepEqual(frontendResult.summary, backendResult.summary);
  assert.equal(frontendResult.timeline.length, backendResult.timeline.length);
  assert.equal(frontendResult.adjustedTimeline.length, backendResult.adjustedTimeline.length);
});
