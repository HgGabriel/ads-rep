/**
 * auditService — registro append-only de tudo que acontece no app.
 *
 * VERSÃO DEMO (estática): grava/lê o array `auditLogs` no `localDb`
 * (localStorage) em vez do Firestore. Continua valendo a regra de ouro: uma
 * falha ao registrar auditoria nunca derruba a operação de negócio, e nunca é
 * engolida em silêncio (`getAuditHealth`). A superfície pública é preservada.
 */
import { Timestamp } from "../utils/timestamp";
import * as localDb from "./localDb";
import { logger } from "../utils/logger";
import { IAuditLog, AuditLogInput, AuditAction } from "../interfaces/iaudit";
import { StaffRole } from "./staffService";

const COLLECTION = "auditLogs";

/** Retenção padrão (dias) — gravada como `expiresAt`. */
const RETENTION_DAYS = 180;

/** Teto de entradas mantidas no localStorage (as mais antigas são descartadas). */
const MAX_ENTRIES = 1000;

/**
 * Teto do payload de diff de uma edição. Acima disso o payload é DESCARTADO
 * (nunca truncado no meio) e a entrada fica só com `changedFields` + `truncated`.
 */
const MAX_PAYLOAD_BYTES = 60_000;

// ============================================================================
// ATOR
// ============================================================================

export interface AuditActor {
  uid: string;
  email: string;
  role: StaffRole;
}

let currentActor: AuditActor | null = null;

/** Injeta quem está agindo. Chamado pelo `AuthProvider` no login; anulado no logout. */
export const registerAuditActor = (actor: AuditActor | null): void => {
  currentActor = actor;
};

/** Ator atual (ou um placeholder — um log com uid genérico vale mais que nenhum). */
export const getAuditActor = (): { uid: string; email: string } => {
  if (currentActor) {
    return { uid: currentActor.uid, email: currentActor.email };
  }
  return { uid: "desconhecido", email: "" };
};

// ============================================================================
// SAÚDE — falhas de gravação não podem sumir
// ============================================================================

const HEALTH_KEY = "ads_audit_health";

export interface AuditHealth {
  failures: number;
  lastFailureMessage: string | null;
  lastFailureAt: number | null;
}

const emptyHealth = (): AuditHealth => ({
  failures: 0,
  lastFailureMessage: null,
  lastFailureAt: null,
});

export const getAuditHealth = (): AuditHealth => {
  try {
    const raw = sessionStorage.getItem(HEALTH_KEY);
    if (!raw) return emptyHealth();
    return { ...emptyHealth(), ...(JSON.parse(raw) as AuditHealth) };
  } catch {
    return emptyHealth();
  }
};

export const clearAuditHealth = (): void => {
  try {
    sessionStorage.removeItem(HEALTH_KEY);
  } catch {
    /* storage indisponível — nada a fazer */
  }
};

const recordAuditFailure = (error: unknown): void => {
  try {
    const health = getAuditHealth();
    sessionStorage.setItem(
      HEALTH_KEY,
      JSON.stringify({
        failures: health.failures + 1,
        lastFailureMessage:
          error instanceof Error
            ? error.message
            : String(error ?? "erro desconhecido"),
        lastFailureAt: Date.now(),
      } satisfies AuditHealth)
    );
  } catch {
    /* cota estourada — não pode explodir no caminho de auditoria */
  }
};

// ============================================================================
// HELPERS
// ============================================================================

const removeUndefined = <T extends Record<string, unknown>>(obj: T): T =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  ) as T;

const byteLength = (value: unknown): number => {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
};

/** Campos de `after` cujo valor difere de `before` (comparados por JSON). */
export const diffFields = (
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown>
): string[] =>
  Object.keys(after).filter(
    (key) => JSON.stringify(before?.[key]) !== JSON.stringify(after[key])
  );

/** Recorta um objeto às chaves informadas. */
export const pickFields = (
  source: Record<string, unknown> | null | undefined,
  keys: string[]
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  if (!source) return out;
  for (const key of keys) {
    if (key in source) out[key] = source[key];
  }
  return out;
};

/** Aplica o teto de tamanho ao par before/after de uma edição. */
export const capDiffPayload = (
  before: Record<string, unknown>,
  after: Record<string, unknown>
): Pick<AuditLogInput, "before" | "after" | "truncated"> => {
  if (byteLength(before) + byteLength(after) > MAX_PAYLOAD_BYTES) {
    return { truncated: true };
  }
  return { before, after };
};

const newId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// ============================================================================
// ESCRITA
// ============================================================================

/** Grava uma entrada e devolve seu ID. Pode rejeitar — use `logAudit` no negócio. */
export const writeAuditLog = async (input: AuditLogInput): Promise<string> => {
  const actor = getAuditActor();
  const id = newId();
  const at = Timestamp.now();
  const expiresAt = Timestamp.fromMillis(
    Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000
  );

  const entry = removeUndefined({
    ...input,
    id,
    at,
    expiresAt,
    actorUid: actor.uid,
    actorEmail: actor.email,
  }) as unknown as IAuditLog;

  const logs = localDb.getAll<IAuditLog>(COLLECTION);
  logs.push(entry);
  // Mantém só as `MAX_ENTRIES` mais recentes (por `at`).
  if (logs.length > MAX_ENTRIES) {
    logs.sort((a, b) => (a.at?.toMillis?.() ?? 0) - (b.at?.toMillis?.() ?? 0));
    logs.splice(0, logs.length - MAX_ENTRIES);
  }
  localDb.setAll(COLLECTION, logs);

  return id;
};

/**
 * Versão fire-and-forget: NUNCA rejeita e nunca é aguardada pelo caminho de
 * negócio. Falhas são contabilizadas em `getAuditHealth()`.
 */
export const logAudit = (input: AuditLogInput): void => {
  try {
    void writeAuditLog(input).catch((error) => {
      recordAuditFailure(error);
      logger.error("[audit] falha ao gravar entrada de auditoria:", error);
    });
  } catch (error) {
    recordAuditFailure(error);
    logger.error("[audit] falha ao montar entrada de auditoria:", error);
  }
};

// ============================================================================
// LEITURA (somente admin na UI)
// ============================================================================

/** Cursor opaco de paginação (offset), substituindo o `QueryDocumentSnapshot`. */
export interface AuditCursor {
  offset: number;
}

export interface AuditPage {
  logs: IAuditLog[];
  lastDoc?: AuditCursor;
  hasMore: boolean;
}

const sortedLogs = (action?: AuditAction): IAuditLog[] => {
  const all = localDb.getAll<IAuditLog>(COLLECTION);
  const filtered = action ? all.filter((l) => l.action === action) : all;
  return filtered.sort(
    (a, b) => (b.at?.toMillis?.() ?? 0) - (a.at?.toMillis?.() ?? 0)
  );
};

/** Página por cursor (offset), ordenada por `at` desc, opcionalmente por `action`. */
export const fetchAuditLogs = async (
  pageSize = 50,
  cursor?: AuditCursor,
  action?: AuditAction
): Promise<AuditPage> => {
  const all = sortedLogs(action);
  const offset = cursor?.offset ?? 0;
  const logs = all.slice(offset, offset + pageSize);
  const nextOffset = offset + logs.length;

  return {
    logs,
    lastDoc: { offset: nextOffset },
    hasMore: nextOffset < all.length,
  };
};

/** Expurga entradas vencidas (`expiresAt <= agora`). Retorna quantas saíram. */
export const purgeExpiredAuditLogs = async (): Promise<number> => {
  const now = Timestamp.now().toMillis();
  const all = localDb.getAll<IAuditLog>(COLLECTION);
  const kept = all.filter((l) => (l.expiresAt?.toMillis?.() ?? 0) > now);
  const removed = all.length - kept.length;
  localDb.setAll(COLLECTION, kept);
  return removed;
};

// ============================================================================
// EXCLUSÃO PONTUAL / POR INTERVALO
// ============================================================================

export const deleteAuditLog = async (id: string): Promise<void> => {
  localDb.removeById(COLLECTION, id);
};

export const deleteAuditLogs = async (ids: string[]): Promise<number> => {
  const set = new Set(ids.map(String));
  const all = localDb.getAll<IAuditLog>(COLLECTION);
  localDb.setAll(
    COLLECTION,
    all.filter((l) => !set.has(String(l.id)))
  );
  return ids.length;
};

/**
 * Expurga entradas cujo `at` cai em [from, to] (inclusive), opcionalmente
 * restrito a uma `action`. Retorna quantas foram removidas.
 */
export const purgeAuditLogsInRange = async (
  from: Date,
  to: Date,
  action?: AuditAction
): Promise<number> => {
  const fromMs = from.getTime();
  const toMs = to.getTime();
  const all = localDb.getAll<IAuditLog>(COLLECTION);

  const kept = all.filter((l) => {
    const at = l.at?.toMillis?.() ?? 0;
    const inRange = at >= fromMs && at <= toMs;
    const matchesAction = !action || l.action === action;
    return !(inRange && matchesAction);
  });

  const removed = all.length - kept.length;
  localDb.setAll(COLLECTION, kept);
  return removed;
};
