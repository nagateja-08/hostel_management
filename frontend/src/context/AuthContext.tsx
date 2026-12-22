import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/endpoints';
import { TOKEN_STORAGE_KEY } from '../api/client';
import type { Owner } from '../types';

interface AuthContextValue {
  owner: Owner | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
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
  const [owner, setOwner] = useState<Owner | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshOwner = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) {
      setOwner(null);
      setLoading(false);
      return;
    }
    try {
      const me = await authApi.me();
      setOwner(me);
    } catch {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setOwner(null);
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
    setOwner(res.owner);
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
      setOwner(res.owner);
    },
    []
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setOwner(null);
  }, []);

  return (
    <AuthContext.Provider value={{ owner, loading, login, register, logout, refreshOwner }}>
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
