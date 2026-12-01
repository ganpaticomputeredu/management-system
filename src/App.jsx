import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './store/AuthContext';
import Layout from './components/Layout';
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

function RequireAuth({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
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
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
