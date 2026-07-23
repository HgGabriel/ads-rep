# Orçamentos — Demo

Demonstração pública e **100% estática** de um sistema de gestão comercial:
**Clientes**, **Representantes**, **Produtos** e **Orçamentos** com geração de PDF.

> ⚠️ **É uma demonstração.** Todos os dados são **fictícios** e não representam
> nenhuma empresa, pessoa ou negócio real. Não há back-end: tudo roda no
> navegador e é persistido no **`localStorage`**. Recursos que dependeriam de um
> servidor (troca de senha, envio de e-mail, etc.) exibem um aviso de
> "apenas demonstração".

## Como acessar

- **Online:** publicado via GitHub Pages (ver *Settings → Pages* do repositório).
- **Login:** a tela inicial tem dois botões — **Entrar como Usuário** e
  **Entrar como Administrador** (este último desbloqueia o painel de
  administração: auditoria e lixeira). Nenhuma senha é necessária.

Para reiniciar os dados da demo, limpe o `localStorage` do site (ou use
*Administração → Sistema → Limpar cache local*).

## Rodando localmente

```bash
npm install
npm run dev        # servidor de desenvolvimento
npm run build      # build de produção (saída em dist/)
npm run preview    # pré-visualiza o build
npm run lint       # ESLint
npm run test:run   # testes (Vitest)
```

## Stack

- **React 18** + **TypeScript** + **Vite**
- **MUI 5** (Material UI) + Emotion, com tema tokenizado (claro/escuro)
- **@mui/x-charts** (dashboard), **@mui/x-data-grid**, **@mui/x-date-pickers**
- **@react-pdf/renderer** (geração do PDF do orçamento)
- **react-router-dom** (HashRouter, compatível com hospedagem estática)
- Camada de dados em **localStorage** (`src/services/localDb.ts`), com dados
  fictícios de seed (`src/services/demoSeed.ts`)

## Deploy

Um workflow do GitHub Actions (`.github/workflows/deploy.yml`) faz o build e
publica no GitHub Pages a cada push na `main`. Como não há back-end nem
segredos, nenhuma configuração adicional é necessária — basta habilitar
*Pages → Source: GitHub Actions* nas configurações do repositório.

## Licença

[MIT](./LICENSE).
