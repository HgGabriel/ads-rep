/**
 * localDb — "banco de dados" da DEMONSTRAÇÃO, sobre localStorage.
 *
 * Substitui o Firestore. Cada coleção é um array JSON sob a chave
 * `ads_demo_db:{coleção}`; a lixeira fica em `ads_demo_db:bin:{entidade}`; os
 * contadores de ID atômico ficam num único objeto em `ads_demo_db:meta`.
 *
 * Os documentos guardam `Timestamp` (ver `src/utils/timestamp.ts`), que serializa
 * como `{ seconds, nanoseconds }` e é reidratado em toda leitura por
 * `reviveTimestamps` — assim `createdAt.toDate()` funciona igual ao app original.
 *
 * JavaScript é single-thread, então "atômico" aqui é só ler → incrementar →
 * gravar, sem transação de verdade.
 */
import { reviveTimestamps } from "../utils/timestamp";
import { buildDemoSeed } from "./demoSeed";

const PREFIX = "ads_demo_db";
const META_KEY = `${PREFIX}:meta`;

const keyFor = (name: string): string => `${PREFIX}:${name}`;
const binKeyFor = (entity: string): string => `${PREFIX}:bin:${entity}`;

const hasStorage = (): boolean => {
  try {
    return typeof localStorage !== "undefined";
  } catch {
    return false;
  }
};

// ============================================================================
// LEITURA / ESCRITA BRUTA
// ============================================================================

const readRaw = <T>(key: string): T[] => {
  if (!hasStorage()) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    return reviveTimestamps(JSON.parse(raw) as T[]);
  } catch {
    return [];
  }
};

const writeRaw = <T>(key: string, items: T[]): void => {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Cota estourada ou storage indisponível — a demo segue em melhor esforço.
  }
};

// ============================================================================
// COLEÇÕES
// ============================================================================

export const getAll = <T>(collectionName: string): T[] => {
  ensureSeeded();
  return readRaw<T>(keyFor(collectionName));
};

export const getById = <T extends { id: string | number }>(
  collectionName: string,
  id: string
): T | null => {
  const items = getAll<T>(collectionName);
  return items.find((item) => String(item.id) === String(id)) ?? null;
};

export const setAll = <T>(collectionName: string, items: T[]): void => {
  writeRaw(keyFor(collectionName), items);
};

/** Insere ou substitui pelo `id`. */
export const upsert = <T extends { id: string | number }>(
  collectionName: string,
  item: T
): void => {
  const items = readRaw<T>(keyFor(collectionName));
  const idx = items.findIndex((it) => String(it.id) === String(item.id));
  if (idx >= 0) items[idx] = item;
  else items.push(item);
  setAll(collectionName, items);
};

export const removeById = (
  collectionName: string,
  id: string | number
): void => {
  const items = readRaw<{ id: string | number }>(keyFor(collectionName));
  setAll(
    collectionName,
    items.filter((it) => String(it.id) !== String(id))
  );
};

// ============================================================================
// CONTADORES DE ID (meta/lastBudgetId etc.)
// ============================================================================

const readMeta = (): Record<string, number> => {
  if (!hasStorage()) return {};
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
};

const writeMeta = (meta: Record<string, number>): void => {
  if (!hasStorage()) return;
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    /* melhor esforço */
  }
};

/** Próximo ID sem consumir (espelha o que `incrementCounter` produziria). */
export const peekNextId = (counter: string): number => {
  ensureSeeded();
  return (readMeta()[counter] ?? 0) + 1;
};

/** Incrementa e devolve o novo valor (usado por `add`). */
export const incrementCounter = (counter: string): number => {
  ensureSeeded();
  const meta = readMeta();
  const next = (meta[counter] ?? 0) + 1;
  meta[counter] = next;
  writeMeta(meta);
  return next;
};

export const setCounter = (counter: string, value: number): void => {
  const meta = readMeta();
  meta[counter] = value;
  writeMeta(meta);
};

// ============================================================================
// LIXEIRA (bin/{entity})
// ============================================================================

export const getBin = <T>(entity: string): T[] => readRaw<T>(binKeyFor(entity));

export const setBin = <T>(entity: string, items: T[]): void =>
  writeRaw(binKeyFor(entity), items);

export const pushBin = <T>(entity: string, item: T): void => {
  const items = readRaw<T>(binKeyFor(entity));
  items.push(item);
  setBin(entity, items);
};

export const removeBinItem = (entity: string, binId: string): void => {
  const items = readRaw<{ id: string }>(binKeyFor(entity));
  setBin(
    entity,
    items.filter((it) => it.id !== binId)
  );
};

// ============================================================================
// SEED (uma vez, na primeira execução)
// ============================================================================

const SEED_FLAG = `${PREFIX}:seeded`;

let seededThisSession = false;

/**
 * Popula as coleções com dados fictícios na primeira vez que o app roda neste
 * navegador. Idempotente: uma flag em localStorage evita repovoar por cima de
 * edições do usuário. Chamado no início de toda leitura para garantir que
 * `DataContext` já encontre dados prontos.
 */
export function ensureSeeded(): void {
  if (seededThisSession) return;
  seededThisSession = true;

  if (!hasStorage()) return;
  try {
    if (localStorage.getItem(SEED_FLAG)) return;

    const seed = buildDemoSeed();
    writeRaw(keyFor("clients"), seed.clients);
    writeRaw(keyFor("representatives"), seed.representatives);
    writeRaw(keyFor("products"), seed.products);
    writeRaw(keyFor("budgets"), seed.budgets);
    writeRaw(keyFor("auditLogs"), seed.auditLogs);

    writeMeta({
      lastClientId: seed.clients.length,
      lastRepresentativeId: seed.representatives.length,
      lastProductId: seed.products.length,
      lastBudgetId: seed.budgets.length,
    });

    localStorage.setItem(SEED_FLAG, "1");
  } catch {
    // Se o seed falhar, o app abre vazio — ainda utilizável.
  }
}
