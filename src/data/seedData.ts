import type { AppState, ExpenseCategory, MacroIndicators } from '../types/finance';

export const PUBLIC_BRAPI_TICKERS = ['PETR4', 'VALE3', 'ITUB4', 'MGLU3'];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Moradia',
  'Alimentação',
  'Transporte',
  'Saúde',
  'Educação',
  'Lazer',
  'Assinaturas',
  'Investimentos',
  'Outros',
];

export const INCOME_CATEGORIES: ExpenseCategory[] = [
  'Salário',
  'Proventos',
  'Renda Extra',
  'Outros',
];

export const DEFAULT_MACRO_INDICATORS: MacroIndicators = {
  selicMeta: 14.25,
  selicMonthly: 1.12,
  cdiAnnual: 14.15,
  ipcaAnnualEstimate: 4.85,
  referenceDate: 'Referência BCB',
  source: 'fallback',
  fetchedAt: new Date().toISOString(),
};

function currentMonthStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function createInitialAppState(): AppState {
  const ym = currentMonthStr();
  const todayIso = new Date().toISOString().slice(0, 10);

  return {
    version: 1,
    transactions: [
      {
        id: 'tx-1',
        description: 'Salário mensal líquido',
        amount: 9800,
        type: 'income',
        category: 'Salário',
        date: `${ym}-05`,
      },
      {
        id: 'tx-2',
        description: 'Dividendos & JCP B3',
        amount: 420.5,
        type: 'income',
        category: 'Proventos',
        date: `${ym}-12`,
      },
      {
        id: 'tx-3',
        description: 'Aluguel e condomínio',
        amount: 2650,
        type: 'expense',
        category: 'Moradia',
        date: `${ym}-06`,
      },
      {
        id: 'tx-4',
        description: 'Supermercado e feira semanal',
        amount: 1240.8,
        type: 'expense',
        category: 'Alimentação',
        date: `${ym}-09`,
      },
      {
        id: 'tx-5',
        description: 'Plano de saúde e academia',
        amount: 615,
        type: 'expense',
        category: 'Saúde',
        date: `${ym}-10`,
      },
      {
        id: 'tx-6',
        description: 'Mobilidade urbana e combustível',
        amount: 480,
        type: 'expense',
        category: 'Transporte',
        date: `${ym}-11`,
      },
      {
        id: 'tx-7',
        description: 'Livros técnicos e cursos',
        amount: 290,
        type: 'expense',
        category: 'Educação',
        date: `${ym}-14`,
      },
      {
        id: 'tx-8',
        description: 'Restaurantes e cultura',
        amount: 540,
        type: 'expense',
        category: 'Lazer',
        date: `${ym}-15`,
      },
      {
        id: 'tx-9',
        description: 'Internet, nuvem e streaming',
        amount: 219.9,
        type: 'expense',
        category: 'Assinaturas',
        date: `${ym}-07`,
      },
    ],
    goals: [
      {
        id: 'goal-1',
        name: 'Reserva de Emergência (6 meses)',
        targetAmount: 36000,
        currentAmount: 28500,
        deadline: '2027-06',
        monthlyTarget: 1500,
      },
      {
        id: 'goal-2',
        name: 'Aporte Independência Financeira',
        targetAmount: 100000,
        currentAmount: 54200,
        deadline: '2029-12',
        monthlyTarget: 2200,
      },
      {
        id: 'goal-3',
        name: 'Viagem Internacional',
        targetAmount: 18000,
        currentAmount: 7400,
        deadline: '2027-11',
        monthlyTarget: 850,
      },
    ],
    assets: [
      {
        id: 'asset-1',
        ticker: 'TESOURO-SELIC',
        name: 'Tesouro Selic 2029',
        assetClass: 'Tesouro Direto',
        quantity: 1,
        averagePrice: 24000,
        manualPrice: 26450,
        thesis:
          'Núcleo da reserva de liquidez e caixa de oportunidades. Baixíssima volatilidade e remuneração atrelada integralmente à Selic real do Banco Central.',
        targetAllocationPct: 35,
        updatedAt: todayIso,
      },
      {
        id: 'asset-2',
        ticker: 'CDB-110CDI',
        name: 'CDB Liquidez 110% CDI',
        assetClass: 'CDB / Renda Fixa',
        quantity: 1,
        averagePrice: 12000,
        manualPrice: 13180,
        thesis:
          'Complemento de renda fixa pós-fixada com cobertura FGC para objetivos de médio prazo (2 a 3 anos) aproveitando juros reais elevados.',
        targetAllocationPct: 20,
        updatedAt: todayIso,
      },
      {
        id: 'asset-3',
        ticker: 'ITUB4',
        name: 'Itaú Unibanco PN',
        assetClass: 'Ações',
        quantity: 320,
        averagePrice: 31.4,
        manualPrice: 34.5,
        thesis:
          'Banco privado líder em ROE no Brasil, histórico consistente de governança, eficiência digital e distribuição recorrente de proventos.',
        targetAllocationPct: 18,
        updatedAt: todayIso,
      },
      {
        id: 'asset-4',
        ticker: 'VALE3',
        name: 'Vale ON',
        assetClass: 'Ações',
        quantity: 140,
        averagePrice: 61.2,
        manualPrice: 58.9,
        thesis:
          'Exposição dolarizada em minério de ferro de alta qualidade e metais para transição energética, atuando como proteção parcial contra o real.',
        targetAllocationPct: 12,
        updatedAt: todayIso,
      },
      {
        id: 'asset-5',
        ticker: 'PETR4',
        name: 'Petrobras PN',
        assetClass: 'Ações',
        quantity: 190,
        averagePrice: 34.8,
        manualPrice: 37.6,
        thesis:
          'Custo de extração altamente competitivo no pré-sal e forte geração de fluxo de caixa livre com foco em dividendos trimestrais.',
        targetAllocationPct: 10,
        updatedAt: todayIso,
      },
      {
        id: 'asset-6',
        ticker: 'MXRF11',
        name: 'Maxi Renda FII',
        assetClass: 'FIIs',
        quantity: 450,
        averagePrice: 10.15,
        manualPrice: 10.05,
        thesis:
          'Fundo imobiliário de papel híbrido com alta liquidez na B3 para gerar fluxo mensal isento de IR e reinvestimento composto em novas cotas.',
        targetAllocationPct: 5,
        updatedAt: todayIso,
      },
    ],
    completedLessons: ['selic-macro'],
    settings: {
      brapiToken: '',
      watchlistTickers: [...PUBLIC_BRAPI_TICKERS],
      preferredRatePreset: 'cdi_100',
    },
    chatHistory: [],
  };
}

export interface AcademyModule {
  id: string;
  order: string;
  title: string;
  track: 'Fundamentos Macro' | 'Renda Fixa' | 'Renda Variável' | 'Estratégia';
  readTime: string;
  summary: string;
  coreConcept: string;
  practicalRule: string;
  commonPitfall: string;
  simulatorType:
    | 'selic_impact'
    | 'emergency_fund'
    | 'tesouro_compare'
    | 'cdb_vs_lci'
    | 'etf_global'
    | 'fii_income'
    | 'stocks_valuation'
    | 'risk_rebalance';
  copilotPrompt: string;
}

export const ACADEMY_MODULES: AcademyModule[] = [
  {
    id: 'selic-macro',
    order: '01',
    title: 'Taxa Selic & Política Monetária',
    track: 'Fundamentos Macro',
    readTime: '4 min',
    summary:
      'Entenda como a taxa básica definida pelo Copom regula o crédito, a inflação e o preço de praticamente todos os ativos no Brasil.',
    coreConcept:
      'A Selic é o custo do dinheiro na economia. Quando o Banco Central sobe a Selic, a Renda Fixa fica mais atrativa e o crédito encarece, desacelerando o consumo e contendo a inflação. Quando cai, o capital tende a migrar para ativos de risco (Ações e FIIs).',
    practicalRule:
      'Nunca analise a Selic isolada: subtraia a inflação (IPCA) para encontrar o Juro Real. É o juro real que efetivamente multiplica seu poder de compra.',
    commonPitfall:
      'Vender ações na baixa só porque a Selic subiu — justamente quando os preços costumam incorporar mais margem de segurança.',
    simulatorType: 'selic_impact',
    copilotPrompt:
      'Explique como a taxa Selic atual impacta diretamente a minha carteira cadastrada e o que devo observar nos próximos ciclos de juros.',
  },
  {
    id: 'cdi-reserva',
    order: '02',
    title: 'CDI & Reserva de Emergência',
    track: 'Renda Fixa',
    readTime: '5 min',
    summary:
      'Por que o CDI caminha colado à Selic e como estruturar sua reserva de liquidez antes de assumir volatilidade.',
    coreConcept:
      'O CDI (Certificado de Depósito Interbancário) é a taxa média dos empréstimos curtíssimos entre bancos, ficando historicamente cerca de 0,10 p.p. abaixo da Selic Meta. Ele é o benchmark universal da renda fixa privada no Brasil.',
    practicalRule:
      'Sua reserva deve cobrir de 6 a 12 meses do seu custo de vida mensal real, alocada em liquidez diária (Tesouro Selic ou CDB 100% CDI de banco sólido).',
    commonPitfall:
      'Buscar 1% a mais de rentabilidade na reserva abrindo mão de liquidez diária ou assumindo risco de crédito elevado.',
    simulatorType: 'emergency_fund',
    copilotPrompt:
      'Com base nos meus gastos mensais registrados, minha reserva de emergência atual está adequada? Como posso acelerá-la?',
  },
  {
    id: 'tesouro-direto',
    order: '03',
    title: 'Tesouro Direto: Selic, Prefixado e IPCA+',
    track: 'Renda Fixa',
    readTime: '6 min',
    summary:
      'Domine os três indexadores soberanos e entenda a marcação a mercado antes de escolher prazos longos.',
    coreConcept:
      'Títulos públicos têm o menor risco de crédito do país. O Tesouro Selic protege no curto prazo; o Prefixado trava uma taxa nominal; e o Tesouro IPCA+ garante ganho real acima da inflação se levado até o vencimento.',
    practicalRule:
      'Casa o vencimento do título com a data do seu objetivo. Se precisar resgatar Tesouro IPCA+ ou Prefixado antes da hora, você fica exposto à marcação a mercado.',
    commonPitfall:
      'Comprar Tesouro IPCA+ 2045 pensando que é reserva de emergência e se assustar com oscilações negativas temporárias.',
    simulatorType: 'tesouro_compare',
    copilotPrompt:
      'Considerando a Selic atual e minhas metas cadastradas, qual divisão entre Tesouro Selic e Tesouro IPCA+ faz mais sentido estudar?',
  },
  {
    id: 'cdb-lci-ir',
    order: '04',
    title: 'CDB, LCI, LCA & Tabela Regressiva de IR',
    track: 'Renda Fixa',
    readTime: '5 min',
    summary:
      'Compare títulos bancários tributados e isentos de Imposto de Renda usando a matemática líquida real.',
    coreConcept:
      'CDBs sofrem alíquota regressiva de IR sobre o lucro (22,5% até 180 dias, 20% até 360 dias, 17,5% até 720 dias e 15% acima de 720 dias). Já LCIs e LCAs são isentas de IR para pessoa física, permitindo que uma taxa menor do CDI renda mais no líquido.',
    practicalRule:
      'Divida a taxa da LCI/LCA por (1 - alíquota de IR do prazo) para encontrar o CDB equivalente. Acima de 2 anos, uma LCI de 90% CDI equivale a um CDB de ~105,9% CDI.',
    commonPitfall:
      'Olhar apenas o percentual bruto do CDI sem descontar o Imposto de Renda do prazo ou ignorar o limite de R$ 250 mil por CPF/instituição do FGC.',
    simulatorType: 'cdb_vs_lci',
    copilotPrompt:
      'Me ajude a comparar CDB vs LCI/LCA para o meu saldo disponível atual considerando prazos de 1 e 2 anos.',
  },
  {
    id: 'etfs-global',
    order: '05',
    title: 'ETFs & Diversificação Global',
    track: 'Renda Variável',
    readTime: '5 min',
    summary:
      'Como fundos de índice reduzem risco específico e dão acesso simples a centenas de empresas com taxas baixíssimas.',
    coreConcept:
      'ETFs (Exchange Traded Funds) replicam índices como Ibovespa (BOVA11), S&P 500 (IVVB11) ou o mercado global neutro (WRLD11). Em uma única cota você dilui o risco individual de qualquer empresa específica.',
    practicalRule:
      'ETFs globais em dólar (via B3 como IVVB11/WRLD11 ou no exterior) descorrelacionam parte do patrimônio do risco doméstico brasileiro.',
    commonPitfall:
      'Achar que comprar 5 ETFs parecidos do mesmo índice cria diversificação real quando na verdade apenas duplica exposição.',
    simulatorType: 'etf_global',
    copilotPrompt:
      'Analise se minha carteira atual está muito concentrada no Brasil e como um ETF global como IVVB11 ou WRLD11 alteraria meu perfil de risco.',
  },
  {
    id: 'fiis-renda',
    order: '06',
    title: 'FIIs & Renda Passiva Imobiliária',
    track: 'Renda Variável',
    readTime: '6 min',
    summary:
      'Entenda fundos de tijolo, fundos de papel, P/VP, vacância e como construir fluxo mensal isento de IR.',
    coreConcept:
      'Fundos Imobiliários permitem investir em galpões logísticos, shoppings, lajes corporativas (Tijolo) ou recebíveis imobiliários (Papel/CRI). Por lei, distribuem ao menos 95% do resultado semestral, geralmente todo mês.',
    practicalRule:
      'Avalie qualidade dos ativos, diversificação de inquilinos, P/VP (preço sobre valor patrimonial) e consistência dos rendimentos — nunca compre olhando apenas o maior Dividend Yield.',
    commonPitfall:
      'Cair na armadilha do Dividend Yield artificialmente alto causado pela queda acentuada da cota por inadimplência ou vacância.',
    simulatorType: 'fii_income',
    copilotPrompt:
      'Explique como avaliar FIIs de tijolo vs papel no cenário atual de juros e quanto precisaria em FIIs para cobrir minha despesa de moradia.',
  },
  {
    id: 'acoes-teses',
    order: '07',
    title: 'Ações, Valuation & Teses de Longo Prazo',
    track: 'Renda Variável',
    readTime: '7 min',
    summary:
      'Por que escrever a tese antes de comprar protege você do ruído diário da bolsa e melhora sua disciplina.',
    coreConcept:
      'Comprar uma ação é tornar-se sócio de um negócio real. No curto prazo, o preço reflete humor e fluxo; no longo prazo, acompanha o crescimento consistente dos lucros, geração de caixa e retorno sobre capital (ROE/ROIC).',
    practicalRule:
      'Antes de cada compra, registre em 3 linhas: qual vantagem competitiva a empresa possui, o que precisa acontecer para a tese dar certo e o que faria você vender.',
    commonPitfall:
      'Comprar por dica de terceiros sem tese documentada e entrar em pânico na primeira correção de 15% do mercado.',
    simulatorType: 'stocks_valuation',
    copilotPrompt:
      'Revise criticamente as teses de investimento das ações que cadastrei na minha carteira e aponte possíveis riscos ou pontos cegos.',
  },
  {
    id: 'gestao-risco',
    order: '08',
    title: 'Gestão de Risco & Rebalanceamento',
    track: 'Estratégia',
    readTime: '5 min',
    summary:
      'Transforme volatilidade em aliada definindo percentuais-alvo por classe de ativo e rebalanceando com novos aportes.',
    coreConcept:
      'A alocação entre Renda Fixa e Renda Variável explica a maior parte da volatilidade de uma carteira. Definir percentuais-alvo obriga você sistematicamente a aportar no que ficou barato e reduzir o que esticou demais.',
    practicalRule:
      'Prefira rebalancear direcionando os novos aportes mensais para a classe abaixo da meta, evitando girar carteira e pagar impostos desnecessários.',
    commonPitfall:
      'Concentrar mais de 25% do patrimônio em uma única ação individual ou abandonar a estratégia no auge do pessimismo.',
    simulatorType: 'risk_rebalance',
    copilotPrompt:
      'Analise a divisão percentual atual da minha carteira por classe de ativo e sugira como direcionar meu próximo aporte mensal para equilibrar o risco.',
  },
];
