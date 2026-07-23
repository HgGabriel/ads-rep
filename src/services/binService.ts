/**
 * binService — a lixeira.
 *
 * VERSÃO DEMO (estática): excluir MOVE o documento para a lixeira
 * (`ads_demo_db:bin:{entity}` no localStorage) e o remove da coleção de origem.
 * O envelope guarda o documento original verbatim em `data`, com os `Timestamp`
 * preservados. O ID da entrada na lixeira é próprio (não o original), para que
 * excluir → restaurar → excluir gere entradas distintas.
 *
 * O contador de ID NÃO é tocado aqui: só `createCrudService.add` o incrementa —
 * é isso que garante que restaurar no ID original nunca colida com uma criação
 * futura.
 */
import { Timestamp } from "../utils/timestamp";
import * as localDb from "./localDb";
import {
  BinEntity,
  IBinItem,
  BIN_ENTITIES,
  BIN_RETENTION_DAYS,
} from "../interfaces/ibin";

export interface BinActor {
  uid: string;
  email: string;
}

const newBinId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Move um documento para a lixeira: grava o envelope e apaga o original.
 * @returns o ID da entrada criada na lixeira.
 */
export const moveToBin = async (
  entity: BinEntity,
  originalId: string,
  data: Record<string, unknown>,
  label: string,
  actor: BinActor
): Promise<string> => {
  if (!originalId) {
    throw new Error(`ID é obrigatório para mover ${entity} para a lixeira`);
  }

  const deletedAt = Timestamp.now();
  const envelope: IBinItem = {
    id: newBinId(),
    entity,
    originalId,
    label,
    deletedAt,
    expiresAt: Timestamp.fromMillis(
      deletedAt.toMillis() + BIN_RETENTION_DAYS * 24 * 60 * 60 * 1000
    ),
    deletedByUid: actor.uid || "desconhecido",
    deletedByEmail: actor.email || "",
    data,
  };

  localDb.pushBin(entity, envelope);
  localDb.removeById(entity, originalId);

  return envelope.id;
};

/** Lista a lixeira de uma entidade, mais recentes primeiro. */
export const listBin = async (entity: BinEntity): Promise<IBinItem[]> => {
  return localDb
    .getBin<IBinItem>(entity)
    .slice()
    .sort(
      (a, b) =>
        (b.deletedAt?.toMillis?.() ?? 0) - (a.deletedAt?.toMillis?.() ?? 0)
    );
};

/** Busca uma entrada específica da lixeira. */
export const getBinItem = async (
  entity: BinEntity,
  binId: string
): Promise<IBinItem | null> => {
  return (
    localDb.getBin<IBinItem>(entity).find((it) => it.id === binId) ?? null
  );
};

/** Descarte definitivo: remove da lixeira SEM restaurar. */
export const purgeBinItem = async (
  entity: BinEntity,
  binId: string
): Promise<void> => {
  localDb.removeBinItem(entity, binId);
};

/** Quantos itens há na lixeira, somando as 4 subcoleções. */
export const countBinItems = async (): Promise<number> => {
  return BIN_ENTITIES.reduce(
    (total, entity) => total + localDb.getBin<IBinItem>(entity).length,
    0
  );
};

/**
 * Expurga os itens já vencidos (`expiresAt <= agora`), em todas as entidades.
 * @returns quantos itens foram removidos.
 */
export const purgeExpiredBinItems = async (): Promise<number> => {
  const now = Timestamp.now().toMillis();
  let removed = 0;

  for (const entity of BIN_ENTITIES) {
    const items = localDb.getBin<IBinItem>(entity);
    const kept = items.filter((it) => (it.expiresAt?.toMillis?.() ?? Infinity) > now);
    removed += items.length - kept.length;
    localDb.setBin(entity, kept);
  }

  return removed;
};
