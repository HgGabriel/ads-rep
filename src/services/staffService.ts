/**
 * staffService — papel do usuário na DEMO.
 *
 * No app original o papel vinha de `staff/{uid}` no Firestore. Na demo estática
 * não há back-end: o papel é escolhido na tela de login (botão "Usuário" ou
 * "Administrador") e gravado em `sessionStorage`. Este módulo só lê esse cache;
 * a superfície pública (`resolveRole`, `getStaffProfile`, `get/set/clearCachedRole`)
 * é preservada para que `ContextAuth` continue igual.
 */

export type StaffRole = "admin" | "staff";

export interface IStaffProfile {
  uid: string;
  role: StaffRole;
  name?: string;
  email?: string;
}

/**
 * Cache do papel em `sessionStorage`, ao lado de `loginTime`.
 *
 * MOTIVO: sem ele, `getStaffProfile` fica na frente de TODA a árvore (o provider
 * segura o app com `{!loading && children}`), então cada abertura de aba paga
 * uma ida ao Firestore antes de desenhar qualquer coisa — e o login pagava
 * duas leituras, porque `login()` resolve o papel e o `onAuthStateChanged`
 * dispara logo atrás resolvendo de novo.
 *
 * MESMO CICLO DE VIDA DA SESSÃO, de propósito: `browserSessionPersistence` +
 * `sessionStorage` morrem juntos ao fechar a aba, e o logout automático de 2h
 * limita a validade. Nunca `localStorage` — sobreviveria à sessão.
 *
 * SEGURANÇA: adulterar este valor só muda o que a UI desenha. Quem autoriza de
 * fato é `isAdmin()` nas firestore.rules; um "admin" forjado aqui veria o
 * painel e receberia `permission-denied` em cada leitura.
 */
const ROLE_CACHE_KEY = "ads_staff_role";

interface CachedRole {
  uid: string;
  role: StaffRole;
}

/** Papel em cache, e só se for do MESMO uid (troca de conta invalida). */
export const getCachedRole = (uid: string): StaffRole | null => {
  if (!uid) return null;
  try {
    const raw = sessionStorage.getItem(ROLE_CACHE_KEY);
    if (!raw) return null;

    const cached = JSON.parse(raw) as CachedRole;
    if (cached.uid !== uid) return null;
    return cached.role === "admin" ? "admin" : "staff";
  } catch {
    return null;
  }
};

export const setCachedRole = (uid: string, role: StaffRole): void => {
  try {
    sessionStorage.setItem(ROLE_CACHE_KEY, JSON.stringify({ uid, role }));
  } catch {
    // Storage indisponível: seguir sem cache só custa a leitura de sempre.
  }
};

export const clearCachedRole = (): void => {
  try {
    sessionStorage.removeItem(ROLE_CACHE_KEY);
  } catch {
    // Nada a fazer — o logout não pode falhar por causa do storage.
  }
};

/**
 * Papel do usuário, lido do cache de sessão (definido no login da demo).
 * Sem entrada em cache, assume `staff`.
 */
export const resolveRole = async (uid: string): Promise<StaffRole> => {
  return getCachedRole(uid) ?? "staff";
};

/**
 * Perfil do usuário na demo: montado a partir do papel em cache. Nunca lança.
 */
export const getStaffProfile = async (
  uid: string
): Promise<IStaffProfile | null> => {
  if (!uid) return null;
  return { uid, role: getCachedRole(uid) ?? "staff" };
};
