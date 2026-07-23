/**
 * createCrudService — factory genérica da camada de services.
 *
 * VERSÃO DEMO (estática): as operações que antes iam ao Firestore agora leem e
 * gravam em `localDb` (localStorage). A API pública (`getAll/getById/getNextId/
 * add/update/remove/getPage`) é preservada byte a byte para que `DataContext`,
 * `withAudit`, modais e páginas continuem funcionando sem alteração.
 *
 * Decisões preservadas do original:
 * - **Timestamp:** `Timestamp.now()` para todos — serializa em JSON e ordena por
 *   `createdAt` (o shim em `../utils/timestamp` reproduz a mesma superfície).
 * - **removeUndefinedFields:** unificado aqui.
 * - **IDs:** gerados por contador em `localDb` (`meta/{metaIdDoc}`), como strings.
 */
import { Timestamp } from "../utils/timestamp";
import * as localDb from "./localDb";
import { logger } from "../utils/logger";

/**
 * Remove campos `undefined` de um objeto (não faz sentido persistir em JSON).
 */
const removeUndefinedFields = <T extends Record<string, unknown>>(
  obj: T
): Partial<T> => {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  ) as Partial<T>;
};

export interface CrudServiceConfig<T> {
  /** Nome da coleção (ex.: "budgets"). */
  collectionName: string;
  /** Nome do contador de ID em `localDb` (ex.: "lastBudgetId"). */
  metaIdDoc: string;
  /** Validação (lança `Error`) executada antes de `add` e `update`. Opcional. */
  validate?: (data: Partial<T>) => void;
  /**
   * Whitelist opcional para `getById`. Quando presente, um ID que não casar é
   * rejeitado (retorna `null`) — usado por `budgets` (`^\d+$`). Quando ausente,
   * `getById` só rejeita ID vazio.
   */
  idPattern?: RegExp;
}

/** Cursor opaco de paginação (offset), substituindo o `QueryDocumentSnapshot`. */
export interface PageCursor {
  offset: number;
}

export interface PageResult<T> {
  items: T[];
  /** Cursor para pedir a próxima página via `getPage`. */
  lastDoc?: PageCursor;
  /** `true` se a página veio cheia (provavelmente há mais). */
  hasMore: boolean;
}

export interface CrudService<T> {
  getAll: () => Promise<T[]>;
  getById: (id: string) => Promise<T | null>;
  getNextId: () => Promise<number>;
  add: (data: Omit<T, "id" | "createdAt" | "updatedAt">) => Promise<T>;
  update: (id: string, data: Partial<T>) => Promise<void>;
  remove: (id: string) => Promise<void>;
  getPage: (pageSize: number, cursor?: PageCursor) => Promise<PageResult<T>>;
}

/** Ordena por `createdAt` desc (mais recentes primeiro), tolerando ausência. */
const byCreatedAtDesc = <T extends { createdAt?: { toMillis?: () => number } }>(
  a: T,
  b: T
): number => {
  const am = a.createdAt?.toMillis?.() ?? 0;
  const bm = b.createdAt?.toMillis?.() ?? 0;
  return bm - am;
};

export function createCrudService<T extends { id: string | number }>(
  config: CrudServiceConfig<T>
): CrudService<T> {
  const { collectionName, metaIdDoc, validate, idPattern } = config;

  const getAll = async (): Promise<T[]> => {
    return localDb.getAll<T>(collectionName);
  };

  const getById = async (id: string): Promise<T | null> => {
    const key = id == null ? "" : String(id);
    if (idPattern) {
      if (!idPattern.test(key)) {
        logger.warn(`getById(${collectionName}) com ID inválido:`, id);
        return null;
      }
    } else if (!key) {
      logger.warn(`getById(${collectionName}) chamado com ID vazio`);
      return null;
    }

    return localDb.getById<T & { id: string | number }>(collectionName, key);
  };

  const getNextId = async (): Promise<number> => {
    return localDb.peekNextId(metaIdDoc);
  };

  const add = async (
    data: Omit<T, "id" | "createdAt" | "updatedAt">
  ): Promise<T> => {
    if (validate) validate(data as Partial<T>);

    const nextId = localDb.incrementCounter(metaIdDoc);
    const createdAt = Timestamp.now();
    const updatedAt = Timestamp.now();

    const newDoc = removeUndefinedFields({
      ...data,
      id: nextId.toString(),
      createdAt,
      updatedAt,
    }) as unknown as T;

    localDb.upsert(collectionName, newDoc as T & { id: string | number });
    return newDoc;
  };

  const update = async (id: string, data: Partial<T>): Promise<void> => {
    if (!id) {
      throw new Error(`ID é obrigatório para atualização em ${collectionName}`);
    }
    if (validate) validate(data);

    const key = id.toString();
    const existing = localDb.getById<T & { id: string | number }>(
      collectionName,
      key
    );
    const updatedAt = Timestamp.now();
    const cleaned = removeUndefinedFields({ ...data, updatedAt });

    const merged = {
      ...(existing ?? {}),
      ...cleaned,
      id: key,
    } as unknown as T & { id: string | number };

    localDb.upsert(collectionName, merged);
  };

  const remove = async (id: string): Promise<void> => {
    if (!id) {
      throw new Error(`ID é obrigatório para exclusão em ${collectionName}`);
    }
    localDb.removeById(collectionName, id.toString());
  };

  const getPage = async (
    pageSize: number,
    cursor?: PageCursor
  ): Promise<PageResult<T>> => {
    const all = localDb
      .getAll<T & { createdAt?: { toMillis?: () => number } }>(collectionName)
      .sort(byCreatedAtDesc);

    const offset = cursor?.offset ?? 0;
    const items = all.slice(offset, offset + pageSize) as unknown as T[];
    const nextOffset = offset + items.length;

    return {
      items,
      lastDoc: { offset: nextOffset },
      hasMore: nextOffset < all.length,
    };
  };

  return { getAll, getById, getNextId, add, update, remove, getPage };
}
