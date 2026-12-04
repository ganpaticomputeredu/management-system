import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

/**
 * In-app notifications (fee dues + enquiry follow-ups). The server creates each one once;
 * here we load them on sign-in, every 5 minutes and when the app comes back to the front.
 */
const Ctx = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const r = await api('notifications');
      setItems(r.notifications);
    } catch {
      /* offline or signed out — keep what we have */
    }
  }, []);

  useEffect(() => {
    if (!user) return setItems([]);
    refresh();
    const t = setInterval(refresh, 5 * 60 * 1000);
    const onVis = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [user, refresh]);

  const markRead = useCallback(async (ids) => {
    setItems((list) => list.map((n) => (ids === 'all' || ids.includes(n.id) ? { ...n, read: true } : n)));
    try {
      await api('notifications', { method: 'POST', body: { read: ids } });
    } catch {
      /* ignore */
    }
  }, []);

  const unread = items.filter((n) => !n.read).length;
  return <Ctx.Provider value={{ items, unread, refresh, markRead }}>{children}</Ctx.Provider>;
}

export const useNotifications = () => useContext(Ctx);
