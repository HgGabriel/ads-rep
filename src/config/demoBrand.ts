/**
 * demoBrand — identidade genérica da DEMONSTRAÇÃO.
 *
 * Este projeto é uma versão pública, estática e descaracterizada de um sistema
 * de gestão de orçamentos. NÃO representa nenhuma empresa real: todos os textos,
 * dados e contatos abaixo são fictícios e existem apenas para ilustrar a UI.
 *
 * Ponto único de marca — consumido pelo PDF, pela tela de Login, pelo cabeçalho
 * da Sidebar e pelo título da página. Para rebrandar a demo, edite só este
 * arquivo.
 */
export const demoBrand = {
  /** Nome curto exibido na UI (sidebar, título da aba). */
  appName: "Orçamentos — Demo",
  /** Razão social fictícia usada no cabeçalho do PDF. */
  companyName: "Empresa Demonstração Ltda",
  /** Subtítulo/tagline da tela de login. */
  tagline: "Sistema de demonstração — dados fictícios, sem back-end.",
  /** Linha de endereço fictícia (cabeçalho do PDF). */
  address: "Endereço de exemplo, 100 — São Paulo/SP — CEP 00000-000",
  /** Telefone fictício. */
  phone: "(11) 90000-0000",
  /** E-mail fictício (domínio .local nunca resolve — não é endereço real). */
  email: "contato@demo.local",
  /** Assinante fictício no rodapé do PDF. */
  signer: "Equipe Comercial (Demo)",
  /** Aviso curto reutilizável nos pontos de "apenas demonstração". */
  demoNotice: "Ambiente de demonstração — os dados são fictícios e ficam apenas no seu navegador (localStorage).",
} as const;
