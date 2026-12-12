import { useCallback, useEffect, useState } from 'react';
import type {
  AppState,
  BankAccount,
  ChatMessage,
  PortfolioAsset,
  SavingsGoal,
  Transaction,
  UserSettings,
} from '../types/finance';
import { createDemoAppState, createInitialAppState } from '../data/seedData';
import {
  calculateWeightedAveragePurchase,
  clearPersonalDataState,
  validateBackupPayload,
} from '../utils/finance';

const STORAGE_KEY = 'kairo_finance_portal_v2';
const LEGACY_STORAGE_KEY = 'apice_finance_portal_v1';

function loadStateFromStorage(): AppState {
  if (typeof window === 'undefined') {
    return createInitialAppState();
  }
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createInitialAppState();
    const parsed = JSON.parse(raw);
    const validated = validateBackupPayload(parsed);
    if (validated.valid && validated.data) {
      return validated.data;
    }
    return createInitialAppState();
  } catch {
    return createInitialAppState();
  }
}

export function usePortalState() {
  const [state, setState] = useState<AppState>(() => loadStateFromStorage());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const addAccount = useCallback(
    (account: Omit<BankAccount, 'id' | 'updatedAt'>) => {
      const id = `acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const todayIso = new Date().toISOString().slice(0, 10);
      setState((prev) => ({
        ...prev,
        accounts: [
          ...prev.accounts,
          {
            ...account,
            name: account.name.trim(),
            balance: Math.max(0, Number(account.balance) || 0),
            id,
            updatedAt: todayIso,
          },
        ],
      }));
    },
    []
  );

  const updateAccountBalance = useCallback((id: string, nextBalance: number) => {
    if (!Number.isFinite(nextBalance) || nextBalance < 0) return;
    const todayIso = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.map((acc) =>
        acc.id === id
          ? {
              ...acc,
              balance: Math.round(nextBalance * 100) / 100,
              updatedAt: todayIso,
            }
          : acc
      ),
    }));
  }, []);

  const deleteAccount = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((acc) => acc.id !== id),
    }));
  }, []);

  const addTransaction = useCallback((tx: Omit<Transaction, 'id'>) => {
    const id = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setState((prev) => ({
      ...prev,
      transactions: [{ ...tx, id }, ...prev.transactions],
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }));
  }, []);

  const addGoal = useCallback((goal: Omit<SavingsGoal, 'id'>) => {
    const id = `goal-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      goals: [...prev.goals, { ...goal, id }],
    }));
  }, []);

  const contributeGoal = useCallback((id: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id
          ? { ...g, currentAmount: Math.max(0, g.currentAmount + delta) }
          : g
      ),
    }));
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  }, []);

  const addAsset = useCallback(
    (asset: Omit<PortfolioAsset, 'id' | 'updatedAt'>) => {
      const id = `asset-${Date.now()}`;
      const todayIso = new Date().toISOString().slice(0, 10);
      setState((prev) => ({
        ...prev,
        assets: [
          {
            ...asset,
            ticker: asset.ticker.trim().toUpperCase(),
            id,
            updatedAt: todayIso,
          },
          ...prev.assets,
        ],
      }));
    },
    []
  );

  const updateAssetThesis = useCallback((id: string, thesis: string) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    setState((prev) => ({
      ...prev,
      assets: prev.assets.map((a) =>
        a.id === id ? { ...a, thesis, updatedAt: todayIso } : a
      ),
    }));
  }, []);

  const deleteAsset = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      assets: prev.assets.filter((a) => a.id !== id),
    }));
  }, []);

  const buyMoreAsset = useCallback(
    (id: string, addedQty: number, purchasePrice: number) => {
      if (
        !Number.isFinite(addedQty) ||
        addedQty <= 0 ||
        !Number.isFinite(purchasePrice) ||
        purchasePrice <= 0
      ) {
        return;
      }
      const todayIso = new Date().toISOString().slice(0, 10);
      setState((prev) => ({
        ...prev,
        assets: prev.assets.map((asset) => {
          if (asset.id !== id) return asset;
          const updated = calculateWeightedAveragePurchase(
            asset.quantity,
            asset.averagePrice,
            addedQty,
            purchasePrice
          );
          return {
            ...asset,
            quantity: updated.quantity,
            averagePrice: updated.averagePrice,
            updatedAt: todayIso,
          };
        }),
      }));
    },
    []
  );

  const toggleLessonComplete = useCallback((lessonId: string) => {
    setState((prev) => {
      const exists = prev.completedLessons.includes(lessonId);
      return {
        ...prev,
        completedLessons: exists
          ? prev.completedLessons.filter((l) => l !== lessonId)
          : [...prev.completedLessons, lessonId],
      };
    });
  }, []);

  const markQuizCompleted = useCallback((moduleId: string) => {
    setState((prev) => {
      if (prev.completedQuizzes.includes(moduleId)) return prev;
      return {
        ...prev,
        completedQuizzes: [...prev.completedQuizzes, moduleId],
      };
    });
  }, []);

  const addWatchlistTicker = useCallback((rawTicker: string) => {
    const normalized = rawTicker.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,7}$/.test(normalized)) {
      return { ok: false, error: 'Informe um ticker válido da B3 (ex.: WEGE3, BOVA11).' };
    }
    let added = false;
    setState((prev) => {
      if (prev.settings.watchlistTickers.includes(normalized)) {
        return prev;
      }
      added = true;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          watchlistTickers: [...prev.settings.watchlistTickers, normalized].slice(0, 12),
        },
      };
    });
    return added
      ? { ok: true }
      : { ok: true, alreadyExists: true };
  }, []);

  const removeWatchlistTicker = useCallback((ticker: string) => {
    const normalized = ticker.trim().toUpperCase();
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        watchlistTickers: prev.settings.watchlistTickers.filter(
          (t) => t !== normalized
        ),
      },
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const appendChatMessages = useCallback((messages: ChatMessage[]) => {
    setState((prev) => ({
      ...prev,
      chatHistory: [...prev.chatHistory, ...messages].slice(-40),
    }));
  }, []);

  const clearChatHistory = useCallback(() => {
    setState((prev) => ({
      ...prev,
      chatHistory: [],
    }));
  }, []);

  const importState = useCallback((raw: unknown) => {
    const validated = validateBackupPayload(raw);
    if (!validated.valid || !validated.data) {
      return { ok: false, error: validated.error ?? 'Backup inválido.' };
    }
    setState(validated.data);
    return { ok: true };
  }, []);

  const clearPersonalData = useCallback(() => {
    setState((prev) => clearPersonalDataState(prev));
  }, []);

  const loadDemoData = useCallback(() => {
    const demo = createDemoAppState();
    setState((prev) => ({
      ...demo,
      completedLessons:
        prev.completedLessons.length > 0
          ? prev.completedLessons
          : demo.completedLessons,
      completedQuizzes:
        prev.completedQuizzes.length > 0
          ? prev.completedQuizzes
          : demo.completedQuizzes,
      settings: {
        ...demo.settings,
        brapiToken: prev.settings.brapiToken,
        geminiApiKey: prev.settings.geminiApiKey,
        watchlistTickers:
          prev.settings.watchlistTickers.length > 0
            ? prev.settings.watchlistTickers
            : demo.settings.watchlistTickers,
      },
    }));
  }, []);

  return {
    state,
    addAccount,
    updateAccountBalance,
    deleteAccount,
    addTransaction,
    deleteTransaction,
    addGoal,
    contributeGoal,
    deleteGoal,
    addAsset,
    buyMoreAsset,
    updateAssetThesis,
    deleteAsset,
    toggleLessonComplete,
    markQuizCompleted,
    addWatchlistTicker,
    removeWatchlistTicker,
    updateSettings,
    appendChatMessages,
    clearChatHistory,
    importState,
    clearPersonalData,
    loadDemoData,
  };
}
