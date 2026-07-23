import { describe, it, expect, beforeEach } from "vitest";
import {
  resolveRole,
  getCachedRole,
  setCachedRole,
  clearCachedRole,
  getStaffProfile,
} from "./staffService";

// VERSÃO DEMO: o papel não vem mais do Firestore — é escolhido no login e
// guardado em sessionStorage. Estes testes cobrem esse cache.

beforeEach(() => {
  sessionStorage.clear();
});

describe("staffService — papel em sessionStorage", () => {
  it("resolveRole devolve o papel em cache do mesmo uid", async () => {
    setCachedRole("u1", "admin");
    expect(await resolveRole("u1")).toBe("admin");
  });

  it("resolveRole assume staff quando não há cache", async () => {
    expect(await resolveRole("u1")).toBe("staff");
  });

  it("NÃO serve o papel em cache para outro uid", () => {
    setCachedRole("u1", "admin");
    expect(getCachedRole("u2")).toBeNull();
  });

  it("clearCachedRole limpa o cache", () => {
    setCachedRole("u1", "admin");
    clearCachedRole();
    expect(getCachedRole("u1")).toBeNull();
  });

  it("qualquer valor diferente de admin vira staff", () => {
    sessionStorage.setItem(
      "ads_staff_role",
      JSON.stringify({ uid: "u1", role: "superadmin" })
    );
    expect(getCachedRole("u1")).toBe("staff");
  });

  it("ignora cache corrompido em vez de quebrar", () => {
    sessionStorage.setItem("ads_staff_role", "{ não é json");
    expect(getCachedRole("u1")).toBeNull();
  });

  it("getStaffProfile monta o perfil a partir do papel em cache", async () => {
    setCachedRole("u1", "admin");
    expect(await getStaffProfile("u1")).toEqual({ uid: "u1", role: "admin" });
    expect(await getStaffProfile("")).toBeNull();
  });
});
