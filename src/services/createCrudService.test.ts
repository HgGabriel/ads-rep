import { describe, it, expect, beforeEach } from "vitest";
import { createCrudService } from "./createCrudService";
import * as localDb from "./localDb";
import { Timestamp } from "../utils/timestamp";

// VERSÃO DEMO: o factory grava/lê no localStorage (jsdom fornece `localStorage`),
// não mais no Firestore. Os testes exercitam o comportamento real sobre `localDb`.

type Row = {
  id: string;
  name: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};

const svc = createCrudService<Row>({
  collectionName: "test",
  metaIdDoc: "lastTestId",
});

beforeEach(() => {
  localStorage.clear();
});

describe("createCrudService.add", () => {
  it("gera IDs sequenciais e persiste os documentos", async () => {
    const a = await svc.add({ name: "Um" } as never);
    const b = await svc.add({ name: "Dois" } as never);

    expect(a.id).toBe("1");
    expect(b.id).toBe("2");

    const all = await svc.getAll();
    expect(all.map((r) => r.name).sort()).toEqual(["Dois", "Um"]);
  });

  it("preenche createdAt/updatedAt como Timestamp", async () => {
    const a = await svc.add({ name: "X" } as never);
    expect(a.createdAt).toBeInstanceOf(Timestamp);
    expect(typeof a.createdAt?.toMillis()).toBe("number");
  });

  it("chama validate antes de add e NÃO consome o contador", async () => {
    const validated = createCrudService<Row>({
      collectionName: "test",
      metaIdDoc: "lastTestId",
      validate: (data) => {
        if (!data.name) throw new Error("nome obrigatório");
      },
    });

    await expect(validated.add({} as never)).rejects.toThrow(
      "nome obrigatório"
    );
    expect(localDb.peekNextId("lastTestId")).toBe(1);
  });
});

describe("createCrudService.update / remove", () => {
  it("mescla no existente, grava updatedAt e ignora campos undefined", async () => {
    const a = await svc.add({ name: "Antigo" } as never);
    await svc.update(a.id, { name: "Novo", createdAt: undefined } as never);

    const got = await svc.getById(a.id);
    expect(got?.name).toBe("Novo");
    expect(got?.updatedAt).toBeInstanceOf(Timestamp);
    // createdAt original preservado (o undefined enviado foi descartado).
    expect(got?.createdAt).toBeInstanceOf(Timestamp);
  });

  it("remove exclui o registro", async () => {
    const a = await svc.add({ name: "Del" } as never);
    await svc.remove(a.id);
    expect(await svc.getById(a.id)).toBeNull();
  });
});

describe("createCrudService.getById — idPattern (SEG S1.2)", () => {
  it("rejeita ID fora do padrão sem consultar o storage", async () => {
    const numeric = createCrudService<Row>({
      collectionName: "test",
      metaIdDoc: "lastTestId",
      idPattern: /^\d+$/,
    });
    expect(await numeric.getById("../malicioso")).toBeNull();
  });
});

describe("createCrudService.getPage — paginação por cursor", () => {
  it("ordena por createdAt desc e pagina com hasMore/lastDoc", async () => {
    localDb.setAll<Row>("test", [
      { id: "1", name: "A", createdAt: Timestamp.fromMillis(1000) },
      { id: "2", name: "B", createdAt: Timestamp.fromMillis(3000) },
      { id: "3", name: "C", createdAt: Timestamp.fromMillis(2000) },
    ]);

    const page = await svc.getPage(2);
    expect(page.items.map((r) => r.id)).toEqual(["2", "3"]);
    expect(page.hasMore).toBe(true);

    const next = await svc.getPage(2, page.lastDoc);
    expect(next.items.map((r) => r.id)).toEqual(["1"]);
    expect(next.hasMore).toBe(false);
  });
});
