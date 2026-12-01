import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, User, IndianRupee, Users, BellRing } from 'lucide-react';
import { useAuth } from '../store/AuthContext';
import { Button, Field, Input } from '../components/ui';
import { Logo } from '../components/Layout';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (user) return <Navigate to="/" replace />;

  const submit = (e) => {
    e.preventDefault();
    if (login(username, password)) navigate('/');
    else setError('Invalid username or password');
  };

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-ink-900 p-12 lg:flex lg:flex-col">
        <div className="absolute -right-32 -top-32 size-96 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-20 size-96 rounded-full bg-brand-500/10 blur-3xl" />
        <Logo dark />
        <div className="relative mt-auto max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">Students, fees and dues — all in one place.</h2>
          <p className="mt-4 text-slate-400">Record full or part payments, track every installment, print receipts and send WhatsApp reminders in a click.</p>
          <ul className="mt-8 space-y-3">
            {[
              [Users, 'Student admissions & records'],
              [IndianRupee, 'Installment-wise fee tracking'],
              [BellRing, 'Overdue alerts & reminders'],
            ].map(([Icon, t]) => (
              <li key={t} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="grid size-8 place-items-center rounded-lg bg-white/5 text-brand-400">
                  <Icon className="size-4" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative mt-12 text-xs text-slate-500">© {new Date().getFullYear()} Ganpati Computer Education Center, Beawar</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm text-slate-500">Welcome back. Enter your details to continue.</p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            <Field label="Username">
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input className="h-11 pl-9" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
              </div>
            </Field>
            <Field label="Password" error={error}>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="h-11 pl-9"
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  autoFocus
                  autoComplete="current-password"
                  placeholder="••••••••"
                />
              </div>
            </Field>
            <Button type="submit" size="lg" className="w-full">
              Sign in
            </Button>
          </form>
          <p className="mt-6 rounded-lg bg-slate-100 px-3 py-2 text-center text-xs text-slate-500">Demo: username <b>admin</b>, any password</p>
        </div>
      </div>
    </div>
  );
}
