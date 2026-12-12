import test from 'node:test';
import assert from 'node:assert/strict';
import { compareScenarios, runSimulation } from '../src/services/simulatorEngine.js';

const sampleFinancials = {
  liquidSavings: 20000,
  goalJarSavings: 12000,
  includeGoalJar: false,
  monthlyRegularIncome: 12000,
  annualSeasonalIncome: 72000, // 6,000/mo avg => baseline monthly income = 18,000
  monthlyEssentialExpenses: 13000,
  monthlyDiscretionaryExpenses: 3000, // baseline expenses = 16,000 => +2,000/mo surplus
  monthlyGoalContribution: 1500,
};

test('simulates crop failure shortfall, income loss, and net recovery cost', () => {
  const result = runSimulation({
    financials: sampleFinancials,
    scenario: {
      horizonMonths: 4,
      cropFailure: {
        enabled: true,
        incomeLossPercent: 50, // 50% of 6,000 seasonal avg = 3,000/mo lost
        affectedMonths: 3,
        recoveryCost: 15000,
        insuranceCoverage: 5000, // net 10,000 in Month 1
      },
    },
  });

  // Month 1: opening 20,000 + income 15,000 - (16,000 + 10,000) = 9,000
  // Month 2: 9,000 + 15,000 - 16,000 = 8,000
  // Month 3: 8,000 + 15,000 - 16,000 = 7,000
  // Month 4: 7,000 + 18,000 - 16,000 = 9,000
  assert.equal(result.summary.totalIncomeLost, 9000);
  assert.equal(result.summary.totalEmergencyCost, 10000);
  assert.equal(result.summary.peakShortfall, 0);
  assert.equal(result.summary.savingsSufficient, true);
  assert.equal(result.timeline[0].shockedClosingSavings, 9000);
  assert.equal(result.timeline[3].shockedClosingSavings, 9000);
});

test('simulates medical emergency causing shortfall and recommends budget adjustments', () => {
  const result = runSimulation({
    financials: sampleFinancials,
    scenario: {
      horizonMonths: 4,
      medicalEmergency: {
        enabled: true,
        treatmentCost: 45000,
        insuranceCoverage: 10000, // net 35,000 in Month 1
        monthlyFollowUpCost: 2000,
        recoveryMonths: 2,
        incomeReductionPercent: 50, // 50% of 18,000 = 9,000/mo lost for 2 months
      },
    },
  });

  // Month 1: 20,000 + 9,000 - (16,000 + 35,000 + 2,000) = -24,000
  // Month 2: -24,000 + 9,000 - (16,000 + 2,000) = -33,000 (peak shortfall = 33,000)
  assert.equal(result.summary.peakShortfall, 33000);
  assert.equal(result.summary.firstShortfallMonth, 1);
  assert.equal(result.summary.riskLevel, 'CRITICAL');
  assert.ok(result.adjustments.some((a) => a.id === 'trim-discretionary'));
  assert.ok(result.adjustments.some((a) => a.id === 'tap-goal-jar'));
});

test('applying budget adjustments shrinks peak shortfall and produces adjustedTimeline', () => {
  const result = runSimulation({
    financials: sampleFinancials,
    scenario: {
      horizonMonths: 4,
      unexpectedExpense: {
        enabled: true,
        oneTimeCost: 26000,
        recurringExtraMonthly: 1500,
        durationMonths: 2,
        label: 'Pump repair',
      },
    },
    appliedAdjustmentIds: ['trim-discretionary', 'pause-goal-contributions', 'tap-goal-jar'],
  });

  // Unadjusted Month 1: 20,000 + 18,000 - (16,000 + 26,000 + 1,500) = -5,500
  // Unadjusted Month 2: -5,500 + 18,000 - (16,000 + 1,500) = -5,000
  assert.equal(result.summary.unadjustedPeakShortfall, 5500);
  assert.equal(result.summary.peakShortfall, 0);
  assert.equal(result.summary.shortfallReducedBy, 5500);
  assert.ok(Array.isArray(result.adjustedTimeline));
  assert.equal(result.adjustedTimeline.length, 4);
});

test('rejects invalid negative financial inputs with statusCode 400', () => {
  assert.throws(
    () =>
      runSimulation({
        financials: { ...sampleFinancials, liquidSavings: -500 },
        scenario: { horizonMonths: 6 },
      }),
    (err) => err.statusCode === 400
  );
});

test('compareScenarios evaluates multiple shocks side by side', () => {
  const comparisons = compareScenarios(sampleFinancials, [
    {
      id: 'crop',
      title: 'Crop Loss',
      type: 'crop_failure',
      params: { horizonMonths: 6, cropFailure: { enabled: true, incomeLossPercent: 70, affectedMonths: 3, recoveryCost: 12000, insuranceCoverage: 0 } },
    },
    {
      id: 'med',
      title: 'Medical',
      type: 'medical',
      params: { horizonMonths: 6, medicalEmergency: { enabled: true, treatmentCost: 35000, insuranceCoverage: 5000, monthlyFollowUpCost: 1000, recoveryMonths: 2, incomeReductionPercent: 30 } },
    },
  ]);

  assert.equal(comparisons.length, 2);
  assert.equal(comparisons[0].id, 'crop');
  assert.equal(comparisons[1].id, 'med');
  assert.ok(comparisons[1].summary.peakShortfall > 0);
});
