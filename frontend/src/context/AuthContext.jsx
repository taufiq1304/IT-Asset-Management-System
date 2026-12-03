import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setTokens } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    try {
      await api.get('/auth/csrf');
      const res = await api.post('/auth/refresh');
      const data = res.data?.data;
      setTokens({ access: data.accessToken, csrf: data.csrfToken });
      setUser(data.user);
    } catch {
      setTokens({ access: null, csrf: null });
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const data = res.data?.data;
    setTokens({ access: data.accessToken, csrf: data.csrfToken });
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setTokens({ access: null, csrf: null });
      setUser(null);
    }
  };

  const reloadUser = async () => {
    const res = await api.get('/auth/me');
    setUser(res.data?.data);
    return res.data?.data;
  };

  const hasPermission = useCallback((code) => {
    if (!code) return true;
    return Boolean(user?.permissions?.includes(code));
  }, [user]);

  const hasAnyPermission = useCallback((...codes) => {
    if (!codes.length) return true;
    return codes.some((c) => user?.permissions?.includes(c));
  }, [user]);

  const roleName = user?.role?.name || '';

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        reloadUser,
        hasPermission,
        hasAnyPermission,
        roleName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
