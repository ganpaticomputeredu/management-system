import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_INSTITUTE } from '../../shared/defaults.js';
import { feeSummary } from '../lib/fees';
import { api } from '../lib/api';
import { useAuth } from './AuthContext';

/**
 * Data layer — everything is stored in the Neon (Postgres) database through /api/*.
 * Pages only use the values and async actions exposed by useData().
 */
const DataContext = createContext(null);
const EMPTY = { institute: DEFAULT_INSTITUTE, courses: [], students: [], payments: [] };

/** Data saved in this browser by the earlier (pre-database) version of the app, if any. */
export const LEGACY_KEY = 'gce-data-v2';
export function readLegacyData() {
  try {
    const d = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
    return d && Array.isArray(d.students) && d.students.length ? d : null;
  } catch {
    return null;
  }
}

export function DataProvider({ children }) {
  const { user, sessionExpired } = useAuth();
  const [data, setData] = useState(EMPTY);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [error, setError] = useState('');

  // Wrap API calls so an expired session sends the user back to the login page
  const call = useCallback(
    async (...args) => {
      try {
        return await api(...args);
      } catch (e) {
        if (e.status === 401) sessionExpired();
        throw e;
      }
    },
    [sessionExpired],
  );

  const reload = useCallback(async () => {
    setStatus((s) => (s === 'ready' ? 'ready' : 'loading'));
    try {
      setData(await call('data'));
      setStatus('ready');
      setError('');
    } catch (e) {
      setError(e.message);
      setStatus('error');
    }
  }, [call]);

  useEffect(() => {
    if (user) reload();
    else {
      setData(EMPTY);
      setStatus('idle');
    }
  }, [user, reload]);

  /* ---------- Actions (all async; they throw with a readable message on failure) ---------- */
  const addStudent = useCallback(async (student) => {
    const saved = await call('students', { method: 'POST', body: student });
    setData((d) => ({ ...d, students: [...d.students, saved] }));
    return saved.id;
  }, [call]);

  const updateStudent = useCallback(async (id, patch) => {
    const saved = await call(`students?id=${encodeURIComponent(id)}`, { method: 'PUT', body: patch });
    setData((d) => ({ ...d, students: d.students.map((s) => (s.id === id ? saved : s)) }));
    return saved;
  }, [call]);

  const deleteStudent = useCallback(async (id) => {
    await call(`students?id=${encodeURIComponent(id)}`, { method: 'DELETE', body: {} });
    setData((d) => ({ ...d, students: d.students.filter((s) => s.id !== id), payments: d.payments.filter((p) => p.studentId !== id) }));
  }, [call]);

  const addPayment = useCallback(async (payment) => {
    const saved = await call('payments', { method: 'POST', body: payment });
    setData((d) => ({ ...d, payments: [...d.payments, saved] }));
    return saved;
  }, [call]);

  const deletePayment = useCallback(async (id) => {
    await call(`payments?id=${encodeURIComponent(id)}`, { method: 'DELETE', body: {} });
    setData((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== id) }));
  }, [call]);

  const saveCourse = useCallback(async (course) => {
    const saved = await call('courses', { method: 'PUT', body: course });
    setData((d) => {
      const exists = d.courses.some((c) => c.id === saved.id);
      return { ...d, courses: exists ? d.courses.map((c) => (c.id === saved.id ? saved : c)) : [...d.courses, saved] };
    });
    return saved;
  }, [call]);

  const updateInstitute = useCallback(async (patch) => {
    const saved = await call('institute', { method: 'PUT', body: patch });
    setData((d) => ({ ...d, institute: saved }));
    return saved;
  }, [call]);

  /** mode: undefined (empty database only) | 'replace' (restore backup) | 'merge' (add records) */
  const importData = useCallback(async (payload, { mode } = {}) => {
    const r = await call('import', { method: 'POST', body: { data: payload, mode } });
    await reload();
    return r;
  }, [call, reload]);

  /* ---------- Derived data ---------- */
  const courseById = useMemo(() => Object.fromEntries(data.courses.map((c) => [c.id, c])), [data.courses]);
  const studentById = useMemo(() => Object.fromEntries(data.students.map((s) => [s.id, s])), [data.students]);
  const summaries = useMemo(() => Object.fromEntries(data.students.map((s) => [s.id, feeSummary(s, data.payments)])), [data.students, data.payments]);

  const value = {
    ...data,
    status,
    error,
    reload,
    courseById,
    studentById,
    summaries,
    addStudent,
    updateStudent,
    deleteStudent,
    addPayment,
    deletePayment,
    saveCourse,
    updateInstitute,
    importData,
    exportData: () => data,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
