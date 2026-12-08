import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_BRAPI_TICKERS = ['PETR4', 'VALE3', 'ITUB4', 'MGLU3'];
const TICKER_REGEX = /^[A-Z0-9]{4,7}$/;

interface BcbCacheEntry {
  expiresAt: number;
  data: {
    selicMeta: number;
    selicMonthly: number;
    cdiAnnual: number;
    ipcaAnnualEstimate: number;
    referenceDate: string;
    source: 'bcb_live' | 'fallback';
    fetchedAt: string;
  };
}

interface QuoteResult {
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

interface QuoteCacheEntry {
  expiresAt: number;
  quote: QuoteResult;
}

let bcbCache: BcbCacheEntry | null = null;
const quoteCache = new Map<string, QuoteCacheEntry>();

async function fetchBcbSeriesLastValue(
  seriesCode: number
): Promise<{ valor: number; data: string } | null> {
  const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesCode}/dados/ultimos/1?formato=json`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'ApiceFinancePortal/1.0',
    },
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as Array<{ data?: string; valor?: string }>;
  if (!Array.isArray(json) || json.length === 0) return null;
  const rawVal = Number(String(json[0].valor ?? '').replace(',', '.'));
  if (!Number.isFinite(rawVal)) return null;
  return {
    valor: rawVal,
    data: String(json[0].data ?? ''),
  };
}

async function fetchSingleBrapiQuote(
  ticker: string,
  token?: string
): Promise<{ quote?: QuoteResult; status?: number; error?: string }> {
  const cacheKey = `${ticker}:${token ? 'auth' : 'pub'}`;
  const cached = quoteCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { quote: cached.quote };
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'ApiceFinancePortal/1.0',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = `https://brapi.dev/api/quote/${encodeURIComponent(ticker)}`;
  const res = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) {
    return { status: res.status, error: `HTTP ${res.status}` };
  }

  const payload = (await res.json()) as {
    results?: Array<{
      symbol?: string;
      shortName?: string;
      longName?: string;
      regularMarketPrice?: number;
      regularMarketChange?: number;
      regularMarketChangePercent?: number;
      regularMarketDayHigh?: number;
      regularMarketDayLow?: number;
      regularMarketVolume?: number;
      currency?: string;
      regularMarketTime?: string;
    }>;
  };

  const item = payload?.results?.[0];
  if (!item || typeof item.regularMarketPrice !== 'number') {
    return { status: 404, error: 'Ticker sem dados de mercado' };
  }

  const KNOWN_B3_NAMES: Record<string, string> = {
    PETR4: 'Petrobras PN',
    VALE3: 'Vale ON',
    ITUB4: 'Itaú Unibanco PN',
    MGLU3: 'Magazine Luiza ON',
    BBAS3: 'Banco do Brasil ON',
    WEGE3: 'WEG ON',
    BOVA11: 'iShares Ibovespa ETF',
    IVVB11: 'iShares S&P 500 ETF',
    MXRF11: 'Maxi Renda FII',
  };

  const symbolUpper = String(item.symbol ?? ticker).toUpperCase();
  const rawShortName = String(item.shortName ?? item.longName ?? '').trim();
  const resolvedName =
    rawShortName && rawShortName.toUpperCase() !== symbolUpper
      ? rawShortName
      : (KNOWN_B3_NAMES[symbolUpper] ?? symbolUpper);

  const quote: QuoteResult = {
    symbol: symbolUpper,
    shortName: resolvedName,
    longName: item.longName ? String(item.longName) : undefined,
    regularMarketPrice: item.regularMarketPrice,
    regularMarketChange: Number(item.regularMarketChange ?? 0),
    regularMarketChangePercent: Number(item.regularMarketChangePercent ?? 0),
    regularMarketDayHigh:
      typeof item.regularMarketDayHigh === 'number'
        ? item.regularMarketDayHigh
        : undefined,
    regularMarketDayLow:
      typeof item.regularMarketDayLow === 'number'
        ? item.regularMarketDayLow
        : undefined,
    regularMarketVolume:
      typeof item.regularMarketVolume === 'number'
        ? item.regularMarketVolume
        : undefined,
    currency: String(item.currency ?? 'BRL'),
    updatedAt: String(item.regularMarketTime ?? new Date().toISOString()),
    isPublicFallback: !token,
  };

  quoteCache.set(cacheKey, {
    expiresAt: Date.now() + 3 * 60 * 1000,
    quote,
  });

  return { quote };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Allow GitHub Pages or custom static frontend origins when VITE_API_BASE_URL is used
  app.use('/api', (req, res, next) => {
    const allowedOrigin = process.env.ALLOWED_ORIGIN?.trim() || '*';
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,x-brapi-token');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // 1. Banco Central do Brasil (Selic Meta, Selic Mensal, CDI, IPCA 12m)
  app.get('/api/macro/bcb', async (req, res) => {
    const forceRefresh = req.query.refresh === '1';
    if (!forceRefresh && bcbCache && bcbCache.expiresAt > Date.now()) {
      res.json(bcbCache.data);
      return;
    }

    try {
      const [selicMetaRes, selicMonthlyRes, cdiRes, ipca12mRes] =
        await Promise.allSettled([
          fetchBcbSeriesLastValue(432), // Meta Selic % a.a.
          fetchBcbSeriesLastValue(4390), // Selic acumulada no mês %
          fetchBcbSeriesLastValue(4389), // CDI anualizado % a.a.
          fetchBcbSeriesLastValue(13522), // IPCA acumulado 12m %
        ]);

      const selicMeta =
        selicMetaRes.status === 'fulfilled' && selicMetaRes.value
          ? selicMetaRes.value.valor
          : null;
      const selicMonthly =
        selicMonthlyRes.status === 'fulfilled' && selicMonthlyRes.value
          ? selicMonthlyRes.value.valor
          : null;
      const cdiAnnual =
        cdiRes.status === 'fulfilled' && cdiRes.value
          ? cdiRes.value.valor
          : null;
      const ipca12m =
        ipca12mRes.status === 'fulfilled' && ipca12mRes.value
          ? ipca12mRes.value.valor
          : null;

      const isLive = selicMeta !== null || selicMonthly !== null;
      const resolvedSelic = selicMeta ?? 14.25;
      const resolvedCdi =
        cdiAnnual ?? Number(Math.max(0, resolvedSelic - 0.1).toFixed(2));
      const resolvedMonthly =
        selicMonthly ??
        Number(
          ((Math.pow(1 + resolvedSelic / 100, 1 / 12) - 1) * 100).toFixed(2)
        );
      const resolvedIpca = ipca12m ?? 4.85;

      const referenceDate =
        (selicMetaRes.status === 'fulfilled' && selicMetaRes.value?.data) ||
        (selicMonthlyRes.status === 'fulfilled' &&
          selicMonthlyRes.value?.data) ||
        'Referência BCB';

      const data = {
        selicMeta: resolvedSelic,
        selicMonthly: resolvedMonthly,
        cdiAnnual: resolvedCdi,
        ipcaAnnualEstimate: resolvedIpca,
        referenceDate,
        source: isLive ? ('bcb_live' as const) : ('fallback' as const),
        fetchedAt: new Date().toISOString(),
      };

      bcbCache = {
        expiresAt: Date.now() + 15 * 60 * 1000,
        data,
      };

      res.json(data);
    } catch {
      res.json({
        selicMeta: 14.25,
        selicMonthly: 1.12,
        cdiAnnual: 14.15,
        ipcaAnnualEstimate: 4.85,
        referenceDate: 'Estimativa offline',
        source: 'fallback',
        fetchedAt: new Date().toISOString(),
      });
    }
  });

  // 2. B3 Live Quotes via brapi.dev (with automatic public ticker fallback)
  app.get('/api/market/quotes', async (req, res) => {
    const rawTickers = String(req.query.tickers ?? '');
    const userToken = String(req.header('x-brapi-token') ?? '').trim();
    const serverToken = String(process.env.BRAPI_TOKEN ?? '').trim();
    const effectiveToken = userToken || serverToken;

    const requestedTickers = rawTickers
      .split(',')
      .map((t) => t.trim().toUpperCase())
      .filter((t) => TICKER_REGEX.test(t))
      .slice(0, 16);

    const hasToken = effectiveToken.length > 0;
    const tickersToFetch = hasToken
      ? requestedTickers.length > 0
        ? requestedTickers
        : PUBLIC_BRAPI_TICKERS
      : PUBLIC_BRAPI_TICKERS;

    try {
      const settled = await Promise.all(
        tickersToFetch.map((ticker) =>
          fetchSingleBrapiQuote(ticker, hasToken ? effectiveToken : undefined)
            .then((r) => ({ ticker, ...r }))
            .catch(() => ({
              ticker,
              status: 503,
              error: 'Falha de conexão',
            }))
        )
      );

      const quotes: Record<string, QuoteResult> = {};
      const failedTickers: string[] = [];
      let authRejected = false;
      let rateLimited = false;

      for (const item of settled) {
        if ('quote' in item && item.quote) {
          quotes[item.quote.symbol] = item.quote;
        } else {
          failedTickers.push(item.ticker);
          if (item.status === 401 || item.status === 403) authRejected = true;
          if (item.status === 429) rateLimited = true;
        }
      }

      // If user's token was rejected, gracefully fallback to public tickers
      if (hasToken && authRejected && Object.keys(quotes).length === 0) {
        const publicFallback = await Promise.all(
          PUBLIC_BRAPI_TICKERS.map((ticker) =>
            fetchSingleBrapiQuote(ticker, undefined)
              .then((r) => r.quote)
              .catch(() => undefined)
          )
        );
        for (const q of publicFallback) {
          if (q) quotes[q.symbol] = q;
        }
        res.json({
          quotes,
          mode: 'public_fallback',
          warning:
            'Token brapi.dev recusado ou expirado. Exibindo cotações públicas (PETR4, VALE3, ITUB4, MGLU3).',
          fetchedAt: new Date().toISOString(),
        });
        return;
      }

      let warning: string | null = null;
      if (Object.keys(quotes).length === 0) {
        warning = rateLimited
          ? 'Limite de requisições da brapi.dev atingido temporariamente. Tente novamente em instantes.'
          : 'API da brapi.dev indisponível no momento. Exibindo valores de referência cadastrados.';
      } else if (!hasToken) {
        warning =
          'Modo público brapi.dev ativo (PETR4, VALE3, ITUB4, MGLU3). Adicione seu token gratuito em Configurações para buscar qualquer ativo da B3.';
      } else if (failedTickers.length > 0) {
        warning = `Alguns ativos não retornaram cotação ao vivo: ${failedTickers.join(', ')}.`;
      }

      res.json({
        quotes,
        mode:
          Object.keys(quotes).length === 0
            ? 'offline'
            : hasToken
              ? 'authenticated'
              : 'public_fallback',
        warning,
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.json({
        quotes: {},
        mode: 'offline',
        warning:
          'Não foi possível conectar à brapi.dev agora. Usando preços cadastrados na carteira.',
        fetchedAt: new Date().toISOString(),
      });
    }
  });

  // 3. Gemini AI Financial Copilot (Server-Side SDK)
  app.post('/api/copilot/chat', async (req, res) => {
    const body = req.body as {
      message?: unknown;
      history?: Array<{ role?: string; content?: string }>;
      context?: Record<string, unknown>;
    };

    const message =
      typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Envie uma pergunta válida.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Copiloto IA aguardando chave GEMINI_API_KEY no servidor. Verifique Settings > Secrets no AI Studio.',
      });
      return;
    }

    const contextSummary = JSON.stringify(body.context ?? {}, null, 2).slice(
      0,
      10000
    );

    const systemInstruction = [
      'Você é o Copiloto Financeiro do Ápice, um educador financeiro e analista CFP-nível brasileiro.',
      'Responda sempre em Português do Brasil com clareza, objetividade, rigor matemático e tom calmo e direto.',
      'Você tem acesso ao retrato financeiro real do usuário abaixo (fluxo de caixa, despesas por categoria, saldo disponível, metas de economia, carteira com cotações e teses de investimento, e taxa Selic/CDI real do Banco Central).',
      'Regras importantes:',
      '- Sempre referencie os números reais, ativos e teses do usuário quando fizer sentido.',
      '- Estruture respostas curtas e escaneáveis (use subtítulos curtos, listas e valores em R$ / %).',
      '- Seja estritamente educacional: apresente prós, contras, riscos e trade-offs sem fazer promessa de rentabilidade garantida.',
      '- Se o usuário pedir revisão de carteira ou teses, critique de forma construtiva apontando concentração, liquidez, risco macro e coerência com o prazo das metas.',
      '',
      'CONTEXTO FINANCEIRO ATUAL DO USUÁRIO:',
      contextSummary,
    ].join('\n');

    const safeHistory = Array.isArray(body.history)
      ? body.history
          .slice(-10)
          .filter(
            (m) =>
              m &&
              (m.role === 'user' || m.role === 'assistant') &&
              typeof m.content === 'string' &&
              m.content.trim().length > 0
          )
      : [];

    const contents = [
      ...safeHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content).slice(0, 3000) }],
      })),
      {
        role: 'user',
        parts: [{ text: message.slice(0, 3000) }],
      },
    ];

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'O modelo retornou uma resposta vazia. Tente reformular.',
        });
        return;
      }

      res.json({ reply });
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.includes('API_KEY_INVALID') ||
        errMsg.includes('PERMISSION_DENIED') ||
        errMsg.includes('403')
      ) {
        res.status(403).json({
          error:
            'Chave Gemini sem permissão ou inválida. Verifique a chave em Settings > Secrets no AI Studio.',
        });
        return;
      }
      if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
        res.status(429).json({
          error:
            'Limite temporário da API Gemini atingido. Aguarde alguns segundos e tente novamente.',
        });
        return;
      }
      res.status(500).json({
        error: `Não foi possível obter resposta do Copiloto IA: ${errMsg.slice(0, 180)}`,
      });
    }
  });

  // Health check for server status
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(getGeminiClient()),
      serverBrapiConfigured: Boolean(process.env.BRAPI_TOKEN?.trim()),
    });
  });

  // Vite middleware (dev) or static dist (prod)
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Apice server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Apice server:', err);
  process.exit(1);
});
