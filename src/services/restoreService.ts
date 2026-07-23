/**
 * restoreService — devolve um documento da lixeira para a coleção de origem.
 *
 * VERSÃO DEMO (estática): opera sobre `localDb`. Garantias preservadas:
 * 1. O ID visual é preservado (grava no ID original, nunca gera um novo).
 * 2. O contador não regride — restaurar no ID original jamais colide com uma
 *    criação futura, porque só `add` incrementa o contador. A checagem de
 *    ocupação abaixo é cinto e suspensório.
 */
import { Timestamp } from "../utils/timestamp";
import * as localDb from "./localDb";
import { BinEntity, IBinItem, BIN_ENTITY_LABELS } from "../interfaces/ibin";
import { logAudit } from "./auditService";
import { logger } from "../utils/logger";

export type RestoreFailure = "occupied" | "invalid" | "not-found";

export interface RestoreResult {
  ok: boolean;
  reason?: RestoreFailure;
  message?: string;
}

/** Validação mínima por entidade (espelha o que o app exige ao gravar). */
const isRestorable = (
  entity: BinEntity,
  data: Record<string, unknown>
): boolean => {
  if (!data || typeof data !== "object") return false;
  if (entity !== "budgets") return true;
  return (
    typeof data.totalValue === "number" &&
    data.totalValue >= 0 &&
    Array.isArray(data.selectedProducts)
  );
};

export const restoreFromBin = async (
  item: IBinItem
): Promise<RestoreResult> => {
  const { entity, originalId, data } = item;
  const label = BIN_ENTITY_LABELS[entity] ?? entity;

  if (!originalId || !data) {
    return {
      ok: false,
      reason: "not-found",
      message:
        "Esta entrada da lixeira está incompleta e não pode ser restaurada.",
    };
  }

  if (!isRestorable(entity, data)) {
    return {
      ok: false,
      reason: "invalid",
      message: `Este ${label.toLowerCase()} está com dados inconsistentes e seria rejeitado ao gravar.`,
    };
  }

  const existing = localDb.getById<{ id: string | number }>(entity, originalId);
  if (existing) {
    return {
      ok: false,
      reason: "occupied",
      message: `Já existe um registro com o ID ${originalId}. A restauração foi cancelada para não sobrescrevê-lo.`,
    };
  }

  localDb.upsert(entity, {
    ...data,
    id: originalId,
    // `createdAt` original é preservado; só a marca de atualização avança.
    updatedAt: Timestamp.now(),
  } as { id: string | number });
  localDb.removeBinItem(entity, item.id);

  logAudit({
    action: "restore",
    entity,
    entityId: originalId,
    label: item.label,
    status: "success",
    restoredFrom: item.id,
  });

  logger.info(`[restore] ${entity}/${originalId} restaurado da lixeira`);
  return { ok: true };
};
