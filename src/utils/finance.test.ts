import test from 'node:test';
import assert from 'node:assert/strict';
import {
  annualToMonthlyRate,
  calculateCashflowSummary,
  calculateCdbVsLci,
  calculateCompoundProjection,
  calculateDiversificationInsights,
  calculateEmergencyFund,
  calculatePortfolioMetrics,
  calculateRealAnnualRate,
  getAcademyRank,
  getBrazilianIrRate,
  validateBackupPayload,
} from './finance';
import type { MarketQuote, PortfolioAsset, Transaction } from '../types/finance';

test('annualToMonthlyRate converts 12% annual compounded accurately', () => {
  const monthly = annualToMonthlyRate(12);
  const compoundedBack = Math.pow(1 + monthly, 12) - 1;
  assert.ok(Math.abs(compoundedBack - 0.12) < 1e-9);
});

test('calculateRealAnnualRate applies exact Fisher equation', () => {
  const realRate = calculateRealAnnualRate(14.25, 4.5);
  assert.ok(Math.abs(realRate - 9.33014354) < 0.001);
});

test('calculateCashflowSummary aggregates income, expenses, investablePower, and savings rate', () => {
  const txs: Transaction[] = [
    { id: '1', description: 'Salário', amount: 10000, type: 'income', category: 'Salário', date: '2026-12-05' },
    { id: '2', description: 'Aluguel', amount: 3000, type: 'expense', category: 'Moradia', date: '2026-12-06' },
    { id: '3', description: 'Mercado', amount: 1500, type: 'expense', category: 'Alimentação', date: '2026-12-07' },
    { id: '4', description: 'Antigo', amount: 500, type: 'expense', category: 'Lazer', date: '2026-11-10' },
  ];

  const dec = calculateCashflowSummary(txs, '2026-12');
  assert.equal(dec.totalIncome, 10000);
  assert.equal(dec.totalExpense, 4500);
  assert.equal(dec.netBalance, 5500);
  assert.equal(dec.investablePower, 5500);
  assert.equal(dec.savingsRatePct, 55);
  assert.equal(dec.categoryBreakdown.length, 2);
  assert.equal(dec.categoryBreakdown[0].category, 'Moradia');
});

test('calculatePortfolioMetrics merges live B3 quotes and computes weights and P&L', () => {
  const assets: PortfolioAsset[] = [
    {
      id: 'a1',
      ticker: 'PETR4',
      name: 'Petrobras',
      assetClass: 'Ações',
      quantity: 100,
      averagePrice: 30,
      manualPrice: 32,
      thesis: 'Dividendos consistentes e baixo custo de extração',
      updatedAt: '2026-12-01',
    },
    {
      id: 'a2',
      ticker: 'TESOURO-SELIC',
      name: 'Tesouro Selic',
      assetClass: 'Tesouro Direto',
      quantity: 1,
      averagePrice: 6000,
      manualPrice: 6000,
      thesis: 'Reserva de liquidez diária soberana',
      updatedAt: '2026-12-01',
    },
  ];

  const quotes: Record<string, MarketQuote> = {
    PETR4: {
      symbol: 'PETR4',
      shortName: 'Petrobras PN',
      regularMarketPrice: 40,
      regularMarketChange: 1,
      regularMarketChangePercent: 2.56,
      currency: 'BRL',
      updatedAt: '2026-12-06',
    },
  };

  const metrics = calculatePortfolioMetrics(assets, quotes);
  assert.equal(metrics.totalCost, 9000);
  assert.equal(metrics.totalMarketValue, 10000);
  assert.equal(metrics.totalGainValue, 1000);
  assert.ok(Math.abs(metrics.totalGainPercent - 11.1111) < 0.01);

  const insights = calculateDiversificationInsights(metrics, 70);
  assert.equal(insights.fixedIncomePct, 60);
  assert.equal(insights.variableIncomePct, 40);
  assert.equal(insights.rebalanceAction, 'aportar_rf');
  assert.equal(insights.rebalanceGapBRL, 1000);
  assert.equal(insights.hasConcentrationRisk, true); // PETR4 is 40% (> 25%)
  assert.equal(insights.documentedThesesCount, 2);
});

test('calculateCompoundProjection grows capital accurately and identifies FIRE year', () => {
  const res = calculateCompoundProjection({
    initialAmount: 50000,
    monthlyContribution: 2000,
    years: 15,
    annualNominalRatePct: 12,
    annualInflationPct: 4.5,
    adjustForInflation: false,
    targetMonthlyPassiveIncome: 3000,
  });

  assert.equal(res.points.length, 16);
  assert.equal(res.totalInvested, 50000 + 2000 * 12 * 15);
  assert.ok(res.finalTotal > res.totalInvested);
  assert.ok(res.totalInterest > 400000);
  assert.ok(res.fireReachedYear !== null && res.fireReachedYear > 0 && res.fireReachedYear <= 15);
});

test('getBrazilianIrRate and calculateCdbVsLci apply regressive IR brackets correctly', () => {
  assert.equal(getBrazilianIrRate(180), 0.225);
  assert.equal(getBrazilianIrRate(181), 0.2);
  assert.equal(getBrazilianIrRate(365), 0.175);
  assert.equal(getBrazilianIrRate(721), 0.15);

  const comp = calculateCdbVsLci(10000, 14.0, 105, 92, 730);
  assert.equal(comp.irRatePct, 15);
  assert.equal(comp.winner, 'LCI/LCA');
  assert.ok(comp.lciFinalNet > comp.cdbFinalNet);
});

test('calculateEmergencyFund and getAcademyRank return expected values', () => {
  const ef = calculateEmergencyFund(5000, 6, 14.15, 2500);
  assert.equal(ef.targetAmount, 30000);
  assert.equal(ef.monthsToBuild, 12);

  assert.equal(getAcademyRank(1, 0), 'Fundamentos');
  assert.equal(getAcademyRank(3, 2), 'Em Evolução');
  assert.equal(getAcademyRank(5, 5), 'Investidor Consistente');
  assert.equal(getAcademyRank(8, 7), 'Estrategista');
});

test('validateBackupPayload rejects malformed JSON and preserves V2 settings and quizzes', () => {
  assert.equal(validateBackupPayload(null).valid, false);
  assert.equal(validateBackupPayload({ transactions: [] }).valid, false);

  const ok = validateBackupPayload({
    version: 2,
    transactions: [{ id: 't1', description: 'Teste', amount: 100, type: 'income', category: 'Salário', date: '2026-12-01' }],
    goals: [],
    assets: [],
    completedLessons: ['selic-macro'],
    completedQuizzes: ['selic-macro'],
    settings: {
      brapiToken: 'brapi123',
      geminiApiKey: 'AIzaTestKey',
      watchlistTickers: ['petr4', 'wege3'],
      targetFixedIncomePct: 60,
      preferredRatePreset: 'cdi_100',
    },
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.data?.completedQuizzes.length, 1);
  assert.equal(ok.data?.settings.geminiApiKey, 'AIzaTestKey');
  assert.equal(ok.data?.settings.targetFixedIncomePct, 60);
  assert.deepEqual(ok.data?.settings.watchlistTickers, ['PETR4', 'WEGE3']);
});
