import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UserAccount } from '../types/fabric';
import { apiRequest, setStoredAuthToken } from '../utils/api';

interface AuthContextValue {
  user: UserAccount | null;
  loading: boolean;
  isAdmin: boolean;
  isOwner: boolean;
  login: (email: string, password: string) => Promise<void>;
  adminLogin: (email: string, password: string) => Promise<void>;
  register: (data: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    address?: string;
    city?: string;
    province?: string;
    postalCode?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  isAuthModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authModalMode: 'login' | 'register';
  setAuthModalMode: (mode: 'login' | 'register') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: UserAccount | null }>('/api/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const data = await apiRequest<{ user: UserAccount; token?: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.token) {
      setStoredAuthToken(data.token);
    }
    setUser(data.user);
    setAuthModalOpen(false);
  };

  const adminLogin = async (email: string, password: string) => {
    const data = await apiRequest<{ user: UserAccount; token?: string }>('/api/auth/owner/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.token) {
      setStoredAuthToken(data.token);
    }
    setUser(data.user);
  };

  const register = async (regData: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    address?: string;
    city?: string;
    province?: string;
    postalCode?: string;
  }) => {
    const data = await apiRequest<{ user: UserAccount; token?: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(regData),
    });
    if (data.token) {
      setStoredAuthToken(data.token);
    }
    setUser(data.user);
    setAuthModalOpen(false);
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setStoredAuthToken(null);
      setUser(null);
    }
  };

  const isAdmin = Boolean(user && (user.role === 'admin' || user.role === 'owner'));
  const isOwner = Boolean(user && user.role === 'owner');

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isOwner,
        login,
        adminLogin,
        register,
        logout,
        refreshUser,
        isAuthModalOpen,
        setAuthModalOpen,
        authModalMode,
        setAuthModalMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
