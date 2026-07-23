/**
 * demoSeed — dados FICTÍCIOS para a demonstração.
 *
 * Nada aqui representa empresa, pessoa, produto ou negócio real. Os CNPJs têm
 * dígitos verificadores válidos (para passar na validação ao editar), mas são
 * inventados. Tudo é gravado no `localDb` na primeira execução do app.
 */
import { Timestamp } from "../utils/timestamp";
import { IClient } from "../interfaces/iclient";
import { IProduct } from "../interfaces/iproduct";
import { IRepresentative } from "../interfaces/irepresentative";
import { IBudget, ISelectedProducts } from "../interfaces/ibudget";
import { IAuditLog } from "../interfaces/iaudit";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const ts = (daysAgo: number): Timestamp =>
  Timestamp.fromMillis(Date.now() - daysAgo * DAY_MS);

const brDate = (daysFromNow: number): string =>
  new Date(Date.now() + daysFromNow * DAY_MS).toLocaleDateString("pt-BR");

/** Dígito verificador de CNPJ (algoritmo padrão, igual a `utils/validators`). */
const cnpjCheckDigit = (digits: number[], length: number): number => {
  let weight = length - 7;
  let sum = 0;
  for (let i = 0; i < length; i++) {
    sum += digits[i] * weight;
    weight = weight === 2 ? 9 : weight - 1;
  }
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
};

/** Monta um CNPJ mascarado e VÁLIDO a partir de uma raiz de 8 dígitos. */
const makeCnpj = (root8: string, branch = "0001"): string => {
  const base = (root8 + branch).split("").map(Number);
  const d1 = cnpjCheckDigit(base, 12);
  const d2 = cnpjCheckDigit([...base, d1], 13);
  const full = root8 + branch + String(d1) + String(d2);
  return full.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
};

// ---------------------------------------------------------------------------
// Clientes
// ---------------------------------------------------------------------------

interface ClientSeed {
  name: string;
  root: string;
  city: string;
  state: string;
  uf: string;
  cep: string;
  address: string;
  emailUser: string;
}

const CLIENT_SEEDS: ClientSeed[] = [
  { name: "Comercial Aurora Ltda", root: "11222333", city: "São Paulo", state: "São Paulo", uf: "SP", cep: "01001-000", address: "Av. das Nações, 1200", emailUser: "compras" },
  { name: "Metalúrgica Horizonte S.A.", root: "45998877", city: "Campinas", state: "São Paulo", uf: "SP", cep: "13010-111", address: "Rua Industrial, 45", emailUser: "suprimentos" },
  { name: "Distribuidora Vale Verde", root: "33112255", city: "Belo Horizonte", state: "Minas Gerais", uf: "MG", cep: "30110-013", address: "Av. do Comércio, 890", emailUser: "contato" },
  { name: "Indústria Ferrari Peças", root: "78945612", city: "Joinville", state: "Santa Catarina", uf: "SC", cep: "89201-000", address: "Rua das Fábricas, 300", emailUser: "compras" },
  { name: "AgroTech Insumos Ltda", root: "10203040", city: "Ribeirão Preto", state: "São Paulo", uf: "SP", cep: "14010-000", address: "Rod. Agrícola, km 12", emailUser: "pedidos" },
  { name: "Construtora Pilar Norte", root: "55667788", city: "Fortaleza", state: "Ceará", uf: "CE", cep: "60110-000", address: "Av. Beira Mar, 2200", emailUser: "obras" },
  { name: "TecnoServ Equipamentos", root: "99001122", city: "Curitiba", state: "Paraná", uf: "PR", cep: "80010-000", address: "Rua da Tecnologia, 77", emailUser: "comercial" },
  { name: "Alimentos Bom Sabor Ltda", root: "22446688", city: "Porto Alegre", state: "Rio Grande do Sul", uf: "RS", cep: "90010-000", address: "Av. dos Sabores, 150", emailUser: "compras" },
];

const buildClients = (): IClient[] =>
  CLIENT_SEEDS.map((c, i) => ({
    id: String(i + 1),
    name: c.name,
    cnpj: makeCnpj(c.root),
    email: `${c.emailUser}@${c.name.split(" ")[0].toLowerCase()}.demo`,
    phone: `(${11 + (i % 8)}) 9${1000 + i}-${2000 + i * 3}`,
    cep: c.cep,
    address: c.address,
    city: c.city,
    state: c.state,
    uf: c.uf,
    createdAt: ts(320 - i * 12),
    updatedAt: ts(20 + i),
  }));

// ---------------------------------------------------------------------------
// Representantes (cada um vinculado a um cliente)
// ---------------------------------------------------------------------------

const REP_SEEDS = [
  { name: "Carlos Andrade", role: "Comprador", clientIdx: 0 },
  { name: "Fernanda Lima", role: "Gerente de Suprimentos", clientIdx: 1 },
  { name: "Rafael Souza", role: "Analista de Compras", clientIdx: 2 },
  { name: "Juliana Prado", role: "Coordenadora", clientIdx: 3 },
  { name: "Marcos Vinícius", role: "Comprador", clientIdx: 4 },
  { name: "Patrícia Gomes", role: "Diretora Comercial", clientIdx: 5 },
  { name: "André Ribeiro", role: "Comprador Técnico", clientIdx: 6 },
  { name: "Beatriz Nunes", role: "Analista de Suprimentos", clientIdx: 7 },
  { name: "Gustavo Teixeira", role: "Gerente de Obras", clientIdx: 5 },
  { name: "Larissa Campos", role: "Compradora", clientIdx: 0 },
];

const buildRepresentatives = (clients: IClient[]): IRepresentative[] =>
  REP_SEEDS.map((r, i) => {
    const client = clients[r.clientIdx];
    const first = r.name.split(" ")[0].toLowerCase();
    return {
      id: String(i + 1),
      client,
      name: r.name,
      role: r.role,
      email: `${first}@${client.name.split(" ")[0].toLowerCase()}.demo`,
      phone: client.phone,
      mobilePhone: `(${11 + (i % 8)}) 98${100 + i}-${3000 + i * 2}`,
      cep: client.cep,
      address: client.address,
      city: client.city,
      state: client.state,
      uf: client.uf,
      createdAt: ts(300 - i * 10),
      updatedAt: ts(15 + i),
    };
  });

// ---------------------------------------------------------------------------
// Produtos (valores em centavos)
// ---------------------------------------------------------------------------

const PRODUCT_SEEDS = [
  { name: "Válvula de Esfera 2\"", ncm: "84818039", icms: "18", cents: 24500 },
  { name: "Motor Elétrico Trifásico 5cv", ncm: "85015210", icms: "12", cents: 189000 },
  { name: "Rolamento Rígido de Esferas 6205", ncm: "84821010", icms: "18", cents: 3890 },
  { name: "Chapa de Aço Inox 304 (m²)", ncm: "72193400", icms: "18", cents: 42000 },
  { name: "Bomba Centrífuga 1cv", ncm: "84137090", icms: "12", cents: 98000 },
  { name: "Inversor de Frequência 3cv", ncm: "85044090", icms: "12", cents: 145000 },
  { name: "Cabo Flexível 10mm² (m)", ncm: "85444900", icms: "18", cents: 1290 },
  { name: "Sensor de Proximidade Indutivo", ncm: "85365090", icms: "18", cents: 15900 },
  { name: "Compressor de Ar 10 pés", ncm: "84144010", icms: "12", cents: 320000 },
  { name: "Correia Sincronizadora HTD", ncm: "40103500", icms: "18", cents: 6700 },
  { name: "Filtro de Ar Industrial", ncm: "84213990", icms: "18", cents: 8900 },
  { name: "Redutor de Velocidade 1:20", ncm: "84834010", icms: "12", cents: 210000 },
  { name: "Contator Tripolar 25A", ncm: "85364900", icms: "18", cents: 11200 },
  { name: "Mangueira Hidráulica 1/2\" (m)", ncm: "40091100", icms: "18", cents: 3400 },
  { name: "Kit de Vedação NBR", ncm: "40169300", icms: "18", cents: 5600 },
];

const buildProducts = (): IProduct[] =>
  PRODUCT_SEEDS.map((p, i) => ({
    id: String(i + 1),
    name: p.name,
    description: `${p.name} — item de catálogo (demonstração).`,
    ncm: p.ncm,
    icms: p.icms,
    unitValue: p.cents,
    createdAt: ts(340 - i * 8),
    updatedAt: ts(30 + i),
  }));

// ---------------------------------------------------------------------------
// Orçamentos
// ---------------------------------------------------------------------------

interface BudgetSeed {
  repIdx: number;
  items: Array<{ productIdx: number; quantity: number; customCents?: number }>;
  createdDaysAgo: number;
  paymentTerms: string;
  shippingTerms: string;
}

const BUDGET_SEEDS: BudgetSeed[] = [
  { repIdx: 0, items: [{ productIdx: 0, quantity: 10 }, { productIdx: 2, quantity: 40 }], createdDaysAgo: 350, paymentTerms: "30 dias", shippingTerms: "CIF" },
  { repIdx: 1, items: [{ productIdx: 1, quantity: 2 }, { productIdx: 5, quantity: 1 }], createdDaysAgo: 320, paymentTerms: "30/60 dias", shippingTerms: "FOB" },
  { repIdx: 2, items: [{ productIdx: 6, quantity: 200 }, { productIdx: 12, quantity: 8 }], createdDaysAgo: 280, paymentTerms: "À vista", shippingTerms: "CIF" },
  { repIdx: 3, items: [{ productIdx: 3, quantity: 25 }], createdDaysAgo: 240, paymentTerms: "28 dias", shippingTerms: "FOB" },
  { repIdx: 4, items: [{ productIdx: 4, quantity: 3 }, { productIdx: 10, quantity: 5 }], createdDaysAgo: 200, paymentTerms: "30 dias", shippingTerms: "CIF" },
  { repIdx: 5, items: [{ productIdx: 8, quantity: 1, customCents: 305000 }], createdDaysAgo: 165, paymentTerms: "30/60/90 dias", shippingTerms: "CIF" },
  { repIdx: 6, items: [{ productIdx: 5, quantity: 2 }, { productIdx: 12, quantity: 10 }], createdDaysAgo: 130, paymentTerms: "À vista", shippingTerms: "FOB" },
  { repIdx: 7, items: [{ productIdx: 9, quantity: 30 }, { productIdx: 14, quantity: 15 }], createdDaysAgo: 95, paymentTerms: "30 dias", shippingTerms: "CIF" },
  { repIdx: 8, items: [{ productIdx: 11, quantity: 1 }, { productIdx: 7, quantity: 6 }], createdDaysAgo: 60, paymentTerms: "45 dias", shippingTerms: "FOB" },
  { repIdx: 9, items: [{ productIdx: 0, quantity: 20 }, { productIdx: 13, quantity: 50 }], createdDaysAgo: 35, paymentTerms: "30 dias", shippingTerms: "CIF" },
  { repIdx: 1, items: [{ productIdx: 1, quantity: 4 }], createdDaysAgo: 14, paymentTerms: "30/60 dias", shippingTerms: "CIF" },
  { repIdx: 4, items: [{ productIdx: 4, quantity: 2 }, { productIdx: 6, quantity: 120 }], createdDaysAgo: 3, paymentTerms: "À vista", shippingTerms: "FOB" },
];

const buildBudgets = (
  products: IProduct[],
  representatives: IRepresentative[]
): IBudget[] =>
  BUDGET_SEEDS.map((b, i) => {
    const representative = representatives[b.repIdx];
    const selectedProducts: ISelectedProducts[] = b.items.map((it) => ({
      product: products[it.productIdx],
      quantity: it.quantity,
      customUnitValue: it.customCents,
    }));
    const totalValue = selectedProducts.reduce(
      (sum, sp) =>
        sum + sp.quantity * (sp.customUnitValue ?? sp.product.unitValue ?? 0),
      0
    );
    return {
      id: String(i + 1),
      client: representative.client,
      representative,
      selectedProducts,
      estimatedDate: brDate(15 + i),
      maxDealDate: brDate(30 + i),
      guarantee: "12 meses contra defeitos de fabricação",
      tax: "Impostos inclusos conforme legislação vigente",
      shippingTerms: b.shippingTerms,
      paymentTerms: b.paymentTerms,
      totalValue,
      reference: `Proposta comercial nº ${1000 + i}`,
      createdAt: ts(b.createdDaysAgo),
      updatedAt: ts(Math.max(0, b.createdDaysAgo - 2)),
    };
  });

// ---------------------------------------------------------------------------
// Log de auditoria (algumas entradas iniciais para o painel não abrir vazio)
// ---------------------------------------------------------------------------

const buildAuditLogs = (
  clients: IClient[],
  budgets: IBudget[]
): IAuditLog[] => {
  const at = (daysAgo: number) => ts(daysAgo);
  const exp = (daysAgo: number) =>
    Timestamp.fromMillis(Date.now() - daysAgo * DAY_MS + 180 * DAY_MS);
  const actorEmail = "admin@demo.local";
  const actorUid = "demo-admin";

  const entry = (
    daysAgo: number,
    action: IAuditLog["action"],
    entity: IAuditLog["entity"],
    entityId: string,
    label: string
  ): IAuditLog => ({
    id: `seed-${action}-${entity}-${entityId}`,
    at: at(daysAgo),
    expiresAt: exp(daysAgo),
    actorUid,
    actorEmail,
    action,
    entity,
    entityId,
    label,
    status: "success",
  });

  return [
    entry(35, "create", "clients", clients[0].id, clients[0].name),
    entry(30, "create", "budgets", budgets[budgets.length - 3].id, `Orçamento ${budgets[budgets.length - 3].id} — ${budgets[budgets.length - 3].client.name}`),
    entry(14, "update", "budgets", budgets[budgets.length - 2].id, `Orçamento ${budgets[budgets.length - 2].id} — ${budgets[budgets.length - 2].client.name}`),
    entry(3, "create", "budgets", budgets[budgets.length - 1].id, `Orçamento ${budgets[budgets.length - 1].id} — ${budgets[budgets.length - 1].client.name}`),
  ];
};

// ---------------------------------------------------------------------------
// Seed público
// ---------------------------------------------------------------------------

export interface DemoSeed {
  clients: IClient[];
  representatives: IRepresentative[];
  products: IProduct[];
  budgets: IBudget[];
  auditLogs: IAuditLog[];
}

export function buildDemoSeed(): DemoSeed {
  const clients = buildClients();
  const representatives = buildRepresentatives(clients);
  const products = buildProducts();
  const budgets = buildBudgets(products, representatives);
  const auditLogs = buildAuditLogs(clients, budgets);
  return { clients, representatives, products, budgets, auditLogs };
}
