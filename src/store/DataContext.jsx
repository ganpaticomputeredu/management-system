import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import seedCourses from '../data/courses.json';
import seedStudents from '../data/students.json';
import seedPayments from '../data/payments.json';
import seedInstitute from '../data/institute.json';
import { feeSummary } from '../lib/fees';

/**
 * Data layer.
 * Today: starts from /src/data/*.json (real course list, no students yet) and is kept in
 * localStorage so changes survive a refresh.
 * Later: swap the bodies of these actions for Neon (Postgres) API calls — the pages only use
 * the values and actions exposed by useData(), so nothing else needs to change.
 */
// v2: bumped so browsers that still hold the old demo data start clean.
const STORAGE_KEY = 'gce-data-v2';
const DataContext = createContext(null);

const seed = () => ({
  institute: seedInstitute,
  courses: seedCourses,
  students: seedStudents,
  payments: seedPayments,
});

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return seed();
}

export function DataProvider({ children }) {
  const [data, setData] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }, [data]);

  const nextStudentId = () => {
    const max = data.students.reduce((m, s) => Math.max(m, parseInt(s.id.replace(/\D/g, ''), 10) || 0), 1000);
    return `GCE${max + 1}`;
  };

  const addStudent = useCallback((student) => {
    const id = nextStudentId();
    setData((d) => ({ ...d, students: [...d.students, { ...student, id }] }));
    return id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.students]);

  const updateStudent = useCallback((id, patch) => {
    setData((d) => ({ ...d, students: d.students.map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
  }, []);

  const deleteStudent = useCallback((id) => {
    setData((d) => ({
      ...d,
      students: d.students.filter((s) => s.id !== id),
      payments: d.payments.filter((p) => p.studentId !== id),
    }));
  }, []);

  const addPayment = useCallback((payment) => {
    const n = data.payments.reduce((m, p) => Math.max(m, parseInt(p.id.replace(/\D/g, ''), 10) || 0), 0) + 1;
    const record = {
      id: `P${String(n).padStart(4, '0')}`,
      receiptNo: `${data.institute.receiptPrefix}${String(n).padStart(4, '0')}`,
      ...payment,
    };
    setData((d) => ({ ...d, payments: [...d.payments, record] }));
    return record;
  }, [data.payments, data.institute.receiptPrefix]);

  const deletePayment = useCallback((id) => {
    setData((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== id) }));
  }, []);

  const saveCourse = useCallback((course) => {
    setData((d) => {
      const exists = d.courses.some((c) => c.id === course.id);
      return { ...d, courses: exists ? d.courses.map((c) => (c.id === course.id ? course : c)) : [...d.courses, course] };
    });
  }, []);

  const updateInstitute = useCallback((patch) => {
    setData((d) => ({ ...d, institute: { ...d.institute, ...patch } }));
  }, []);

  const resetDemo = useCallback(() => setData(seed()), []);

  // Derived data used across pages
  const courseById = useMemo(() => Object.fromEntries(data.courses.map((c) => [c.id, c])), [data.courses]);
  const studentById = useMemo(() => Object.fromEntries(data.students.map((s) => [s.id, s])), [data.students]);
  const summaries = useMemo(
    () => Object.fromEntries(data.students.map((s) => [s.id, feeSummary(s, data.payments)])),
    [data.students, data.payments],
  );

  const value = {
    ...data,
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
    resetDemo,
    exportData: () => data,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export const useData = () => useContext(DataContext);
