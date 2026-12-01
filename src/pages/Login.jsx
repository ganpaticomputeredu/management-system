import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock, User } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { DEFAULT_INSTITUTE } from '../../shared/defaults.js';
import { Button, Field, Input } from '../components/ui';
import { Logo } from '../components/Layout';

export default function Login() {
  const { user, checking, configured, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={location.state?.from || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!password) return setError('Enter your password');
    setBusy(true);
    setError('');
    try {
      await login(username, password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(err.message);
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="animate-in w-full max-w-[400px]">
        <div className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_1px_rgba(9,30,66,0.25),0_0_1px_rgba(9,30,66,0.31)]">
          <div className="border-b border-slate-200 px-8 pb-6 pt-8">
            <Logo className="mx-auto max-w-[260px]" />
          </div>
          <form onSubmit={submit} className="space-y-4 px-8 py-7">
            <div className="pb-2">
              <h1 className="text-lg font-semibold text-slate-900">Office login</h1>
              <p className="text-sm text-slate-500">Students, fees and receipts</p>
            </div>
            {!checking && !configured && (
              <p className="rounded-md bg-[#fff7d6] px-3 py-2 text-xs text-[#a54800]">
                Login is not set up on the server yet. Add <b>ADMIN_PASSWORD</b> and <b>SESSION_SECRET</b> in Vercel → Settings → Environment Variables, then redeploy.
              </p>
            )}
            <Field label="Username">
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input className="h-10 pl-9" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
              </div>
            </Field>
            <Field label="Password" error={error}>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="h-10 pl-9"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  autoFocus
                  autoComplete="current-password"
                />
              </div>
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
        <p className="mt-5 text-center text-xs leading-relaxed text-slate-500">
          {DEFAULT_INSTITUTE.name}
          <br />
          {DEFAULT_INSTITUTE.address}
        </p>
      </div>
    </div>
  );
}
