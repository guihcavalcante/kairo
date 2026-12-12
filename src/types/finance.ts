export type NavTab =
  | 'dashboard'
  | 'portfolio'
  | 'projections'
  | 'academy'
  | 'copilot'
  | 'settings';

export type TransactionType = 'income' | 'expense';

export type ExpenseCategory =
  | 'Moradia'
  | 'Alimentação'
  | 'Transporte'
  | 'Saúde'
  | 'Educação'
  | 'Lazer'
  | 'Assinaturas'
  | 'Investimentos'
  | 'Salário'
  | 'Proventos'
  | 'Renda Extra'
  | 'Outros';

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: TransactionType;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM
  monthlyTarget: number;
}

export type AccountCategory =
  | 'Reserva / Cofrinho'
  | 'Conta Corrente / Digital'
  | 'Dinheiro Físico';

export interface BankAccount {
  id: string;
  name: string;
  category: AccountCategory;
  balance: number;
  updatedAt: string; // YYYY-MM-DD
}

export type AssetClass =
  | 'Caixa / Poupança'
  | 'Tesouro Direto'
  | 'CDB / Renda Fixa'
  | 'Ações'
  | 'FIIs'
  | 'ETFs';

export interface PortfolioAsset {
  id: string;
  ticker: string;
  name: string;
  assetClass: AssetClass;
  quantity: number;
  averagePrice: number;
  manualPrice?: number;
  thesis: string;
  targetAllocationPct?: number;
  updatedAt: string;
}

export interface MarketQuote {
  symbol: string;
  shortName: string;
  longName?: string;
  regularMarketPrice: number;
  regularMarketChange: number;
  regularMarketChangePercent: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  currency: string;
  updatedAt: string;
  isPublicFallback?: boolean;
}

export interface MacroIndicators {
  selicMeta: number;
  selicMonthly: number;
  cdiAnnual: number;
  ipcaAnnualEstimate: number;
  referenceDate: string;
  source: 'bcb_live' | 'fallback';
  fetchedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface UserSettings {
  brapiToken: string;
  geminiApiKey: string;
  watchlistTickers: string[];
  targetFixedIncomePct: number; // 0-100, remainder is Renda Variável
  preferredRatePreset: 'cdi_100' | 'cdi_110' | 'ipca_6' | 'custom';
}

export interface AppState {
  version: number;
  accounts: BankAccount[];
  transactions: Transaction[];
  goals: SavingsGoal[];
  assets: PortfolioAsset[];
  completedLessons: string[];
  completedQuizzes: string[];
  settings: UserSettings;
  chatHistory: ChatMessage[];
}

export interface ProjectionInput {
  initialAmount: number;
  monthlyContribution: number;
  years: number;
  annualNominalRatePct: number;
  annualInflationPct: number;
  adjustForInflation: boolean;
  targetMonthlyPassiveIncome: number;
}

export interface ProjectionPoint {
  year: number;
  label: string;
  invested: number;
  interest: number;
  total: number;
  monthlyPassiveIncome: number;
}

export interface ProjectionResult {
  points: ProjectionPoint[];
  finalTotal: number;
  totalInvested: number;
  totalInterest: number;
  finalMonthlyPassiveIncome: number;
  effectiveAnnualRatePct: number;
  fireReachedYear: number | null;
}

export interface EnrichedAsset extends PortfolioAsset {
  currentPrice: number;
  totalCost: number;
  marketValue: number;
  gainValue: number;
  gainPercent: number;
  dayChangePercent: number | null;
  weightPercent: number;
  isLiveQuote: boolean;
}

export interface PortfolioMetrics {
  enrichedAssets: EnrichedAsset[];
  totalCost: number;
  totalMarketValue: number;
  totalGainValue: number;
  totalGainPercent: number;
  allocationByClass: {
    assetClass: AssetClass;
    value: number;
    percentage: number;
    color: string;
  }[];
}

export interface DiversificationInsights {
  fixedIncomeValue: number;
  variableIncomeValue: number;
  fixedIncomePct: number;
  variableIncomePct: number;
  targetFixedIncomePct: number;
  targetVariableIncomePct: number;
  rebalanceAction: 'aportar_rf' | 'aportar_rv' | 'equilibrado';
  rebalanceGapPct: number;
  rebalanceGapBRL: number;
  topHoldingTicker: string | null;
  topHoldingWeightPct: number;
  hasConcentrationRisk: boolean;
  documentedThesesCount: number;
  classesCoveredCount: number;
}
