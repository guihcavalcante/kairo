# Kairo — Portal Financeiro Pessoal & Academia de Investimentos

Portal financeiro em dark mode com gestão de fluxo de caixa e Poder de Aporte, metas de economia, carteira com alocação alvo e radar B3 ao vivo (`brapi.dev`), indicadores oficiais do Banco Central (Selic, CDI e IPCA), simulador de juros compostos e independência financeira, academia interativa com quizzes e Copiloto IA contextual.

## Publicar no GitHub Pages

O projeto já está configurado com caminhos relativos (`base: './'`), `.nojekyll`, `404.html` para SPA e workflow automático do GitHub Actions (`.github/workflows/deploy.yml`).

1. Envie o código para um repositório no GitHub na branch `main`.
2. No repositório, acesse **Settings > Pages**.
3. Em **Build and deployment > Source**, selecione **GitHub Actions**.
4. A cada push na branch `main` (ou clicando em **Run workflow** na aba **Actions**), o site será compilado e publicado automaticamente.

### Como funcionam as integrações no GitHub Pages (100% Estático)

- **Banco Central (Selic, CDI e IPCA):** funciona ao vivo direto do navegador via SGS público do BCB.
- **Cotações B3 (`brapi.dev`):** funciona ao vivo direto do navegador (modo público com `PETR4`, `VALE3`, `ITUB4`, `MGLU3`, ou qualquer ticker da B3 colando seu token gratuito em **Configurações**).
- **Copiloto IA Kairo (Gemini):** funciona 100% online no GitHub Pages! Basta acessar **Configurações > Chave pessoal da Gemini API**, colar sua `GEMINI_API_KEY` gratuita do Google AI Studio e clicar em **Testar conexão**. A chave fica salva apenas no `localStorage` do seu navegador e nunca é gravada no código-fonte.
- **Persistência e Backup:** seus dados ficam salvos localmente no navegador, com exportação e importação em `.json`.

## Rodar localmente (Full-Stack)

```bash
npm install --legacy-peer-deps
cp .env.example .env
# Opcional: preencha GEMINI_API_KEY no .env para usar como fallback de servidor
npm run dev
```

Acesse `http://localhost:3000`.
