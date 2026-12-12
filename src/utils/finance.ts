import type {
  AccountCategory,
  AppState,
  AssetClass,
  BankAccount,
  DiversificationInsights,
  EnrichedAsset,
  ExpenseCategory,
  MarketQuote,
  PortfolioAsset,
  PortfolioMetrics,
  ProjectionInput,
  ProjectionPoint,
  ProjectionResult,
  Transaction,
} from '../types/finance';

export const ACCOUNT_CATEGORIES: AccountCategory[] = [
  'Reserva / Cofrinho',
  'Conta Corrente / Digital',
  'Dinheiro Físico',
];

export const ASSET_CLASS_COLORS: Record<AssetClass, string> = {
  'Caixa / Poupança': '#14B8A6',
  'Tesouro Direto': '#8B5CF6',
  'CDB / Renda Fixa': '#38BDF8',
  'Ações': '#10B981',
  'FIIs': '#F59E0B',
  'ETFs': '#EC4899',
};

export function isFixedIncomeClass(assetClass: AssetClass): boolean {
  return (
    assetClass === 'Caixa / Poupança' ||
    assetClass === 'Tesouro Direto' ||
    assetClass === 'CDB / Renda Fixa'
  );
}

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatCompactBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (Math.abs(safe) >= 1_000_000) {
    return `R$ ${(safe / 1_000_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}M`;
  }
  if (Math.abs(safe) >= 1_000) {
    return `R$ ${(safe / 1_000).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })}k`;
  }
  return formatBRL(safe);
}

export function formatPercent(value: number, showSign = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = showSign && safe > 0 ? '+' : '';
  return `${sign}${safe.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export interface CategoryBreakdownItem {
  category: ExpenseCategory;
  amount: number;
  percentage: number;
}

export interface CashflowSummary {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  investablePower: number;
  savingsRatePct: number;
  categoryBreakdown: CategoryBreakdownItem[];
}

export function calculateCashflowSummary(
  transactions: Transaction[],
  monthPrefix?: string
): CashflowSummary {
  const filtered = monthPrefix
    ? transactions.filter((t) => t.date.startsWith(monthPrefix))
    : transactions;

  let totalIncome = 0;
  let totalExpense = 0;
  const expenseByCategory = new Map<ExpenseCategory, number>();

  for (const tx of filtered) {
    const amount = Math.max(0, Number(tx.amount) || 0);
    if (tx.type === 'income') {
      totalIncome += amount;
    } else {
      totalExpense += amount;
      expenseByCategory.set(
        tx.category,
        (expenseByCategory.get(tx.category) ?? 0) + amount
      );
    }
  }

  const netBalance = totalIncome - totalExpense;
  const investablePower = Math.max(0, netBalance);
  const savingsRatePct =
    totalIncome > 0
      ? Math.round(((totalIncome - totalExpense) / totalIncome) * 10000) / 100
      : 0;

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(
    expenseByCategory.entries()
  )
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpense > 0 ? (amount / totalExpense) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalIncome,
    totalExpense,
    netBalance,
    investablePower,
    savingsRatePct,
    categoryBreakdown,
  };
}

export function calculatePortfolioMetrics(
  assets: PortfolioAsset[],
  quotes: Record<string, MarketQuote>
): PortfolioMetrics {
  const preliminary = assets.map((asset) => {
    const normalizedTicker = asset.ticker.trim().toUpperCase();
    const quote = quotes[normalizedTicker];
    const isLiveQuote =
      Boolean(quote) &&
      Number.isFinite(quote.regularMarketPrice) &&
      quote.regularMarketPrice > 0;

    const currentPrice = isLiveQuote
      ? quote.regularMarketPrice
      : asset.manualPrice && asset.manualPrice > 0
        ? asset.manualPrice
        : asset.averagePrice;

    const totalCost = asset.quantity * asset.averagePrice;
    const marketValue = asset.quantity * currentPrice;
    const gainValue = marketValue - totalCost;
    const gainPercent = totalCost > 0 ? (gainValue / totalCost) * 100 : 0;

    return {
      ...asset,
      currentPrice,
      totalCost,
      marketValue,
      gainValue,
      gainPercent,
      dayChangePercent: isLiveQuote ? quote.regularMarketChangePercent : null,
      weightPercent: 0,
      isLiveQuote,
    };
  });

  const totalCost = preliminary.reduce((acc, item) => acc + item.totalCost, 0);
  const totalMarketValue = preliminary.reduce(
    (acc, item) => acc + item.marketValue,
    0
  );
  const totalGainValue = totalMarketValue - totalCost;
  const totalGainPercent =
    totalCost > 0 ? (totalGainValue / totalCost) * 100 : 0;

  const enrichedAssets: EnrichedAsset[] = preliminary
    .map((item) => ({
      ...item,
      weightPercent:
        totalMarketValue > 0 ? (item.marketValue / totalMarketValue) * 100 : 0,
    }))
    .sort((a, b) => b.marketValue - a.marketValue);

  const classTotals = new Map<AssetClass, number>();
  for (const item of enrichedAssets) {
    classTotals.set(
      item.assetClass,
      (classTotals.get(item.assetClass) ?? 0) + item.marketValue
    );
  }

  const allocationByClass = Array.from(classTotals.entries())
    .map(([assetClass, value]) => ({
      assetClass,
      value,
      percentage: totalMarketValue > 0 ? (value / totalMarketValue) * 100 : 0,
      color: ASSET_CLASS_COLORS[assetClass] ?? '#8B5CF6',
    }))
    .sort((a, b) => b.value - a.value);

  return {
    enrichedAssets,
    totalCost,
    totalMarketValue,
    totalGainValue,
    totalGainPercent,
    allocationByClass,
  };
}

export function calculateDiversificationInsights(
  metrics: PortfolioMetrics,
  targetFixedIncomePct: number
): DiversificationInsights {
  const safeTargetRF = Math.max(0, Math.min(100, Math.round(targetFixedIncomePct)));
  const safeTargetRV = 100 - safeTargetRF;

  let fixedIncomeValue = 0;
  let variableIncomeValue = 0;

  for (const asset of metrics.enrichedAssets) {
    if (isFixedIncomeClass(asset.assetClass)) {
      fixedIncomeValue += asset.marketValue;
    } else {
      variableIncomeValue += asset.marketValue;
    }
  }

  const total = metrics.totalMarketValue;
  const fixedIncomePct = total > 0 ? (fixedIncomeValue / total) * 100 : 0;
  const variableIncomePct = total > 0 ? (variableIncomeValue / total) * 100 : 0;

  const rfDeltaPct = fixedIncomePct - safeTargetRF; // negative means RF is below target
  let rebalanceAction: 'aportar_rf' | 'aportar_rv' | 'equilibrado' = 'equilibrado';
  if (total > 0 && Math.abs(rfDeltaPct) >= 2.5) {
    rebalanceAction = rfDeltaPct < 0 ? 'aportar_rf' : 'aportar_rv';
  }

  const rebalanceGapPct = Math.abs(rfDeltaPct);
  const targetRFValue = total * (safeTargetRF / 100);
  const rebalanceGapBRL = Math.abs(fixedIncomeValue - targetRFValue);

  // Concentration risk focuses on variable-income single holdings > 25% of total portfolio
  const topVariableAsset = metrics.enrichedAssets.find(
    (a) => !isFixedIncomeClass(a.assetClass)
  );
  const topHolding = metrics.enrichedAssets[0] ?? null;

  const hasConcentrationRisk = Boolean(
    topVariableAsset && topVariableAsset.weightPercent > 25
  );

  const documentedThesesCount = metrics.enrichedAssets.filter(
    (a) => a.thesis.trim().length >= 15
  ).length;

  return {
    fixedIncomeValue,
    variableIncomeValue,
    fixedIncomePct,
    variableIncomePct,
    targetFixedIncomePct: safeTargetRF,
    targetVariableIncomePct: safeTargetRV,
    rebalanceAction,
    rebalanceGapPct,
    rebalanceGapBRL,
    topHoldingTicker: topHolding?.ticker ?? null,
    topHoldingWeightPct: topHolding?.weightPercent ?? 0,
    hasConcentrationRisk,
    documentedThesesCount,
    classesCoveredCount: metrics.allocationByClass.length,
  };
}

export function annualToMonthlyRate(annualRatePct: number): number {
  const annualDecimal = annualRatePct / 100;
  if (annualDecimal <= -1) return 0;
  return Math.pow(1 + annualDecimal, 1 / 12) - 1;
}

export function calculateRealAnnualRate(
  nominalAnnualPct: number,
  inflationAnnualPct: number
): number {
  const nominal = nominalAnnualPct / 100;
  const inflation = inflationAnnualPct / 100;
  if (1 + inflation <= 0) return nominalAnnualPct;
  return ((1 + nominal) / (1 + inflation) - 1) * 100;
}

export function calculateCompoundProjection(
  input: ProjectionInput
): ProjectionResult {
  const initialAmount = Math.max(0, Number(input.initialAmount) || 0);
  const monthlyContribution = Math.max(
    0,
    Number(input.monthlyContribution) || 0
  );
  const years = Math.max(1, Math.min(50, Math.round(Number(input.years) || 1)));
  const effectiveAnnualRatePct = input.adjustForInflation
    ? calculateRealAnnualRate(
        input.annualNominalRatePct,
        input.annualInflationPct
      )
    : input.annualNominalRatePct;

  const monthlyRate = annualToMonthlyRate(effectiveAnnualRatePct);
  const passiveMonthlyRate = Math.max(
    annualToMonthlyRate(
      Math.max(
        4,
        calculateRealAnnualRate(
          input.annualNominalRatePct,
          input.annualInflationPct
        )
      )
    ),
    0.00327
  );

  const points: ProjectionPoint[] = [];
  let balance = initialAmount;
  let invested = initialAmount;
  let fireReachedYear: number | null = null;

  const initialPassive = balance * passiveMonthlyRate;
  if (
    input.targetMonthlyPassiveIncome > 0 &&
    initialPassive >= input.targetMonthlyPassiveIncome
  ) {
    fireReachedYear = 0;
  }

  points.push({
    year: 0,
    label: 'Hoje',
    invested: Math.round(invested * 100) / 100,
    interest: 0,
    total: Math.round(balance * 100) / 100,
    monthlyPassiveIncome: Math.round(initialPassive * 100) / 100,
  });

  for (let year = 1; year <= years; year++) {
    for (let month = 1; month <= 12; month++) {
      balance = balance * (1 + monthlyRate) + monthlyContribution;
      invested += monthlyContribution;
    }

    const interest = Math.max(0, balance - invested);
    const monthlyPassiveIncome = balance * passiveMonthlyRate;

    if (
      fireReachedYear === null &&
      input.targetMonthlyPassiveIncome > 0 &&
      monthlyPassiveIncome >= input.targetMonthlyPassiveIncome
    ) {
      fireReachedYear = year;
    }

    points.push({
      year,
      label: `Ano ${year}`,
      invested: Math.round(invested * 100) / 100,
      interest: Math.round(interest * 100) / 100,
      total: Math.round(balance * 100) / 100,
      monthlyPassiveIncome: Math.round(monthlyPassiveIncome * 100) / 100,
    });
  }

  const last = points[points.length - 1];

  return {
    points,
    finalTotal: last.total,
    totalInvested: last.invested,
    totalInterest: last.interest,
    finalMonthlyPassiveIncome: last.monthlyPassiveIncome,
    effectiveAnnualRatePct,
    fireReachedYear,
  };
}

export function getBrazilianIrRate(days: number): number {
  if (days <= 180) return 0.225;
  if (days <= 360) return 0.2;
  if (days <= 720) return 0.175;
  return 0.15;
}

export interface CdbVsLciResult {
  irRatePct: number;
  cdbGrossReturn: number;
  cdbNetReturn: number;
  cdbFinalNet: number;
  lciNetReturn: number;
  lciFinalNet: number;
  equivalentLciPctOfCdi: number;
  winner: 'CDB' | 'LCI/LCA' | 'Empate';
  differenceBRL: number;
}

export function calculateCdbVsLci(
  principal: number,
  annualCdiPct: number,
  cdbPctOfCdi: number,
  lciPctOfCdi: number,
  days: number
): CdbVsLciResult {
  const safePrincipal = Math.max(0, principal);
  const safeDays = Math.max(30, days);
  const years = safeDays / 365;
  const irRate = getBrazilianIrRate(safeDays);

  const cdbAnnualDecimal = (annualCdiPct / 100) * (cdbPctOfCdi / 100);
  const lciAnnualDecimal = (annualCdiPct / 100) * (lciPctOfCdi / 100);

  const cdbGrossFinal = safePrincipal * Math.pow(1 + cdbAnnualDecimal, years);
  const cdbGrossReturn = cdbGrossFinal - safePrincipal;
  const cdbNetReturn = cdbGrossReturn * (1 - irRate);
  const cdbFinalNet = safePrincipal + cdbNetReturn;

  const lciFinalNet = safePrincipal * Math.pow(1 + lciAnnualDecimal, years);
  const lciNetReturn = lciFinalNet - safePrincipal;

  const equivalentLciPctOfCdi = cdbPctOfCdi * (1 - irRate);
  const diff = cdbFinalNet - lciFinalNet;

  let winner: 'CDB' | 'LCI/LCA' | 'Empate' = 'Empate';
  if (Math.abs(diff) >= 0.5) {
    winner = diff > 0 ? 'CDB' : 'LCI/LCA';
  }

  return {
    irRatePct: irRate * 100,
    cdbGrossReturn,
    cdbNetReturn,
    cdbFinalNet,
    lciNetReturn,
    lciFinalNet,
    equivalentLciPctOfCdi,
    winner,
    differenceBRL: Math.abs(diff),
  };
}

export interface EmergencyFundCalc {
  targetAmount: number;
  monthlyNetYieldAtCdi: number;
  monthsToBuild: number | null;
}

export function calculateEmergencyFund(
  monthlyExpenses: number,
  monthsCoverage: number,
  annualCdiPct: number,
  monthlySurplus: number
): EmergencyFundCalc {
  const targetAmount = Math.max(0, monthlyExpenses) * Math.max(1, monthsCoverage);
  const monthlyRate = annualToMonthlyRate(annualCdiPct);
  const monthlyNetYieldAtCdi = targetAmount * monthlyRate * 0.85;
  const monthsToBuild =
    monthlySurplus > 0 ? Math.ceil(targetAmount / monthlySurplus) : null;

  return {
    targetAmount,
    monthlyNetYieldAtCdi,
    monthsToBuild,
  };
}

const PT_BR_MONTHS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function getAvailableTransactionMonths(
  transactions: Transaction[],
  currentMonth: string
): string[] {
  const set = new Set<string>();
  if (/^\d{4}-\d{2}$/.test(currentMonth)) {
    set.add(currentMonth);
  }
  for (const tx of transactions) {
    if (typeof tx.date === 'string' && /^\d{4}-\d{2}/.test(tx.date)) {
      set.add(tx.date.slice(0, 7));
    }
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function formatMonthLabel(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [year, monthStr] = monthKey.split('-');
  const idx = Number(monthStr) - 1;
  const label = PT_BR_MONTHS[idx] ?? monthStr;
  return `${label}/${year}`;
}

export interface WeightedPurchaseResult {
  quantity: number;
  averagePrice: number;
  totalCost: number;
}

export function calculateWeightedAveragePurchase(
  currentQty: number,
  currentAvgPrice: number,
  addedQty: number,
  purchasePrice: number
): WeightedPurchaseResult {
  const safeCurrentQty = Math.max(0, Number(currentQty) || 0);
  const safeCurrentAvg = Math.max(0, Number(currentAvgPrice) || 0);
  const safeAddedQty = Math.max(0, Number(addedQty) || 0);
  const safePurchasePrice = Math.max(0, Number(purchasePrice) || 0);

  const quantity =
    Math.round((safeCurrentQty + safeAddedQty) * 10000) / 10000;
  const totalCost =
    safeCurrentQty * safeCurrentAvg + safeAddedQty * safePurchasePrice;
  const averagePrice =
    quantity > 0 ? Math.round((totalCost / quantity) * 10000) / 10000 : 0;

  return {
    quantity,
    averagePrice,
    totalCost: Math.round(totalCost * 100) / 100,
  };
}

export interface TesouroMarkToMarketInput {
  principal: number;
  selicAnnualPct: number;
  ipcaAnnualPct: number;
  contractedRealRatePct: number;
  marketRealRatePct: number;
  yearsToMaturity: number;
  holdingYears?: number;
}

export interface TesouroMarkToMarketResult {
  selicEarlyValue: number;
  selicEarlyReturnPct: number;
  ipcaEarlyValue: number;
  ipcaEarlyReturnPct: number;
  ipcaCurveValue: number;
  markToMarketImpactBRL: number;
  markToMarketImpactPct: number;
  selicMaturityValue: number;
  ipcaMaturityValue: number;
  remainingYears: number;
}

export function calculateTesouroMarkToMarket(
  input: TesouroMarkToMarketInput
): TesouroMarkToMarketResult {
  const principal = Math.max(0, Number(input.principal) || 0);
  const selicFactor = 1 + (Number(input.selicAnnualPct) || 0) / 100;
  const ipcaFactor = 1 + (Number(input.ipcaAnnualPct) || 0) / 100;
  const contractedFactor =
    ipcaFactor * (1 + (Number(input.contractedRealRatePct) || 0) / 100);
  const marketFactor =
    ipcaFactor * (1 + (Number(input.marketRealRatePct) || 0) / 100);

  const yearsToMaturity = Math.max(
    1,
    Math.min(30, Number(input.yearsToMaturity) || 10)
  );
  const holdingYears = Math.max(
    0.25,
    Math.min(yearsToMaturity, Number(input.holdingYears ?? 1))
  );
  const remainingYears = Math.max(0, yearsToMaturity - holdingYears);

  const selicEarlyValue = principal * Math.pow(selicFactor, holdingYears);
  const selicMaturityValue = principal * Math.pow(selicFactor, yearsToMaturity);

  const ipcaMaturityValue =
    principal * Math.pow(contractedFactor, yearsToMaturity);
  const ipcaCurveValue = principal * Math.pow(contractedFactor, holdingYears);
  const ipcaEarlyValue =
    remainingYears > 0 && marketFactor > 0
      ? ipcaMaturityValue / Math.pow(marketFactor, remainingYears)
      : ipcaMaturityValue;

  const markToMarketImpactBRL = ipcaEarlyValue - ipcaCurveValue;
  const markToMarketImpactPct =
    ipcaCurveValue > 0 ? (markToMarketImpactBRL / ipcaCurveValue) * 100 : 0;

  return {
    selicEarlyValue,
    selicEarlyReturnPct:
      principal > 0 ? ((selicEarlyValue / principal) - 1) * 100 : 0,
    ipcaEarlyValue,
    ipcaEarlyReturnPct:
      principal > 0 ? ((ipcaEarlyValue / principal) - 1) * 100 : 0,
    ipcaCurveValue,
    markToMarketImpactBRL,
    markToMarketImpactPct,
    selicMaturityValue,
    ipcaMaturityValue,
    remainingYears,
  };
}

export interface AccountCategorySubtotal {
  category: AccountCategory;
  total: number;
  count: number;
}

export interface AccountsSummary {
  totalBalance: number;
  count: number;
  byCategory: AccountCategorySubtotal[];
}

export function calculateAccountsSummary(
  accounts: BankAccount[]
): AccountsSummary {
  const totals = new Map<AccountCategory, { total: number; count: number }>();
  for (const cat of ACCOUNT_CATEGORIES) {
    totals.set(cat, { total: 0, count: 0 });
  }

  let totalBalance = 0;
  for (const acc of accounts) {
    const safeBalance = Math.max(0, Number(acc.balance) || 0);
    totalBalance += safeBalance;
    const entry = totals.get(acc.category) ?? { total: 0, count: 0 };
    entry.total += safeBalance;
    entry.count += 1;
    totals.set(acc.category, entry);
  }

  const byCategory: AccountCategorySubtotal[] = ACCOUNT_CATEGORIES.map(
    (category) => {
      const entry = totals.get(category) ?? { total: 0, count: 0 };
      return {
        category,
        total: Math.round(entry.total * 100) / 100,
        count: entry.count,
      };
    }
  );

  return {
    totalBalance: Math.round(totalBalance * 100) / 100,
    count: accounts.length,
    byCategory,
  };
}

export function generateAutoTicker(
  name: string,
  assetClass: AssetClass
): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]+/g, ' ')
    .trim();

  const words = normalized.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const joined = `${words[0].slice(0, 8)}-${words[1].slice(0, 5)}`;
    return joined.slice(0, 14);
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 14);
  }

  if (assetClass === 'Caixa / Poupança') return 'CAIXA';
  if (assetClass === 'Tesouro Direto') return 'TESOURO';
  if (assetClass === 'CDB / Renda Fixa') return 'CDB-RF';
  return 'ATIVO';
}

export function clearPersonalDataState(state: AppState): AppState {
  return {
    ...state,
    accounts: [],
    transactions: [],
    goals: [],
    assets: [],
    chatHistory: [],
  };
}

export function getAcademyRank(completedCount: number, quizzesCount: number): string {
  const totalPoints = completedCount + quizzesCount;
  if (totalPoints >= 14) return 'Estrategista';
  if (totalPoints >= 9) return 'Investidor Consistente';
  if (totalPoints >= 4) return 'Em Evolução';
  return 'Fundamentos';
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  data?: AppState;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Arquivo JSON inválido ou vazio.' };
  }

  const candidate = raw as Partial<AppState>;
  if (!Array.isArray(candidate.transactions)) {
    return {
      valid: false,
      error: 'O backup não contém uma lista válida de lançamentos.',
    };
  }
  if (!Array.isArray(candidate.assets)) {
    return {
      valid: false,
      error: 'O backup não contém uma lista válida de ativos.',
    };
  }
  if (!Array.isArray(candidate.goals)) {
    return {
      valid: false,
      error: 'O backup não contém uma lista válida de metas.',
    };
  }

  const targetRF =
    typeof candidate.settings?.targetFixedIncomePct === 'number' &&
    Number.isFinite(candidate.settings.targetFixedIncomePct)
      ? Math.max(0, Math.min(100, Math.round(candidate.settings.targetFixedIncomePct)))
      : 55;

  const validAccountCategories = new Set<string>(ACCOUNT_CATEGORIES);

  const sanitized: AppState = {
    version: 2,
    accounts: Array.isArray(candidate.accounts)
      ? candidate.accounts
          .filter(
            (acc) =>
              acc &&
              typeof acc.id === 'string' &&
              typeof acc.name === 'string' &&
              typeof acc.balance === 'number' &&
              Number.isFinite(acc.balance)
          )
          .map((acc) => ({
            id: acc.id,
            name: acc.name,
            category: validAccountCategories.has(acc.category)
              ? acc.category
              : 'Reserva / Cofrinho',
            balance: Math.max(0, acc.balance),
            updatedAt:
              typeof acc.updatedAt === 'string'
                ? acc.updatedAt
                : new Date().toISOString().slice(0, 10),
          }))
      : [],
    transactions: candidate.transactions.filter(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        typeof t.description === 'string' &&
        typeof t.amount === 'number' &&
        (t.type === 'income' || t.type === 'expense')
    ),
    goals: candidate.goals.filter(
      (g) =>
        g &&
        typeof g.id === 'string' &&
        typeof g.name === 'string' &&
        typeof g.targetAmount === 'number'
    ),
    assets: candidate.assets.filter(
      (a) =>
        a &&
        typeof a.id === 'string' &&
        typeof a.ticker === 'string' &&
        typeof a.quantity === 'number' &&
        typeof a.averagePrice === 'number'
    ),
    completedLessons: Array.isArray(candidate.completedLessons)
      ? candidate.completedLessons.filter((l): l is string => typeof l === 'string')
      : [],
    completedQuizzes: Array.isArray(candidate.completedQuizzes)
      ? candidate.completedQuizzes.filter((q): q is string => typeof q === 'string')
      : [],
    settings: {
      brapiToken:
        typeof candidate.settings?.brapiToken === 'string'
          ? candidate.settings.brapiToken
          : '',
      geminiApiKey:
        typeof candidate.settings?.geminiApiKey === 'string'
          ? candidate.settings.geminiApiKey
          : '',
      watchlistTickers: Array.isArray(candidate.settings?.watchlistTickers)
        ? candidate.settings.watchlistTickers
            .filter((t): t is string => typeof t === 'string')
            .map((t) => t.trim().toUpperCase())
            .filter((t) => /^[A-Z0-9]{4,7}$/.test(t))
        : ['PETR4', 'VALE3', 'ITUB4', 'MGLU3'],
      targetFixedIncomePct: targetRF,
      preferredRatePreset:
        candidate.settings?.preferredRatePreset ?? 'cdi_100',
    },
    chatHistory: Array.isArray(candidate.chatHistory)
      ? candidate.chatHistory.filter(
          (m) =>
            m &&
            typeof m.id === 'string' &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string'
        )
      : [],
  };

  return { valid: true, data: sanitized };
}
