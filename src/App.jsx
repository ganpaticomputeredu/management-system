import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { useAuth } from './store/AuthContext';
import { useData } from './store/DataContext';
import Layout from './components/Layout';
import { Button } from './components/ui';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import StudentDetail from './pages/StudentDetail';
import Fees from './pages/Fees';
import Dues from './pages/Dues';
import Courses from './pages/Courses';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Receipt from './pages/Receipt';
import Enquiries from './pages/Enquiries';
import Notifications from './pages/Notifications';

function Splash({ text }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-5 bg-slate-50">
      <img src="/logo.png" alt="" className="anim-fade w-48 opacity-90" />
      <div className="h-1 w-40 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full w-1/3 animate-[gce-slide_1.1s_ease-in-out_infinite] rounded-full bg-brand-600" />
      </div>
      <p className="text-sm text-slate-500">{text}</p>
    </div>
  );
}

function LoadError() {
  const { error, reload } = useData();
  return (
    <div className="flex min-h-full items-center justify-center bg-slate-50 px-4">
      <div className="max-w-sm rounded-xl border border-slate-200 bg-white p-6 text-center">
        <p className="font-semibold text-slate-900">Could not load data</p>
        <p className="mt-1 text-sm text-slate-500">{error}</p>
        <Button icon={RefreshCw} className="mt-4" onClick={reload}>
          Try again
        </Button>
      </div>
    </div>
  );
}

/** Gate: session check → login → load data from the database → app */
function RequireAuth({ children }) {
  const { user, checking } = useAuth();
  const { status } = useData();
  const location = useLocation();
  if (checking) return <Splash text="Opening GCE Office…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (status === 'error') return <LoadError />;
  if (status !== 'ready') return <Splash text="Loading students and fees…" />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/receipt/:id" element={<RequireAuth><Receipt /></RequireAuth>} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<Dashboard />} />
        <Route path="students" element={<Students />} />
        <Route path="students/:id" element={<StudentDetail />} />
        <Route path="fees" element={<Fees />} />
        <Route path="dues" element={<Dues />} />
        <Route path="courses" element={<Courses />} />
        <Route path="reports" element={<Reports />} />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
