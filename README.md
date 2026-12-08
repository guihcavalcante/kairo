# Ápice — Portal Financeiro Pessoal & Academia de Investimentos

Portal financeiro em dark mode com gestão de fluxo de caixa, metas de economia, carteira com cotações reais da B3 (`brapi.dev`), indicadores oficiais do Banco Central (Selic, CDI e IPCA), simulador de juros compostos e independência financeira, academia prática e Copiloto IA.

## Publicar no GitHub Pages

O projeto já está configurado com caminhos relativos (`base: './'`), `.nojekyll`, `404.html` para SPA e workflow automático do GitHub Actions (`.github/workflows/deploy.yml`).

1. Envie o código para um repositório no GitHub na branch `main`.
2. No repositório, acesse **Settings > Pages**.
3. Em **Build and deployment > Source**, selecione **GitHub Actions**.
4. A cada push na branch `main` (ou clicando em **Run workflow** na aba **Actions**), o site será compilado e publicado automaticamente.

### Como funcionam as integrações no GitHub Pages

- **Banco Central (Selic, CDI e IPCA):** funciona 100% ao vivo direto do navegador.
- **Cotações B3 (`brapi.dev`):** funciona 100% ao vivo direto do navegador (modo público com `PETR4`, `VALE3`, `ITUB4`, `MGLU3`, ou qualquer ticker da B3 colando seu token gratuito em **Configurações**).
- **Persistência e Backup:** tudo é salvo localmente no `localStorage`, com exportação/importação em `.json`.
- **Copiloto IA (Gemini):** como o GitHub Pages hospeda apenas arquivos estáticos, o Copiloto IA exige o servidor Node (`server.ts`) rodando com `GEMINI_API_KEY`. Para usá-lo junto ao GitHub Pages, hospede o `server.ts` em um serviço Node (como Cloud Run, Render ou Railway) e adicione a URL pública na variável de repositório `VITE_API_BASE_URL` em **Settings > Secrets and variables > Actions > Variables**.

## Rodar localmente (Full-Stack com Copiloto IA)

```bash
npm install
cp .env.example .env
# Preencha GEMINI_API_KEY no .env
npm run dev
```

Acesse `http://localhost:3000`.
