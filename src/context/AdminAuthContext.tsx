import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CmsUserAccount } from '../types/cms';
import {
  clearAdminUiSnapshot,
  fetchAdminAuthStatus,
  fetchAdminBootstrap,
  fetchAdminSessionUser,
  loginAdminAccount,
  logoutAdminAccount,
  readCachedAdminSnapshot,
  setupRootAdminAccount,
  writeCachedAdminSnapshot,
  type AdminAuthStatus,
  type AdminBootstrapPayload,
} from '../services/cmsAdminApi';

interface AdminAuthContextValue {
  user: CmsUserAccount | null;
  authStatus: AdminAuthStatus | null;
  isChecking: boolean;
  bootstrap: AdminBootstrapPayload | null;
  isLoadingBootstrap: boolean;
  bootstrapError: string | null;
  login: (email: string, password: string) => Promise<void>;
  setupRootAdmin: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshBootstrap: (alsoRefreshPublic?: boolean) => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialSnapshot] = useState(() => readCachedAdminSnapshot());
  const [user, setUser] = useState<CmsUserAccount | null>(initialSnapshot?.user ?? null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(!initialSnapshot?.user);
  const [bootstrap, setBootstrap] = useState<AdminBootstrapPayload | null>(
    initialSnapshot?.bootstrap ?? null
  );
  const [isLoadingBootstrap, setIsLoadingBootstrap] = useState<boolean>(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const refreshBootstrap = useCallback(
    async (alsoRefreshPublic = false) => {
      setIsLoadingBootstrap(true);
      setBootstrapError(null);
      try {
        const data = await fetchAdminBootstrap(alsoRefreshPublic);
        setBootstrap(data);
        setUser((currUser) => {
          if (currUser) writeCachedAdminSnapshot(currUser, data);
          return currUser;
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to synchronize CMS data from backend.';
        setBootstrapError(message);
      } finally {
        setIsLoadingBootstrap(false);
      }
    },
    []
  );

  const loadStatus = useCallback(async () => {
    const isLoginRoute =
      typeof window !== 'undefined' &&
      (window.location.pathname.replace(/\/+$/, '') === '/login' ||
        window.location.pathname.replace(/\/+$/, '') === '/admin/login');

    if (!initialSnapshot?.user) {
      setIsChecking(true);
    }
    if (!isLoginRoute) {
      setIsLoadingBootstrap(true);
      setBootstrapError(null);
    }

    try {
      const [statusRes, sessionRes, bootstrapRes] = await Promise.allSettled([
        fetchAdminAuthStatus(),
        fetchAdminSessionUser(),
        isLoginRoute ? Promise.resolve(null) : fetchAdminBootstrap(false),
      ]);

      const status =
        statusRes.status === 'fulfilled'
          ? statusRes.value
          : {
              setupRequired: false,
              envConfigured: false,
              rootEmailHint: 'admin@360management.lk',
            };
      setAuthStatus(status);

      const sessionUser =
        !status.setupRequired && sessionRes.status === 'fulfilled' ? sessionRes.value : null;

      if (sessionUser) {
        setUser(sessionUser);
        if (!isLoginRoute && bootstrapRes.status === 'fulfilled' && bootstrapRes.value) {
          setBootstrap(bootstrapRes.value);
          setBootstrapError(null);
          writeCachedAdminSnapshot(sessionUser, bootstrapRes.value);
        } else if (!isLoginRoute && bootstrapRes.status === 'rejected') {
          const msg =
            bootstrapRes.reason instanceof Error
              ? bootstrapRes.reason.message
              : 'Unable to synchronize CMS data.';
          setBootstrapError(msg);
          writeCachedAdminSnapshot(sessionUser, initialSnapshot?.bootstrap ?? null);
        } else {
          writeCachedAdminSnapshot(sessionUser, initialSnapshot?.bootstrap ?? null);
        }
      } else {
        clearAdminUiSnapshot();
        setUser(null);
        setBootstrap(null);
      }
    } finally {
      setIsChecking(false);
      setIsLoadingBootstrap(false);
    }
  }, [initialSnapshot]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginAdminAccount({ email, password });
    setUser(res.user);
    writeCachedAdminSnapshot(res.user, null);
    setBootstrapError(null);
    try {
      const data = await fetchAdminBootstrap(false);
      setBootstrap(data);
      writeCachedAdminSnapshot(res.user, data);
    } catch {
      // Allow navigation to portal even if background bootstrap retries on destination page
    }
  }, []);

  const setupRootAdmin = useCallback(async (fullName: string, email: string, password: string) => {
    const res = await setupRootAdminAccount({ fullName, email, password });
    setUser(res.user);
    setAuthStatus((prev) =>
      prev
        ? { ...prev, setupRequired: false, rootEmailHint: res.user.email }
        : { setupRequired: false, envConfigured: false, rootEmailHint: res.user.email }
    );
    writeCachedAdminSnapshot(res.user, null);
    try {
      const data = await fetchAdminBootstrap(false);
      setBootstrap(data);
      writeCachedAdminSnapshot(res.user, data);
    } catch {
      // Destination page will fetch bootstrap cleanly
    }
  }, []);

  const logout = useCallback(async () => {
    await logoutAdminAccount();
    clearAdminUiSnapshot();
    setUser(null);
    setBootstrap(null);
    setBootstrapError(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        authStatus,
        isChecking,
        bootstrap,
        isLoadingBootstrap,
        bootstrapError,
        login,
        setupRootAdmin,
        logout,
        refreshBootstrap,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
