import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

/**
 * Real login backed by /api/session (signed, HttpOnly cookie).
 * The password is checked on the server against ADMIN_PASSWORD.
 */
const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState(true);

  useEffect(() => {
    api('session')
      .then((r) => {
        setUser(r.user);
        setConfigured(r.configured);
      })
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  const login = useCallback(async (username, password) => {
    const r = await api('session', { method: 'POST', body: { username, password } });
    setUser(r.user);
    return r.user;
  }, []);

  const logout = useCallback(async () => {
    await api('session', { method: 'DELETE', body: {} }).catch(() => {});
    setUser(null);
  }, []);

  // Called when any API request says the session has expired
  const sessionExpired = useCallback(() => setUser(null), []);

  return <AuthCtx.Provider value={{ user, checking, configured, login, logout, sessionExpired }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
