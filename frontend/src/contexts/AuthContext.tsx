import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { AuthUser } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  registerCompany: (payload: {
    companyName: string;
    adminName: string;
    email: string;
    phone: string;
    password: string;
    industry?: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const USER_CACHE_KEY = 'callflow_user_cache';

function getCachedUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(USER_CACHE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => getCachedUser());
  const [loading, setLoading] = useState(() => !getCachedUser() && Boolean(localStorage.getItem('callflow_access_token')));

  const saveUser = (u: AuthUser | null) => {
    setUser(u);
    if (u) {
      sessionStorage.setItem(USER_CACHE_KEY, JSON.stringify(u));
    } else {
      sessionStorage.removeItem(USER_CACHE_KEY);
    }
  };

  const refreshUser = async () => {
    const token = localStorage.getItem('callflow_access_token');
    if (!token) {
      saveUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      saveUser(data.data);
    } catch {
      localStorage.removeItem('callflow_access_token');
      localStorage.removeItem('callflow_refresh_token');
      saveUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('callflow_access_token', data.data.accessToken);
    localStorage.setItem('callflow_refresh_token', data.data.refreshToken);
    saveUser(data.data.user);
    return data.data.user as AuthUser;
  };

  const registerCompany = async (payload: {
    companyName: string;
    adminName: string;
    email: string;
    phone: string;
    password: string;
    industry?: string;
  }) => {
    const { data } = await api.post('/auth/register-company', payload);
    localStorage.setItem('callflow_access_token', data.data.accessToken);
    localStorage.setItem('callflow_refresh_token', data.data.refreshToken);
    saveUser(data.data.user);
    return data.data.user as AuthUser;
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem('callflow_refresh_token');
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('callflow_access_token');
      localStorage.removeItem('callflow_refresh_token');
      saveUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, registerCompany, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
