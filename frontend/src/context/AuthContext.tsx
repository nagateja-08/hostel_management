import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/endpoints';
import { ROLE_STORAGE_KEY, TOKEN_STORAGE_KEY } from '../api/client';
import type { Owner, TenantPortalUser, UserRole } from '../types';

interface AuthContextValue {
  role: UserRole | null;
  owner: Owner | null;
  tenantUser: TenantPortalUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginTenant: (identifier: string, password: string) => Promise<void>;
  register: (payload: {
    full_name: string;
    email: string;
    phone: string;
    password: string;
    property_name: string;
  }) => Promise<void>;
  logout: () => void;
  refreshOwner: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [role, setRole] = useState<UserRole | null>(null);
  const [owner, setOwner] = useState<Owner | null>(null);
  const [tenantUser, setTenantUser] = useState<TenantPortalUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshOwner = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    const savedRole = (localStorage.getItem(ROLE_STORAGE_KEY) as UserRole | null) || 'admin';
    if (!token) {
      setRole(null);
      setOwner(null);
      setTenantUser(null);
      setLoading(false);
      return;
    }
    try {
      if (savedRole === 'tenant') {
        const me = await authApi.tenantMe();
        setRole('tenant');
        setTenantUser(me);
        setOwner(null);
      } else {
        const me = await authApi.me();
        setRole('admin');
        setOwner(me);
        setTenantUser(null);
      }
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(ROLE_STORAGE_KEY);
      setRole(null);
      setOwner(null);
      setTenantUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshOwner();
  }, [refreshOwner]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login(email, password);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
    localStorage.setItem(ROLE_STORAGE_KEY, 'admin');
    setRole('admin');
    setOwner(res.owner);
    setTenantUser(null);
  }, []);

  const loginTenant = useCallback(async (identifier: string, password: string) => {
    const res = await authApi.tenantLogin(identifier, password);
    localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
    localStorage.setItem(ROLE_STORAGE_KEY, 'tenant');
    setRole('tenant');
    setTenantUser(res.tenant);
    setOwner(null);
  }, []);

  const register = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      phone: string;
      password: string;
      property_name: string;
    }) => {
      const res = await authApi.register(payload);
      localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
      localStorage.setItem(ROLE_STORAGE_KEY, 'admin');
      setRole('admin');
      setOwner(res.owner);
      setTenantUser(null);
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(ROLE_STORAGE_KEY);
    setRole(null);
    setOwner(null);
    setTenantUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        role,
        owner,
        tenantUser,
        loading,
        login,
        loginTenant,
        register,
        logout,
        refreshOwner,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
