import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Calendar,
  Check,
  Edit3,
  Landmark,
  PiggyBank,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AccountCategory,
  BankAccount,
  ExpenseCategory,
  MacroIndicators,
  SavingsGoal,
  Transaction,
  TransactionType,
} from '../types/finance';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/seedData';
import {
  ACCOUNT_CATEGORIES,
  calculateCashflowSummary,
  formatBRL,
  formatCompactBRL,
  formatMonthLabel,
  formatPercent,
  type AccountsSummary,
} from '../utils/finance';

interface DashboardViewProps {
  accounts: BankAccount[];
  accountsSummary: AccountsSummary;
  transactions: Transaction[];
  goals: SavingsGoal[];
  portfolioTotalValue: number;
  macro: MacroIndicators;
  selectedMonth: string;
  currentMonth: string;
  availableMonths: string[];
  onSelectMonth: (month: string) => void;
  onAddAccount: (account: Omit<BankAccount, 'id' | 'updatedAt'>) => void;
  onUpdateAccountBalance: (id: string, nextBalance: number) => void;
  onDeleteAccount: (id: string) => void;
  onAddTransaction: (tx: Omit<Transaction, 'id'>) => void;
  onDeleteTransaction: (id: string) => void;
  onAddGoal: (goal: Omit<SavingsGoal, 'id'>) => void;
  onContributeGoal: (id: string, delta: number) => void;
  onDeleteGoal: (id: string) => void;
  onLoadDemoData: () => void;
  onSimulateInvestablePower: () => void;
  openTxModalTrigger: number;
}

export function DashboardView({
  accounts,
  accountsSummary,
  transactions,
  goals,
  portfolioTotalValue,
  macro,
  selectedMonth,
  currentMonth,
  availableMonths,
  onSelectMonth,
  onAddAccount,
  onUpdateAccountBalance,
  onDeleteAccount,
  onAddTransaction,
  onDeleteTransaction,
  onAddGoal,
  onContributeGoal,
  onDeleteGoal,
  onLoadDemoData,
  onSimulateInvestablePower,
  openTxModalTrigger,
}: DashboardViewProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Transaction modal state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [lastTrigger, setLastTrigger] = useState(openTxModalTrigger);
  if (openTxModalTrigger !== lastTrigger) {
    setLastTrigger(openTxModalTrigger);
    setTxModalOpen(true);
  }

  const [txDescription, setTxDescription] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txCategory, setTxCategory] = useState<ExpenseCategory>('Alimentação');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txError, setTxError] = useState('');

  // Goal modal state
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('');
  const [goalMonthly, setGoalMonthly] = useState('');
  const [goalDeadline, setGoalDeadline] = useState('2027-12');
  const [goalError, setGoalError] = useState('');

  // Inline quick contribute state
  const [contributingGoalId, setContributingGoalId] = useState<string | null>(null);
  const [contributeAmount, setContributeAmount] = useState('500');

  // Accounts & Balances state
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accName, setAccName] = useState('');
  const [accCategory, setAccCategory] =
    useState<AccountCategory>('Reserva / Cofrinho');
  const [accBalance, setAccBalance] = useState('');
  const [accError, setAccError] = useState('');

  // 1-click inline balance update state
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editingBalanceDraft, setEditingBalanceDraft] = useState('');

  const monthPrefix = selectedMonth === 'all' ? undefined : selectedMonth;

  const monthTransactions = useMemo(() => {
    return monthPrefix
      ? transactions.filter((t) => t.date.startsWith(monthPrefix))
      : transactions;
  }, [transactions, monthPrefix]);

  const summary = useMemo(
    () => calculateCashflowSummary(transactions, monthPrefix),
    [transactions, monthPrefix]
  );

  const totalPatrimony = portfolioTotalValue + accountsSummary.totalBalance;
  const showOnboarding = accounts.length === 0 && transactions.length === 0;

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthTransactions
      .filter((t) => (typeFilter === 'all' ? true : t.type === typeFilter))
      .filter((t) =>
        categoryFilter === 'all' ? true : t.category === categoryFilter
      )
      .filter((t) =>
        q
          ? t.description.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [monthTransactions, typeFilter, categoryFilter, searchQuery]);

  const chartData = useMemo(() => {
    return summary.categoryBreakdown.slice(0, 5).map((item) => ({
      name: item.category,
      valor: Number(item.amount.toFixed(2)),
    }));
  }, [summary.categoryBreakdown]);

  const handleTxTypeChange = (nextType: TransactionType) => {
    setTxType(nextType);
    setTxCategory(nextType === 'income' ? 'Salário' : 'Alimentação');
  };

  const handleTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedDesc = txDescription.trim();
    const numericAmount = Number(txAmount.replace(',', '.'));

    if (!trimmedDesc) {
      setTxError('Informe uma descrição para o lançamento.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setTxError('Informe um valor numérico maior que zero.');
      return;
    }
    if (!txDate) {
      setTxError('Selecione uma data válida.');
      return;
    }

    onAddTransaction({
      description: trimmedDesc,
      amount: numericAmount,
      type: txType,
      category: txCategory,
      date: txDate,
    });

    const txMonth = txDate.slice(0, 7);
    if (selectedMonth !== 'all' && txMonth !== selectedMonth) {
      onSelectMonth(txMonth);
    }

    setTxDescription('');
    setTxAmount('');
    setTxError('');
    setTxModalOpen(false);
  };

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = goalName.trim();
    const targetNum = Number(goalTarget.replace(',', '.'));
    const currentNum = Number(goalCurrent.replace(',', '.') || '0');
    const monthlyNum = Number(goalMonthly.replace(',', '.') || '0');

    if (!trimmedName) {
      setGoalError('Informe o nome da meta.');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum <= 0) {
      setGoalError('O valor alvo deve ser maior que zero.');
      return;
    }
    if (!Number.isFinite(currentNum) || currentNum < 0) {
      setGoalError('O valor acumulado não pode ser negativo.');
      return;
    }

    onAddGoal({
      name: trimmedName,
      targetAmount: targetNum,
      currentAmount: currentNum,
      monthlyTarget: Math.max(0, monthlyNum),
      deadline: goalDeadline || '2028-12',
    });

    setGoalName('');
    setGoalTarget('');
    setGoalCurrent('');
    setGoalMonthly('');
    setGoalError('');
    setGoalModalOpen(false);
  };

  const handleQuickContribute = (goalId: string) => {
    const val = Number(contributeAmount.replace(',', '.'));
    if (!Number.isFinite(val) || val <= 0) return;
    onContributeGoal(goalId, val);
    setContributingGoalId(null);
    setContributeAmount('500');
  };

  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = accName.trim();
    const numericBalance = Number(accBalance.replace(',', '.'));

    if (!cleanName) {
      setAccError('Informe o nome da conta ou reserva (ex.: Poupança BB).');
      return;
    }
    if (!Number.isFinite(numericBalance) || numericBalance < 0) {
      setAccError('Informe um saldo atual válido (zero ou maior).');
      return;
    }

    onAddAccount({
      name: cleanName,
      category: accCategory,
      balance: numericBalance,
    });

    setAccName('');
    setAccCategory('Reserva / Cofrinho');
    setAccBalance('');
    setAccError('');
    setAccountModalOpen(false);
  };

  const handleStartEditBalance = (account: BankAccount) => {
    setEditingAccountId(account.id);
    setEditingBalanceDraft(String(account.balance));
  };

  const handleSaveEditBalance = (accountId: string) => {
    const numericBalance = Number(editingBalanceDraft.replace(',', '.'));
    if (!Number.isFinite(numericBalance) || numericBalance < 0) return;
    onUpdateAccountBalance(accountId, numericBalance);
    setEditingAccountId(null);
    setEditingBalanceDraft('');
  };

  const renderCategoryIcon = (category: AccountCategory) => {
    if (category === 'Reserva / Cofrinho') {
      return <PiggyBank className="h-3.5 w-3.5 text-teal-400 shrink-0" />;
    }
    if (category === 'Conta Corrente / Digital') {
      return <Landmark className="h-3.5 w-3.5 text-violet-400 shrink-0" />;
    }
    return <Banknote className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
  };

  const availableCategories = Array.from(
    new Set(monthTransactions.map((t) => t.category))
  );

  const periodLabel =
    selectedMonth === 'all'
      ? 'Todos os meses'
      : formatMonthLabel(selectedMonth);

  return (
    <div className="space-y-7">
      {/* Month Period Selector Strip */}
      <section
        aria-label="Filtro de competência mensal"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Calendar className="h-3.5 w-3.5 text-violet-400 shrink-0" />
          <span>
            Competência exibida:{' '}
            <strong className="font-medium text-zinc-100">{periodLabel}</strong>
          </span>
          <span aria-hidden="true" className="text-zinc-700">
            ·
          </span>
          <span className="font-mono tabular-nums text-zinc-500">
            {monthTransactions.length}{' '}
            {monthTransactions.length === 1 ? 'lançamento' : 'lançamentos'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dashboard-month-select" className="sr-only">
            Selecionar mês de referência
          </label>
          <select
            id="dashboard-month-select"
            value={selectedMonth}
            onChange={(e) => onSelectMonth(e.target.value)}
            className="rounded-lg bg-[#111114] border border-[#2A2A32] px-3 py-1.5 font-mono text-xs text-zinc-100 focus:border-violet-500 focus:outline-none cursor-pointer"
          >
            {availableMonths.map((month) => (
              <option key={month} value={month}>
                {formatMonthLabel(month)}
                {month === currentMonth ? ' (Mês atual)' : ''}
              </option>
            ))}
            <option value="all">Todos os meses</option>
          </select>
        </div>
      </section>

      {/* Lightweight Onboarding Guide (only when portal has no accounts and no transactions) */}
      {showOnboarding && (
        <section
          aria-label="Guia rápido de boas-vindas"
          className="rounded-xl bg-[#111114] border border-violet-500/35 p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Guia rápido · Primeiros passos no Kairo</span>
              </div>
              <h2 className="mt-1.5 text-base font-semibold text-[#F4F4F5]">
                Seu painel está pronto para seus números reais
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                Cadastre seus saldos bancários de hoje, registre seu fluxo do mês
                ou carregue um exemplo completo para explorar.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-lg bg-[#0B0B0E] border border-[#232329] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  1. Minhas Contas &amp; Saldos
                </div>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                  Registre Poupança, Cofrinhos, Conta Digital e Dinheiro Físico
                  sem precisar lançar saldo inicial como receita.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Adicionar minhas contas/saldos</span>
              </button>
            </div>

            <div className="rounded-lg bg-[#0B0B0E] border border-[#232329] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  2. Fluxo Mensal &amp; Extrato
                </div>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                  Lance entradas e despesas do mês para acompanhar categorias e
                  descobrir seu Poder de Aporte livre.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTxModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#32323B] bg-[#16161C] px-3.5 py-2 text-xs font-medium text-zinc-100 hover:bg-[#1E1E26] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Registrar gasto/receita</span>
              </button>
            </div>

            <div className="rounded-lg bg-[#0B0B0E] border border-[#232329] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-zinc-100">
                  3. Explorar com dados prontos
                </div>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                  Veja gráficos, carteira e metas preenchidos — depois limpe
                  tudo em 1 clique em Configurações.
                </p>
              </div>
              <button
                type="button"
                onClick={onLoadDemoData}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#32323B] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#191920] hover:text-zinc-100 transition-colors"
              >
                <span>Carregar exemplo de demonstração</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* KPI Strip — 4 crisp tabular metrics */}
      <section aria-label="Resumo financeiro" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5">
          <div className="text-xs font-medium text-zinc-400">
            Patrimônio consolidado
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#F4F4F5]">
            {formatBRL(totalPatrimony)}
          </div>
          <div className="mt-2 text-xs text-zinc-500 tabular-nums">
            Contas {formatCompactBRL(accountsSummary.totalBalance)} · Carteira{' '}
            {formatCompactBRL(portfolioTotalValue)}
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5">
          <div className="text-xs font-medium text-zinc-400">
            Poder de Aporte mensal
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              summary.netBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {summary.netBalance >= 0 ? '+' : ''}
            {formatBRL(summary.netBalance)}
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500 tabular-nums">
            <span>Entradas {formatCompactBRL(summary.totalIncome)}</span>
            <span aria-hidden="true">·</span>
            <span>Saídas {formatCompactBRL(summary.totalExpense)}</span>
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5">
          <div className="text-xs font-medium text-zinc-400">
            Taxa de poupança
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#F4F4F5]">
            {formatPercent(summary.savingsRatePct)}
          </div>
          <div className="mt-2 text-xs text-zinc-500">
            {summary.savingsRatePct >= 30
              ? 'Ritmo forte de acumulação'
              : summary.savingsRatePct >= 15
                ? 'Dentro da meta saudável'
                : 'Atenção à margem mensal'}
          </div>
        </div>

        <div className="rounded-xl bg-[#111114] border border-[#232329] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>Taxa Selic Meta (BCB)</span>
            <span className="text-zinc-500">
              {macro.source === 'bcb_live' ? 'BCB ao vivo' : 'Referência'}
            </span>
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-violet-300">
            {formatPercent(macro.selicMeta)}{' '}
            <span className="text-xs font-normal text-zinc-500">a.a.</span>
          </div>
          <div className="mt-2 text-xs text-zinc-500 tabular-nums">
            CDI {formatPercent(macro.cdiAnnual)} · Mês{' '}
            {formatPercent(macro.selicMonthly)}
          </div>
        </div>
      </section>

      {/* Minhas Contas & Saldos — Simple 1-Click Balance Tracking */}
      <section
        aria-label="Minhas Contas e Saldos"
        className="rounded-xl bg-[#111114] border border-[#232329] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#232329]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Minhas Contas &amp; Saldos
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Poupança, cofrinhos, conta digital e dinheiro físico — clique no
              valor para atualizar rapidamente
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] text-zinc-500">Total em contas</div>
              <div className="font-mono text-sm font-semibold tabular-nums text-teal-400">
                {formatBRL(accountsSummary.totalBalance)}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#32323B] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#191920] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova conta</span>
            </button>
          </div>
        </div>

        {/* Subtotals by Account Type */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {accountsSummary.byCategory.map((group) => (
            <div
              key={group.category}
              className="rounded-lg bg-[#0B0B0E] border border-[#232329] px-4 py-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  {renderCategoryIcon(group.category)}
                  <span className="truncate">{group.category}</span>
                </div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-zinc-100">
                  {formatBRL(group.total)}
                </div>
              </div>
              <span className="font-mono text-[11px] text-zinc-500 shrink-0">
                {group.count} {group.count === 1 ? 'conta' : 'contas'}
              </span>
            </div>
          ))}
        </div>

        {/* Account Rows with 1-Click Inline Balance Edit */}
        {accounts.length === 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg bg-[#0B0B0E] border border-dashed border-[#2C2C35] px-4 py-4">
            <p className="text-xs text-zinc-400">
              Nenhuma conta cadastrada ainda. Adicione sua Poupança, Cofrinho,
              Conta Digital ou Dinheiro Físico para compor seu patrimônio real.
            </p>
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar conta</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#1F1F26]">
            {accounts.map((account) => {
              const isEditing = editingAccountId === account.id;
              return (
                <div
                  key={account.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-2.5 min-w-[180px] flex-1">
                    {renderCategoryIcon(account.category)}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-zinc-100 truncate">
                        {account.name}
                      </div>
                      <div className="text-xs text-zinc-500">
                        {account.category} · Atualizado em{' '}
                        {account.updatedAt.split('-').reverse().join('/')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSaveEditBalance(account.id);
                        }}
                        className="flex items-center gap-1.5"
                      >
                        <label
                          htmlFor={`edit-balance-${account.id}`}
                          className="sr-only"
                        >
                          Novo saldo de {account.name}
                        </label>
                        <div className="flex items-center rounded-md bg-[#09090B] border border-violet-500 px-2 py-1">
                          <span className="text-xs font-mono text-zinc-500 mr-1">
                            R$
                          </span>
                          <input
                            id={`edit-balance-${account.id}`}
                            type="number"
                            step="0.01"
                            min="0"
                            autoFocus
                            value={editingBalanceDraft}
                            onChange={(e) =>
                              setEditingBalanceDraft(e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setEditingAccountId(null);
                              }
                            }}
                            className="w-28 bg-transparent font-mono text-xs tabular-nums text-zinc-100 text-right focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          aria-label={`Salvar novo saldo de ${account.name}`}
                          className="rounded-md bg-violet-600 p-1.5 text-white hover:bg-violet-500 transition-colors"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAccountId(null)}
                          aria-label="Cancelar edição de saldo"
                          className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStartEditBalance(account)}
                        aria-label={`Atualizar saldo de ${account.name}`}
                        title="Clique para atualizar o saldo"
                        className="group inline-flex items-center gap-2 rounded-lg border border-transparent hover:border-[#32323B] hover:bg-[#17171E] px-2.5 py-1.5 transition-colors"
                      >
                        <span className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                          {formatBRL(account.balance)}
                        </span>
                        <Edit3 className="h-3.5 w-3.5 text-zinc-500 group-hover:text-violet-400 transition-colors" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteAccount(account.id)}
                      aria-label={`Excluir conta ${account.name}`}
                      className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Poder de Aporte — Visual Cashflow Strip + 1-Click Projections Handoff */}
      <section
        aria-label="Poder de Aporte mensal"
        className="rounded-xl bg-[#111114] border border-[#232329] p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#F4F4F5]">
                  Fluxo mensal e Poder de Aporte
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {summary.investablePower > 0
                    ? `Sobram ${formatBRL(summary.investablePower)} este mês livres para acelerar seus objetivos e juros compostos.`
                    : summary.totalIncome === 0
                      ? 'Registre suas receitas e despesas para descobrir quanto sobra livre para aportar.'
                      : 'Suas saídas superaram as entradas neste período. Revise o orçamento antes de definir novos aportes.'}
                </p>
              </div>
              <div className="font-mono text-sm font-semibold tabular-nums text-emerald-400 whitespace-nowrap">
                Livre para investir: {formatBRL(summary.investablePower)}
              </div>
            </div>

            {/* Proportional Cashflow Bar */}
            {summary.totalIncome > 0 && (
              <div className="space-y-1.5">
                <div className="h-2.5 w-full rounded-full bg-[#1C1C22] overflow-hidden flex">
                  <div
                    className="h-full bg-zinc-500/80 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (summary.totalExpense / summary.totalIncome) * 100)}%`,
                    }}
                  />
                  {summary.investablePower > 0 && (
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (summary.investablePower / summary.totalIncome) * 100)}%`,
                      }}
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono tabular-nums text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-xs bg-zinc-500/80" />
                    Saídas: {formatBRL(summary.totalExpense)} (
                    {Math.min(
                      999,
                      (summary.totalExpense / summary.totalIncome) * 100
                    ).toFixed(0)}
                    %)
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <span className="h-2 w-2 rounded-xs bg-emerald-500" />
                    Poder de Aporte: {formatBRL(summary.investablePower)} (
                    {Math.max(0, summary.savingsRatePct)
                      .toFixed(1)
                      .replace('.', ',')}
                    %)
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onSimulateInvestablePower}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap w-full lg:w-auto focus-visible:outline-2 focus-visible:outline-violet-400"
            >
              <span>Simular aporte nas Projeções</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Main Analytics + Savings Goals Split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Category Expense Chart */}
        <div className="xl:col-span-7 min-w-0 rounded-xl bg-[#111114] border border-[#232329] p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-5 border-b border-[#232329]">
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                Orçamento por categoria
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Distribuição das saídas registradas no fluxo atual
              </p>
            </div>
            <div className="font-mono text-sm tabular-nums text-zinc-300">
              Total saídas: {formatBRL(summary.totalExpense)}
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm text-zinc-400">
                Nenhuma saída registrada ainda.
              </p>
              <button
                type="button"
                onClick={() => setTxModalOpen(true)}
                className="mt-3 px-4 py-2 text-xs font-medium rounded-lg bg-violet-600 text-white hover:bg-violet-500 transition-colors"
              >
                Registrar primeira despesa
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-6 flex-1 items-center">
              <div className="md:col-span-7 min-w-0 h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="#232329"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#A1A1AA', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      tickFormatter={(v: string) =>
                        v.length > 7 ? `${v.slice(0, 6)}.` : v
                      }
                    />
                    <YAxis
                      tick={{ fill: '#71717A', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      tickFormatter={(v: number) => {
                        if (v >= 1000) return `${(v / 1000).toFixed(1).replace('.', ',')}k`;
                        return `${Math.round(v)}`;
                      }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(139, 92, 246, 0.08)' }}
                      contentStyle={{
                        backgroundColor: '#17171C',
                        border: '1px solid #32323B',
                        borderRadius: '8px',
                        fontSize: '12px',
                        color: '#F4F4F5',
                      }}
                      formatter={(val) => [formatBRL(Number(val ?? 0)), 'Gasto']}
                    />
                    <Bar
                      dataKey="valor"
                      fill="#8B5CF6"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="md:col-span-5 divide-y divide-[#232329]">
                {summary.categoryBreakdown.slice(0, 6).map((item) => (
                  <div
                    key={item.category}
                    className="py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-200 font-medium">
                        {item.category}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-300">
                        {formatBRL(item.amount)}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded-full bg-[#1E1E25] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-violet-500/80"
                          style={{ width: `${Math.min(100, item.percentage)}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono text-[11px] tabular-nums text-zinc-500">
                        {item.percentage.toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Savings Goals */}
        <div className="xl:col-span-5 rounded-xl bg-[#111114] border border-[#232329] p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-5 border-b border-[#232329]">
            <div>
              <h2 className="text-base font-semibold text-[#F4F4F5]">
                Metas de economia
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Acompanhe reservas e objetivos financeiros
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGoalModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#32323B] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#191920] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova meta</span>
            </button>
          </div>

          {goals.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <Target className="h-6 w-6 text-zinc-500" />
              <p className="mt-2 text-sm text-zinc-400">
                Nenhuma meta cadastrada ainda.
              </p>
              <button
                type="button"
                onClick={() => setGoalModalOpen(true)}
                className="mt-3 rounded-lg bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
              >
                Criar primeira meta
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#232329] flex-1">
              {goals.map((goal) => {
                const pct =
                  goal.targetAmount > 0
                    ? Math.min(100, (goal.currentAmount / goal.targetAmount) * 100)
                    : 0;
                const isContributing = contributingGoalId === goal.id;

                return (
                  <div key={goal.id} className="py-4 first:pt-4 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-100 truncate">
                          {goal.name}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                          Prazo {goal.deadline} · Aporte planejado{' '}
                          {formatBRL(goal.monthlyTarget)}/mês
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setContributingGoalId(isContributing ? null : goal.id)
                          }
                          aria-label={`Aportar na meta ${goal.name}`}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-violet-300 hover:bg-violet-500/15 transition-colors whitespace-nowrap"
                        >
                          + Aportar
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGoal(goal.id)}
                          aria-label={`Excluir meta ${goal.name}`}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between text-xs font-mono tabular-nums">
                      <span className="text-zinc-200">
                        {formatBRL(goal.currentAmount)}
                      </span>
                      <span className="text-zinc-500">
                        de {formatBRL(goal.targetAmount)} ({pct.toFixed(0)}%)
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#1E1E25] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {isContributing && (
                      <div className="mt-3 flex items-center gap-2">
                        <label
                          htmlFor={`contribute-${goal.id}`}
                          className="sr-only"
                        >
                          Valor do aporte em reais
                        </label>
                        <input
                          id={`contribute-${goal.id}`}
                          type="number"
                          min="1"
                          step="any"
                          value={contributeAmount}
                          onChange={(e) => setContributeAmount(e.target.value)}
                          className="w-28 rounded-md bg-[#09090B] border border-[#32323B] px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-violet-500 focus:outline-none"
                          placeholder="500"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickContribute(goal.id)}
                          className="rounded-md bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setContributingGoalId(null)}
                          className="rounded-md px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Transactions Ledger */}
      <section className="rounded-xl bg-[#111114] border border-[#232329]">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 p-6 border-b border-[#232329]">
          <div>
            <h2 className="text-base font-semibold text-[#F4F4F5]">
              Extrato de lançamentos
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {filteredTransactions.length} de {monthTransactions.length}{' '}
              registros exibidos ({periodLabel})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
              <label htmlFor="tx-search" className="sr-only">
                Buscar lançamentos
              </label>
              <input
                id="tx-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar descrição..."
                className="w-44 sm:w-52 rounded-lg bg-[#09090B] border border-[#2A2A32] pl-8 pr-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            {/* Segmented type filter */}
            <div
              role="group"
              aria-label="Filtrar por tipo de lançamento"
              className="flex items-center rounded-lg bg-[#09090B] border border-[#232329] p-0.5"
            >
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'income', label: 'Entradas' },
                  { id: 'expense', label: 'Saídas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    typeFilter === tab.id
                      ? 'bg-[#1D1D24] text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Category filter */}
            <label htmlFor="tx-cat-filter" className="sr-only">
              Filtrar por categoria
            </label>
            <select
              id="tx-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg bg-[#09090B] border border-[#2A2A32] px-3 py-1.5 text-xs text-zinc-200 focus:border-violet-500 focus:outline-none"
            >
              <option value="all">Todas categorias</option>
              {availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-zinc-400">
              Nenhum lançamento encontrado com os filtros aplicados.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#232329] text-xs font-medium text-zinc-500">
                  <th className="py-3 pl-6 pr-4 font-medium">Descrição</th>
                  <th className="py-3 px-4 font-medium">Categoria</th>
                  <th className="py-3 px-4 font-medium">Data</th>
                  <th className="py-3 px-4 text-right font-medium">Valor</th>
                  <th className="py-3 pl-2 pr-6 text-right font-medium">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1D1D23] text-sm">
                {filteredTransactions.map((tx) => {
                  const isIncome = tx.type === 'income';
                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-[#15151A] transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-4 font-medium text-zinc-100">
                        {tx.description}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-400 whitespace-nowrap">
                        {tx.category}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-zinc-500 whitespace-nowrap">
                        {tx.date.split('-').reverse().join('/')}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                          isIncome ? 'text-emerald-400' : 'text-zinc-200'
                        }`}
                      >
                        <span className="inline-flex items-center justify-end gap-1">
                          {isIncome ? (
                            <ArrowUpRight className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5 text-rose-400" />
                          )}
                          {isIncome ? '+' : '-'} {formatBRL(tx.amount)}
                        </span>
                      </td>
                      <td className="py-3.5 pl-2 pr-6 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          aria-label={`Excluir lançamento "${tx.description}"`}
                          className="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal: Novo Lançamento */}
      {txModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-tx-title"
        >
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-[#2C2C35] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#232329]">
              <h3
                id="modal-tx-title"
                className="text-base font-semibold text-[#F4F4F5]"
              >
                Novo lançamento
              </h3>
              <button
                type="button"
                onClick={() => setTxModalOpen(false)}
                aria-label="Fechar modal de lançamento"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleTxSubmit} className="mt-5 space-y-4">
              {/* Type toggle */}
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-[#09090B] border border-[#232329] p-1">
                <button
                  type="button"
                  onClick={() => handleTxTypeChange('expense')}
                  className={`rounded-md py-2 text-xs font-medium transition-colors ${
                    txType === 'expense'
                      ? 'bg-[#1D1D24] text-rose-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Saída (Despesa)
                </button>
                <button
                  type="button"
                  onClick={() => handleTxTypeChange('income')}
                  className={`rounded-md py-2 text-xs font-medium transition-colors ${
                    txType === 'income'
                      ? 'bg-[#1D1D24] text-emerald-300'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Entrada (Receita)
                </button>
              </div>

              <div>
                <label
                  htmlFor="tx-desc-input"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Descrição
                </label>
                <input
                  id="tx-desc-input"
                  type="text"
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  placeholder="Ex.: Supermercado, Dividendos ITUB4..."
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="tx-amount-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Valor (R$)
                  </label>
                  <input
                    id="tx-amount-input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="0,00"
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tx-date-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Data
                  </label>
                  <input
                    id="tx-date-input"
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="tx-category-input"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Categoria
                </label>
                <select
                  id="tx-category-input"
                  value={txCategory}
                  onChange={(e) =>
                    setTxCategory(e.target.value as ExpenseCategory)
                  }
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                >
                  {(txType === 'income'
                    ? INCOME_CATEGORIES
                    : EXPENSE_CATEGORIES
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {txError && (
                <p role="alert" className="text-xs text-rose-400">
                  {txError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTxModalOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
                >
                  Salvar lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Nova Meta */}
      {goalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-goal-title"
        >
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-[#2C2C35] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#232329]">
              <h3
                id="modal-goal-title"
                className="text-base font-semibold text-[#F4F4F5]"
              >
                Nova meta de economia
              </h3>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                aria-label="Fechar modal de meta"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleGoalSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="goal-name-input"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Nome da meta
                </label>
                <input
                  id="goal-name-input"
                  type="text"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="Ex.: Reserva de Emergência, Entrada Imóvel..."
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="goal-target-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Valor alvo (R$)
                  </label>
                  <input
                    id="goal-target-input"
                    type="number"
                    min="1"
                    step="any"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    placeholder="30000"
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="goal-current-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Já acumulado (R$)
                  </label>
                  <input
                    id="goal-current-input"
                    type="number"
                    min="0"
                    step="any"
                    value={goalCurrent}
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    placeholder="0"
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="goal-monthly-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Aporte mensal (R$)
                  </label>
                  <input
                    id="goal-monthly-input"
                    type="number"
                    min="0"
                    step="any"
                    value={goalMonthly}
                    onChange={(e) => setGoalMonthly(e.target.value)}
                    placeholder="1000"
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="goal-deadline-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Prazo (AAAA-MM)
                  </label>
                  <input
                    id="goal-deadline-input"
                    type="month"
                    value={goalDeadline}
                    onChange={(e) => setGoalDeadline(e.target.value)}
                    className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              {goalError && (
                <p role="alert" className="text-xs text-rose-400">
                  {goalError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
                >
                  Criar meta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Nova Conta / Saldo */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-account-title"
        >
          <div className="w-full max-w-md rounded-xl bg-[#111114] border border-[#2C2C35] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#232329]">
              <div>
                <h3
                  id="modal-account-title"
                  className="text-base font-semibold text-[#F4F4F5]"
                >
                  Adicionar conta ou saldo
                </h3>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Sem ticker nem receita fictícia — apenas seu saldo real hoje
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                aria-label="Fechar modal de conta"
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAccountSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="account-name-input"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Nome da conta
                </label>
                <input
                  id="account-name-input"
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Ex.: Poupança BB, Cofrinho Mercado Pago, Dinheiro Físico"
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="account-category-select"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Tipo / Categoria
                </label>
                <select
                  id="account-category-select"
                  value={accCategory}
                  onChange={(e) =>
                    setAccCategory(e.target.value as AccountCategory)
                  }
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 text-sm text-zinc-100 focus:border-violet-500 focus:outline-none"
                >
                  {ACCOUNT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="account-balance-input"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Saldo atual (R$)
                </label>
                <input
                  id="account-balance-input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={accBalance}
                  onChange={(e) => setAccBalance(e.target.value)}
                  placeholder="0,00"
                  className="mt-1.5 w-full rounded-lg bg-[#09090B] border border-[#2C2C35] px-3 py-2 font-mono text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
                />
              </div>

              {accError && (
                <p role="alert" className="text-xs text-rose-400">
                  {accError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="rounded-lg px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-100"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors"
                >
                  Salvar conta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
