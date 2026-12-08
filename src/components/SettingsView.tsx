import { useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type {
  AppState,
  MacroIndicators,
  UserSettings,
} from '../types/finance';
import type { HealthStatus } from '../services/api';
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
  onResetDemoData: () => void;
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
  onResetDemoData,
}: SettingsViewProps) {
  const [brapiInput, setBrapiInput] = useState(state.settings.brapiToken);
  const [showBrapi, setShowBrapi] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveBrapi = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = brapiInput.trim();
    onUpdateSettings({ brapiToken: cleaned });
    onRefreshQuotes(cleaned);
    setSavedNotice(
      cleaned
        ? 'Token brapi.dev salvo localmente e cotações atualizadas.'
        : 'Token removido. Usando tickers públicos da brapi.dev.'
    );
    setTimeout(() => setSavedNotice(null), 4000);
  };

  const handleExportJson = () => {
    const filename = `apice-backup-${new Date().toISOString().slice(0, 10)}.json`;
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

  return (
    <div className="max-w-4xl space-y-6">
      {/* Integrations Section */}
      <section className="rounded-xl bg-[#111114] border border-[#232329] p-6 space-y-6">
        <div className="pb-4 border-b border-[#232329]">
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Integrações de mercado e IA
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Conexões reais com Banco Central, Bolsa B3 (brapi.dev) e Copiloto IA
          </p>
        </div>

        {/* brapi.dev token */}
        <form onSubmit={handleSaveBrapi} className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <label
                htmlFor="brapi-token-input"
                className="text-sm font-medium text-zinc-100"
              >
                Token gratuito da brapi.dev (Cotações B3)
              </label>
              <p className="mt-0.5 text-xs text-zinc-400">
                Sem token, o portal busca automaticamente os 4 tickers públicos
                (PETR4, VALE3, ITUB4, MGLU3). Com seu token gratuito, qualquer
                ação, FII ou ETF da B3 é atualizado ao vivo.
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
                  showBrapi ? 'Ocultar token brapi.dev' : 'Mostrar token brapi.dev'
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

          {savedNotice && (
            <p className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              <span>{savedNotice}</span>
            </p>
          )}

          <div className="rounded-lg bg-[#0B0B0E] border border-[#232329] p-4 text-xs text-zinc-400 space-y-1.5">
            <div className="font-medium text-zinc-200">
              Como obter seu token gratuito da brapi.dev em 1 minuto:
            </div>
            <ol className="list-decimal list-inside space-y-1">
              <li>Acesse brapi.dev e crie uma conta gratuita no plano Free.</li>
              <li>Abra o painel Dashboard da brapi.dev e copie seu Token de API.</li>
              <li>Cole o token no campo acima e clique em Salvar e atualizar B3.</li>
            </ol>
          </div>
        </form>

        {/* BCB & Gemini server-managed rows */}
        <div className="divide-y divide-[#232329] pt-2 border-t border-[#232329]">
          <div className="py-4 flex flex-wrap items-center justify-between gap-4">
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

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-zinc-100">
                Copiloto IA (Gemini API)
              </div>
              <div className="mt-0.5 text-xs text-zinc-400">
                {health.staticHost
                  ? 'Rodando em hospedagem estática (GitHub Pages). BCB e B3 operam direto no navegador; para ativar o Copiloto IA, hospede o server.ts e configure VITE_API_BASE_URL.'
                  : 'Conectado via servidor seguro do portal. A chave GEMINI_API_KEY é gerenciada automaticamente no painel Settings > Secrets do AI Studio.'}
              </div>
            </div>
            <span
              className={`font-mono text-xs ${
                health.geminiConfigured
                  ? 'text-emerald-400'
                  : health.staticHost
                    ? 'text-zinc-400'
                    : 'text-amber-400'
              }`}
            >
              {health.geminiConfigured
                ? 'Servidor pronto'
                : health.staticHost
                  ? 'Modo estático'
                  : 'Aguardando Secrets'}
            </span>
          </div>
        </div>
      </section>

      {/* Local Backup & Portability */}
      <section className="rounded-xl bg-[#111114] border border-[#232329] p-6 space-y-5">
        <div className="pb-4 border-b border-[#232329]">
          <h2 className="text-base font-semibold text-[#F4F4F5]">
            Persistência local e backup completo
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Todos os seus lançamentos, ativos, teses, metas e progresso da
            academia ficam salvos localmente no navegador. Exporte um arquivo
            .json sempre que quiser fazer backup ou migrar de dispositivo.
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

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-400 hover:text-rose-400 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Restaurar dados iniciais</span>
            </button>
          ) : (
            <div className="ml-auto flex items-center gap-2">
              <span className="text-xs text-rose-300">Confirmar reset?</span>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                  setBackupMessage({
                    type: 'success',
                    text: 'Dados iniciais restaurados.',
                  });
                }}
                className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
              >
                Sim, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-md px-2.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
              >
                Cancelar
              </button>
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
