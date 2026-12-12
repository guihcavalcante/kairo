import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppState,
  MacroIndicators,
  UserSettings,
} from '../types/finance';
import { testGeminiApiKey, type HealthStatus } from '../services/api';
import { formatPercent } from '../utils/finance';

interface SettingsViewProps {
  state: AppState;
  macro: MacroIndicators;
  health: HealthStatus;
  quotesMode: 'authenticated' | 'public_fallback' | 'offline';
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onRefreshMacro: () => void;
  onRefreshQuotes: (overrideToken?: string) => void;
  onImportState: (raw: unknown) => { ok: boolean; error?: string };
  onClearPersonalData: () => void;
  onLoadDemoData: () => void;
}

export function SettingsView({
  state,
  macro,
  health,
  quotesMode,
  onUpdateSettings,
  onRefreshMacro,
  onRefreshQuotes,
  onImportState,
  onClearPersonalData,
  onLoadDemoData,
}: SettingsViewProps) {
  // Gemini personal API key (localStorage only — works 100% statically on GitHub Pages)
  const [geminiInput, setGeminiInput] = useState(state.settings.geminiApiKey);
  const [showGemini, setShowGemini] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiNotice, setGeminiNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // brapi.dev token
  const [brapiInput, setBrapiInput] = useState(state.settings.brapiToken);
  const [showBrapi, setShowBrapi] = useState(false);
  const [brapiNotice, setBrapiNotice] = useState<string | null>(null);

  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<'clear' | 'demo' | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setGeminiInput(state.settings.geminiApiKey);
    setBrapiInput(state.settings.brapiToken);
  }, [state.settings.geminiApiKey, state.settings.brapiToken]);

  const handleSaveGemini = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = geminiInput.trim();
    onUpdateSettings({ geminiApiKey: cleaned });
    setGeminiNotice({
      type: 'success',
      text: cleaned
        ? 'Chave GEMINI_API_KEY salva apenas no navegador. O Copiloto Kairo usará esta chave como prioridade.'
        : 'Chave pessoal removida do navegador.',
    });
  };

  const handleTestGemini = async () => {
    const cleaned = geminiInput.trim();
    if (!cleaned) {
      setGeminiNotice({
        type: 'error',
        text: 'Cole sua GEMINI_API_KEY antes de testar a conexão.',
      });
      return;
    }
    setTestingGemini(true);
    setGeminiNotice(null);
    const result = await testGeminiApiKey(cleaned);
    setTestingGemini(false);
    if (result.ok) {
      onUpdateSettings({ geminiApiKey: cleaned });
    }
    setGeminiNotice({
      type: result.ok ? 'success' : 'error',
      text: result.message,
    });
  };

  const handleSaveBrapi = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = brapiInput.trim();
    onUpdateSettings({ brapiToken: cleaned });
    onRefreshQuotes(cleaned);
    setBrapiNotice(
      cleaned
        ? 'Token brapi.dev salvo localmente e cotações atualizadas.'
        : 'Token removido. Usando tickers públicos da brapi.dev.'
    );
    setTimeout(() => setBrapiNotice(null), 4000);
  };

  const handleExportJson = () => {
    const filename = `kairo-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMessage({
      type: 'success',
      text: `Backup exportado com sucesso (${filename}).`,
    });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? ''));
        const res = onImportState(parsed);
        if (res.ok) {
          setBackupMessage({
            type: 'success',
            text: 'Backup importado e restaurado com sucesso.',
          });
        } else {
          setBackupMessage({
            type: 'error',
            text: res.error ?? 'Formato de arquivo inválido.',
          });
        }
      } catch {
        setBackupMessage({
          type: 'error',
          text: 'Não foi possível ler o arquivo JSON selecionado.',
        });
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const hasSavedGeminiKey = state.settings.geminiApiKey.trim().length > 0;

  return (
    <div className="max-w-4xl space-y-6">
      {/* Integrations Section */}
      <section className="rounded-xl bg-[#111114] border border-[#232329] p-6 space-y-7">
        <div className="pb-4 border-b border-[#232329]">
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Integrações de mercado e IA
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Conexões reais com Gemini API (Copiloto Kairo), Bolsa B3 (brapi.dev)
            e Banco Central
          </p>
        </div>

        {/* 1. Gemini Personal API Key (GitHub Pages Static Ready) */}
        <form onSubmit={handleSaveGemini} className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <label
                htmlFor="gemini-key-input"
                className="text-sm font-medium text-zinc-100"
              >
                Chave pessoal da Gemini API (Copiloto Kairo)
              </label>
              <p className="mt-0.5 text-xs text-zinc-400">
                Permite usar o Copiloto Kairo 100% online no GitHub Pages sem
                precisar de servidor. A chave fica salva somente no{' '}
                <code className="font-mono text-zinc-300">localStorage</code> do
                seu navegador e tem prioridade sobre variáveis de servidor.
              </p>
            </div>
            <span
              className={`text-xs font-mono whitespace-nowrap ${
                hasSavedGeminiKey
                  ? 'text-emerald-400'
                  : health.geminiConfigured
                    ? 'text-zinc-300'
                    : 'text-amber-400'
              }`}
            >
              {hasSavedGeminiKey
                ? 'Chave pessoal ativa'
                : health.geminiConfigured
                  ? 'Fallback de servidor ativo'
                  : 'Não configurada'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <input
                id="gemini-key-input"
                type={showGemini ? 'text' : 'password'}
                value={geminiInput}
                onChange={(e) => setGeminiInput(e.target.value)}
                placeholder="Cole aqui sua GEMINI_API_KEY (AIza...)"
                autoComplete="off"
                className="w-full rounded-lg bg-[#09090B] border border-[#2C2C35] pl-3.5 pr-10 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowGemini((v) => !v)}
                aria-label={
                  showGemini
                    ? 'Ocultar chave GEMINI_API_KEY'
                    : 'Mostrar chave GEMINI_API_KEY'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              >
                {showGemini ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleTestGemini()}
              disabled={testingGemini}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#32323B] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-[#191920] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {testingGemini ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-violet-400" />
              )}
              <span>{testingGemini ? 'Testando...' : 'Testar conexão'}</span>
            </button>

            <button
              type="submit"
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
            >
              Salvar chave
            </button>
          </div>

          {geminiNotice && (
            <p
              role="status"
              className={`flex items-start gap-1.5 text-xs ${
                geminiNotice.type === 'success'
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {geminiNotice.type === 'success' ? (
                <Check className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              )}
              <span>{geminiNotice.text}</span>
            </p>
          )}

          <div className="rounded-lg bg-[#0B0B0E] border border-[#232329] p-4 text-xs text-zinc-400 space-y-1.5">
            <div className="font-medium text-zinc-200">
              Privacidade e como gerar sua chave gratuita:
            </div>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Acesse Google AI Studio (aistudio.google.com/apikey) e crie uma
                chave gratuita.
              </li>
              <li>
                Cole a chave acima e clique em <strong>Testar conexão</strong>.
              </li>
              <li>
                Por segurança, utilize sua chave pessoal apenas em dispositivos
                particulares — nunca envie chaves para repositórios públicos.
              </li>
            </ol>
          </div>
        </form>

        {/* 2. brapi.dev token */}
        <form
          onSubmit={handleSaveBrapi}
          className="space-y-4 pt-6 border-t border-[#232329]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <label
                htmlFor="brapi-token-input"
                className="text-sm font-medium text-zinc-100"
              >
                Token gratuito da brapi.dev (Cotações B3)
              </label>
              <p className="mt-0.5 text-xs text-zinc-400">
                Sem token, o Kairo busca automaticamente os 4 tickers públicos
                (PETR4, VALE3, ITUB4, MGLU3). Com seu token gratuito, qualquer
                ação, FII ou ETF da sua watchlist atualiza ao vivo.
              </p>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {quotesMode === 'authenticated'
                ? 'Modo autenticado'
                : quotesMode === 'public_fallback'
                  ? 'Modo público ativo'
                  : 'Offline'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <input
                id="brapi-token-input"
                type={showBrapi ? 'text' : 'password'}
                value={brapiInput}
                onChange={(e) => setBrapiInput(e.target.value)}
                placeholder="Cole aqui seu token gratuito da brapi.dev"
                autoComplete="off"
                className="w-full rounded-lg bg-[#09090B] border border-[#2C2C35] pl-3.5 pr-10 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowBrapi((v) => !v)}
                aria-label={
                  showBrapi
                    ? 'Ocultar token brapi.dev'
                    : 'Mostrar token brapi.dev'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
              >
                {showBrapi ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-violet-600 px-4 py-2 text-xs font-medium text-white hover:bg-violet-500 transition-colors whitespace-nowrap shrink-0"
            >
              Salvar e atualizar B3
            </button>
          </div>

          {brapiNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              <span>{brapiNotice}</span>
            </p>
          )}

          <div className="rounded-lg bg-[#0B0B0E] border border-[#232329] p-4 text-xs text-zinc-400 space-y-1.5">
            <div className="font-medium text-zinc-200">
              Como obter seu token gratuito da brapi.dev em 1 minuto:
            </div>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Acesse brapi.dev e crie uma conta gratuita no plano Free.
              </li>
              <li>
                Abra o painel Dashboard da brapi.dev e copie seu Token de API.
              </li>
              <li>
                Cole o token no campo acima e clique em Salvar e atualizar B3.
              </li>
            </ol>
          </div>
        </form>

        {/* 3. Banco Central public API row */}
        <div className="pt-5 border-t border-[#232329] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-zinc-100">
              Banco Central do Brasil (Selic, CDI e IPCA)
            </div>
            <div className="mt-0.5 text-xs text-zinc-400 tabular-nums">
              API pública sem chave · Selic {formatPercent(macro.selicMeta)} ·
              CDI {formatPercent(macro.cdiAnnual)} · Ref. {macro.referenceDate}
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshMacro}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#32323B] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#191920] transition-colors whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sincronizar BCB</span>
          </button>
        </div>
      </section>

      {/* Local Backup & Portability */}
      <section className="rounded-xl bg-[#111114] border border-[#232329] p-6 space-y-5">
        <div className="pb-4 border-b border-[#232329]">
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Persistência local e backup completo
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Todos os seus lançamentos, ativos, teses, metas, watchlist e
            progresso na Academia Kairo ficam salvos localmente no navegador.
            Exporte um arquivo .json sempre que quiser fazer backup ou migrar de
            dispositivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1A1A22] border border-[#32323B] px-4 py-2 text-xs font-medium text-zinc-100 hover:bg-[#22222C] transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-violet-400" />
            <span>Exportar backup (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileImport}
            className="hidden"
            aria-label="Selecionar arquivo de backup JSON"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-[#32323B] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-[#191920] transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Importar backup (.json)</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[#232329] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-zinc-200">
                Ambiente de uso real ou demonstração
              </div>
              <p className="mt-0.5 text-xs text-zinc-400">
                &ldquo;Começar do zero&rdquo; limpa contas, lançamentos, metas,
                ativos e histórico do Copiloto, preservando suas chaves de API,
                watchlist e progresso na Academia.
              </p>
            </div>
          </div>

          {confirmAction === null ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmAction('clear')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Começar do zero (limpar exemplos)</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmAction('demo')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#32323B] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-[#191920] hover:text-zinc-100 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Carregar dados de exemplo</span>
              </button>
            </div>
          ) : confirmAction === 'clear' ? (
            <div className="flex flex-wrap items-center gap-2.5 rounded-lg bg-[#0B0B0E] border border-rose-500/35 px-3.5 py-2.5">
              <span className="text-xs text-rose-300">
                Zerar contas, lançamentos, metas, ativos e chat? (Chaves,
                watchlist e Academia serão mantidos.)
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onClearPersonalData();
                    setConfirmAction(null);
                    setBackupMessage({
                      type: 'success',
                      text: 'Dados zerados com sucesso. Suas chaves de API, watchlist e progresso na Academia foram preservados.',
                    });
                  }}
                  className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500 whitespace-nowrap"
                >
                  Sim, começar do zero
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="rounded-md px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5 rounded-lg bg-[#0B0B0E] border border-[#32323B] px-3.5 py-2.5">
              <span className="text-xs text-zinc-300">
                Carregar lançamentos, metas e carteira fictícios para teste?
                (Suas chaves de API serão mantidas.)
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    onLoadDemoData();
                    setConfirmAction(null);
                    setBackupMessage({
                      type: 'success',
                      text: 'Dados de exemplo carregados. Quando quiser usar seus dados reais, clique em "Começar do zero (limpar exemplos)".',
                    });
                  }}
                  className="rounded-md bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500 whitespace-nowrap"
                >
                  Sim, carregar exemplos
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAction(null)}
                  className="rounded-md px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>

        {backupMessage && (
          <p
            role="status"
            className={`text-xs ${
              backupMessage.type === 'success'
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            {backupMessage.text}
          </p>
        )}
      </section>
    </div>
  );
}
