import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CmsUserAccount } from '../types/cms';
import {
  fetchAdminAuthStatus,
  fetchAdminBootstrap,
  fetchAdminSessionUser,
  loginAdminAccount,
  logoutAdminAccount,
  setupRootAdminAccount,
  type AdminAuthStatus,
  type AdminBootstrapPayload,
} from '../services/cmsAdminApi';

interface AdminAuthContextValue {
  user: CmsUserAccount | null;
  authStatus: AdminAuthStatus | null;
  isChecking: boolean;
  bootstrap: AdminBootstrapPayload | null;
  login: (email: string, password: string) => Promise<void>;
  setupRootAdmin: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshBootstrap: (alsoRefreshPublic?: boolean) => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<CmsUserAccount | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [isChecking, setIsChecking] = useState<boolean>(true);
  const [bootstrap, setBootstrap] = useState<AdminBootstrapPayload | null>(null);

  const loadStatus = useCallback(async () => {
    setIsChecking(true);
    try {
      const status = await fetchAdminAuthStatus();
      setAuthStatus(status);
      if (!status.setupRequired) {
        const sessionUser = await fetchAdminSessionUser();
        if (sessionUser) {
          setUser(sessionUser);
        }
      }
    } catch {
      setAuthStatus({
        setupRequired: false,
        envConfigured: false,
        rootEmailHint: 'admin@360management.lk',
      });
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const refreshBootstrap = useCallback(async () => {
    const data = await fetchAdminBootstrap();
    setBootstrap(data);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await loginAdminAccount({ email, password });
      setUser(res.user);
      await refreshBootstrap();
    },
    [refreshBootstrap]
  );

  const setupRootAdmin = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await setupRootAdminAccount({ fullName, email, password });
      setUser(res.user);
      setAuthStatus((prev) =>
        prev
          ? { ...prev, setupRequired: false, rootEmailHint: res.user.email }
          : { setupRequired: false, envConfigured: false, rootEmailHint: res.user.email }
      );
      await refreshBootstrap();
    },
    [refreshBootstrap]
  );

  const logout = useCallback(async () => {
    await logoutAdminAccount();
    setUser(null);
    setBootstrap(null);
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        authStatus,
        isChecking,
        bootstrap,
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
