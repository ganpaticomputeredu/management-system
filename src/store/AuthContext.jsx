import { createContext, useContext, useState } from 'react';

/**
 * Demo auth - any non-empty password works for user "admin".
 * Replace with Supabase Auth (supabase.auth.signInWithPassword) later.
 */
const AuthCtx = createContext(null);
const KEY = 'gce-session';
const ADMIN = { name: 'Shailendra Gupta', username: 'admin' };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return localStorage.getItem(KEY) ? ADMIN : null;
    } catch {
      return null;
    }
  });

  const login = (username, password) => {
    if (username.trim().toLowerCase() !== 'admin' || !password) return false;
    const u = ADMIN;
    localStorage.setItem(KEY, JSON.stringify(u));
    setUser(u);
    return true;
  };

  const logout = () => {
    localStorage.removeItem(KEY);
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, login, logout }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
