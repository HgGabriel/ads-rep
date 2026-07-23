import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  useCallback,
} from 'react';
import { StaffRole, setCachedRole, clearCachedRole } from '../services/staffService';
import { registerAuditActor } from '../services/auditService';

/**
 * ContextAuth — autenticação da DEMONSTRAÇÃO (sem Firebase Auth).
 *
 * Não há login real: a tela de Login oferece dois botões que entram como
 * "Usuário" (staff) ou "Administrador" (admin). O usuário fica em `sessionStorage`
 * (espelhando a antiga `browserSessionPersistence`: sobrevive a reload, some ao
 * fechar a aba). A superfície do contexto — `currentUser`, `role`, `isAdmin`,
 * `logout`, `refreshUser`, `loading` — é preservada para o resto do app.
 */

// Tempo de vida da sessão antes do logout automático (2 horas).
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;

const DEMO_USER_KEY = 'ads_demo_user';

/** Usuário demo — mesma forma mínima que a UI lia do `User` do Firebase. */
export interface DemoUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
}

interface StoredDemoUser extends DemoUser {
  role: StaffRole;
}

const PRESETS: Record<StaffRole, DemoUser> = {
  staff: {
    uid: 'demo-user',
    email: 'usuario@demo.local',
    displayName: 'Usuário Demonstração',
    photoURL: null,
  },
  admin: {
    uid: 'demo-admin',
    email: 'admin@demo.local',
    displayName: 'Administrador Demo',
    photoURL: null,
  },
};

interface AuthContextType {
  currentUser: DemoUser | null;
  role: StaffRole;
  isAdmin: boolean;
  /** Entra como usuário comum (staff). */
  loginAsUser: () => void;
  /** Entra como administrador. */
  loginAsAdmin: () => void;
  logout: () => void;
  /** Recarrega o usuário demo do storage e repinta a UI. */
  refreshUser: () => Promise<void>;
  /** Atualiza nome/foto do usuário demo (usado nas Configurações). */
  updateDemoProfile: (
    patch: Partial<Pick<DemoUser, 'displayName' | 'photoURL'>>
  ) => void;
  loading: boolean;
}

export const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  role: 'staff',
  isAdmin: false,
  loginAsUser: () => {},
  loginAsAdmin: () => {},
  logout: () => {},
  refreshUser: () => Promise.resolve(),
  updateDemoProfile: () => {},
  loading: true,
});

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextType {
  return useContext(AuthContext);
}

// --- Persistência em sessionStorage ---------------------------------------

const readStored = (): StoredDemoUser | null => {
  try {
    const raw = sessionStorage.getItem(DEMO_USER_KEY);
    return raw ? (JSON.parse(raw) as StoredDemoUser) : null;
  } catch {
    return null;
  }
};

const writeStored = (user: StoredDemoUser): void => {
  try {
    sessionStorage.setItem(DEMO_USER_KEY, JSON.stringify(user));
  } catch {
    /* storage indisponível — segue só em memória */
  }
};

const clearStored = (): void => {
  try {
    sessionStorage.removeItem(DEMO_USER_KEY);
  } catch {
    /* nada a fazer */
  }
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<DemoUser | null>(null);
  const [role, setRole] = useState<StaffRole>('staff');
  const [loading, setLoading] = useState(true);
  const logoutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const logout = useCallback(() => {
    if (logoutTimer.current) {
      clearTimeout(logoutTimer.current);
      logoutTimer.current = null;
    }
    setCurrentUser(null);
    setRole('staff');
    registerAuditActor(null);
    clearCachedRole();
    clearStored();
    sessionStorage.removeItem('loginTime');
    // Com HashRouter, "sair" é voltar para a rota de login por hash. Como
    // `currentUser` fica null, o AppRouter já remonta a árvore pública.
    window.location.hash = '#/Login';
  }, []);

  const scheduleAutoLogout = useCallback(() => {
    const loginTime = sessionStorage.getItem('loginTime');
    if (!loginTime) return;

    const elapsed = Date.now() - parseInt(loginTime, 10);
    const remaining = SESSION_TTL_MS - elapsed;

    if (logoutTimer.current) clearTimeout(logoutTimer.current);

    if (remaining > 0) {
      logoutTimer.current = setTimeout(() => logout(), remaining);
    } else {
      logout();
    }
  }, [logout]);

  const loginDemo = useCallback(
    (nextRole: StaffRole) => {
      const user = PRESETS[nextRole];
      setRole(nextRole);
      setCachedRole(user.uid, nextRole);
      registerAuditActor({ uid: user.uid, email: user.email, role: nextRole });
      setCurrentUser(user);
      writeStored({ ...user, role: nextRole });

      sessionStorage.setItem('loginTime', Date.now().toString());
      scheduleAutoLogout();
    },
    [scheduleAutoLogout]
  );

  const loginAsUser = useCallback(() => loginDemo('staff'), [loginDemo]);
  const loginAsAdmin = useCallback(() => loginDemo('admin'), [loginDemo]);

  const refreshUser = useCallback(async () => {
    const stored = readStored();
    if (!stored) return;
    setCurrentUser({
      uid: stored.uid,
      email: stored.email,
      displayName: stored.displayName,
      photoURL: stored.photoURL,
    });
  }, []);

  const updateDemoProfile = useCallback(
    (patch: Partial<Pick<DemoUser, 'displayName' | 'photoURL'>>) => {
      const stored = readStored();
      if (!stored) return;
      const updated: StoredDemoUser = { ...stored, ...patch };
      writeStored(updated);
      setCurrentUser({
        uid: updated.uid,
        email: updated.email,
        displayName: updated.displayName,
        photoURL: updated.photoURL,
      });
    },
    []
  );

  // Reidrata a sessão no boot (reload dentro da mesma aba).
  useEffect(() => {
    const stored = readStored();
    if (stored) {
      setRole(stored.role);
      setCachedRole(stored.uid, stored.role);
      registerAuditActor({
        uid: stored.uid,
        email: stored.email,
        role: stored.role,
      });
      setCurrentUser({
        uid: stored.uid,
        email: stored.email,
        displayName: stored.displayName,
        photoURL: stored.photoURL,
      });
      scheduleAutoLogout();
    }
    setLoading(false);

    return () => {
      if (logoutTimer.current) clearTimeout(logoutTimer.current);
    };
  }, [scheduleAutoLogout]);

  const authContextValue: AuthContextType = {
    currentUser,
    role,
    isAdmin: currentUser !== null && role === 'admin',
    loginAsUser,
    loginAsAdmin,
    logout,
    refreshUser,
    updateDemoProfile,
    loading,
  };

  return (
    <AuthContext.Provider value={authContextValue}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
