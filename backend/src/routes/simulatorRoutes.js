import { EMERGENCY_PRESETS, HOUSEHOLD_PROFILES } from '../data/presets.js';
import { compareScenarios, runSimulation } from '../services/simulatorEngine.js';
import { defaultSimulationStore } from '../services/simulationStore.js';

export function createSimulatorHandler(store = defaultSimulationStore) {
  return async function handleSimulatorRoute(method, subPath, body, sendJson) {
    if (method === 'GET' && subPath === '/presets') {
      sendJson(200, {
        householdProfiles: HOUSEHOLD_PROFILES,
        emergencyPresets: EMERGENCY_PRESETS,
      });
      return true;
    }

    if (method === 'POST' && subPath === '/run') {
      const result = runSimulation(body);
      sendJson(200, result);
      return true;
    }

    if (method === 'POST' && subPath === '/compare') {
      const { financials, scenarios } = body || {};
      if (!Array.isArray(scenarios) || scenarios.length === 0) {
        sendJson(400, { error: 'scenarios must be a non-empty array.' });
        return true;
      }
      sendJson(200, { comparisons: compareScenarios(financials, scenarios) });
      return true;
    }

    if (method === 'GET' && subPath === '/history') {
      const history = await store.list();
      sendJson(200, { history });
      return true;
    }

    if (method === 'POST' && subPath === '/history') {
      const { label, financials, scenario, appliedAdjustmentIds } = body || {};
      const simulation = runSimulation({ financials, scenario, appliedAdjustmentIds });
      const saved = await store.save({
        label: typeof label === 'string' && label.trim() ? label.trim() : 'Emergency Simulation',
        financials: simulation.financials,
        scenario: simulation.scenario,
        appliedAdjustmentIds: simulation.appliedAdjustmentIds,
        summary: simulation.summary,
      });
      sendJson(201, { entry: saved });
      return true;
    }

    if (method === 'DELETE' && subPath.startsWith('/history/')) {
      const id = decodeURIComponent(subPath.slice('/history/'.length));
      const removed = await store.remove(id);
      if (!removed) {
        sendJson(404, { error: 'Simulation record not found.' });
        return true;
      }
      sendJson(200, { deleted: true });
      return true;
    }

    return false;
  };
}
