import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSET_CLASS_COLORS,
  annualToMonthlyRate,
  calculateAccountsSummary,
  calculateCashflowSummary,
  calculateCdbVsLci,
  calculateCompoundProjection,
  calculateDiversificationInsights,
  calculateEmergencyFund,
  calculatePortfolioMetrics,
  calculateRealAnnualRate,
  calculateTesouroMarkToMarket,
  calculateWeightedAveragePurchase,
  clearPersonalDataState,
  formatMonthLabel,
  generateAutoTicker,
  getAcademyRank,
  getAvailableTransactionMonths,
  getBrazilianIrRate,
  isFixedIncomeClass,
  validateBackupPayload,
} from './finance';
import { createDemoAppState, createInitialAppState } from '../data/seedData';
import type {
  BankAccount,
  MarketQuote,
  PortfolioAsset,
  Transaction,
} from '../types/finance';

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

test('calculateWeightedAveragePurchase recalculates quantity and weighted average price', () => {
  const res = calculateWeightedAveragePurchase(320, 31.4, 80, 36.4);
  assert.equal(res.quantity, 400);
  assert.equal(res.averagePrice, 32.4);
  assert.equal(res.totalCost, 12960);

  // Supports fractional quantities (e.g. Tesouro Direto)
  const frac = calculateWeightedAveragePurchase(0.5, 10000, 0.25, 11200);
  assert.equal(frac.quantity, 0.75);
  assert.equal(frac.averagePrice, 10400);
});

test('getAvailableTransactionMonths extracts sorted unique months including current month', () => {
  const txs: Transaction[] = [
    { id: '1', description: 'A', amount: 100, type: 'income', category: 'Salário', date: '2026-10-05' },
    { id: '2', description: 'B', amount: 50, type: 'expense', category: 'Lazer', date: '2026-12-01' },
    { id: '3', description: 'C', amount: 50, type: 'expense', category: 'Lazer', date: '2026-10-15' },
  ];
  const months = getAvailableTransactionMonths(txs, '2026-11');
  assert.deepEqual(months, ['2026-12', '2026-11', '2026-10']);
  assert.equal(formatMonthLabel('2026-12'), 'Dez/2026');
});

test('calculateTesouroMarkToMarket models rate shock gains and losses accurately', () => {
  // No rate change -> mark-to-market impact is zero
  const neutral = calculateTesouroMarkToMarket({
    principal: 10000,
    selicAnnualPct: 14,
    ipcaAnnualPct: 4.5,
    contractedRealRatePct: 6.5,
    marketRealRatePct: 6.5,
    yearsToMaturity: 10,
    holdingYears: 1,
  });
  assert.ok(Math.abs(neutral.markToMarketImpactBRL) < 0.01);

  // Market real rate falls (-2 p.p.) -> strong positive capital gain before maturity
  const falling = calculateTesouroMarkToMarket({
    principal: 10000,
    selicAnnualPct: 14,
    ipcaAnnualPct: 4.5,
    contractedRealRatePct: 6.5,
    marketRealRatePct: 4.5,
    yearsToMaturity: 10,
    holdingYears: 1,
  });
  assert.ok(falling.markToMarketImpactBRL > 1500);
  assert.ok(falling.ipcaEarlyValue > falling.selicEarlyValue);

  // Market real rate rises (+2 p.p.) -> mark-to-market loss if sold early
  const rising = calculateTesouroMarkToMarket({
    principal: 10000,
    selicAnnualPct: 14,
    ipcaAnnualPct: 4.5,
    contractedRealRatePct: 6.5,
    marketRealRatePct: 8.5,
    yearsToMaturity: 10,
    holdingYears: 1,
  });
  assert.ok(rising.markToMarketImpactBRL < -1000);
  assert.ok(rising.ipcaEarlyValue < rising.selicEarlyValue);
  // Maturity value stays locked in regardless of interim rate shocks
  assert.equal(falling.ipcaMaturityValue, rising.ipcaMaturityValue);
});

test('Caixa / Poupança is treated as Fixed Income / Liquidity in allocation and diversification', () => {
  assert.equal(isFixedIncomeClass('Caixa / Poupança'), true);
  assert.ok(ASSET_CLASS_COLORS['Caixa / Poupança']);

  const assets: PortfolioAsset[] = [
    {
      id: 'c1',
      ticker: 'POUPANCA-BB',
      name: 'Poupança Banco do Brasil',
      assetClass: 'Caixa / Poupança',
      quantity: 1,
      averagePrice: 3000,
      manualPrice: 3000,
      thesis: 'Reserva imediata em conta bancária',
      updatedAt: '2026-12-07',
    },
    {
      id: 'c2',
      ticker: 'COFRINHO-MP',
      name: 'Cofrinho Mercado Pago',
      assetClass: 'Caixa / Poupança',
      quantity: 1,
      averagePrice: 2000,
      manualPrice: 2000,
      thesis: 'Liquidez diária de curto prazo',
      updatedAt: '2026-12-07',
    },
    {
      id: 'a1',
      ticker: 'ITUB4',
      name: 'Itaú Unibanco PN',
      assetClass: 'Ações',
      quantity: 100,
      averagePrice: 50,
      manualPrice: 50,
      thesis: 'Banco líder em rentabilidade e dividendos',
      updatedAt: '2026-12-07',
    },
  ];

  const metrics = calculatePortfolioMetrics(assets, {});
  assert.equal(metrics.totalMarketValue, 10000);
  const caixaSlice = metrics.allocationByClass.find(
    (c) => c.assetClass === 'Caixa / Poupança'
  );
  assert.ok(caixaSlice);
  assert.equal(caixaSlice.value, 5000);
  assert.equal(caixaSlice.percentage, 50);

  const insights = calculateDiversificationInsights(metrics, 50);
  assert.equal(insights.fixedIncomeValue, 5000);
  assert.equal(insights.fixedIncomePct, 50);
  assert.equal(insights.variableIncomePct, 50);
  assert.equal(insights.rebalanceAction, 'equilibrado');
});

test('createInitialAppState starts clean and clearPersonalDataState preserves keys, watchlist and Academy progress', () => {
  const initial = createInitialAppState();
  assert.equal(initial.transactions.length, 0);
  assert.equal(initial.goals.length, 0);
  assert.equal(initial.assets.length, 0);
  assert.equal(initial.chatHistory.length, 0);
  assert.ok(initial.settings.watchlistTickers.length > 0);

  const demo = createDemoAppState();
  assert.ok(demo.transactions.length > 0);
  assert.ok(demo.goals.length > 0);
  assert.ok(demo.assets.length > 0);

  const populated = {
    ...demo,
    completedLessons: ['selic-macro', 'cdi-reserva'],
    completedQuizzes: ['selic-macro'],
    chatHistory: [
      {
        id: 'm1',
        role: 'user' as const,
        content: 'Analise minha carteira',
        timestamp: '2026-12-07T18:00:00Z',
      },
    ],
    settings: {
      ...demo.settings,
      geminiApiKey: 'AIzaUserPersonalKey',
      brapiToken: 'brapiUserToken',
      watchlistTickers: ['PETR4', 'WEGE3', 'BOVA11'],
    },
  };

  const cleared = clearPersonalDataState(populated);
  assert.deepEqual(cleared.accounts, []);
  assert.deepEqual(cleared.transactions, []);
  assert.deepEqual(cleared.goals, []);
  assert.deepEqual(cleared.assets, []);
  assert.deepEqual(cleared.chatHistory, []);

  // Preserved user configuration & Academy progress
  assert.equal(cleared.settings.geminiApiKey, 'AIzaUserPersonalKey');
  assert.equal(cleared.settings.brapiToken, 'brapiUserToken');
  assert.deepEqual(cleared.settings.watchlistTickers, ['PETR4', 'WEGE3', 'BOVA11']);
  assert.deepEqual(cleared.completedLessons, ['selic-macro', 'cdi-reserva']);
  assert.deepEqual(cleared.completedQuizzes, ['selic-macro']);
});

test('calculateAccountsSummary computes category subtotals and grand total accurately', () => {
  const accounts: BankAccount[] = [
    { id: '1', name: 'Poupança BB', category: 'Reserva / Cofrinho', balance: 3500, updatedAt: '2026-12-11' },
    { id: '2', name: 'Cofrinho Mercado Pago', category: 'Reserva / Cofrinho', balance: 1250.5, updatedAt: '2026-12-11' },
    { id: '3', name: 'Conta Mercado Pago', category: 'Conta Corrente / Digital', balance: 800, updatedAt: '2026-12-11' },
    { id: '4', name: 'Dinheiro Físico', category: 'Dinheiro Físico', balance: 450, updatedAt: '2026-12-11' },
  ];

  const summary = calculateAccountsSummary(accounts);
  assert.equal(summary.count, 4);
  assert.equal(summary.totalBalance, 6000.5);
  assert.equal(summary.byCategory[0].category, 'Reserva / Cofrinho');
  assert.equal(summary.byCategory[0].total, 4750.5);
  assert.equal(summary.byCategory[0].count, 2);
  assert.equal(summary.byCategory[1].total, 800);
  assert.equal(summary.byCategory[2].total, 450);

  // Backwards-compatible backup validation
  const validated = validateBackupPayload({
    version: 2,
    accounts,
    transactions: [],
    goals: [],
    assets: [],
  });
  assert.equal(validated.valid, true);
  assert.equal(validated.data?.accounts.length, 4);

  const legacyValidated = validateBackupPayload({
    version: 2,
    transactions: [],
    goals: [],
    assets: [],
  });
  assert.equal(legacyValidated.valid, true);
  assert.deepEqual(legacyValidated.data?.accounts, []);
});

test('generateAutoTicker builds clean uppercase identifiers for simplified Fixed Income assets', () => {
  assert.equal(
    generateAutoTicker('Poupança Banco do Brasil', 'Caixa / Poupança'),
    'POUPANCA-BANCO'
  );
  assert.equal(
    generateAutoTicker('Tesouro Selic 2029', 'Tesouro Direto'),
    'TESOURO-SELIC'
  );
  assert.equal(generateAutoTicker('   ', 'CDB / Renda Fixa'), 'CDB-RF');
});



