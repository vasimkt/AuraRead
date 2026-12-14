import React, { useState } from 'react';
import { BookOpen, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest, type AdminUser } from '../api/client';

interface Props {
  onSuccess: (user: AdminUser) => void;
}

export function LoginView({ onSuccess }: Props) {
  const [email, setEmail] = useState('admin@auraread.app');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{
        access_token: string;
        user: AdminUser;
      }>('/api/v1/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('auraread_admin_token', data.access_token);
      localStorage.setItem('auraread_admin_user', JSON.stringify(data.user));
      onSuccess(data.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[radial-gradient(ellipse_at_top,_#0f2b22,_#050b09)]">
      <div className="w-full max-w-md rounded-2xl border border-emerald-900/60 bg-[#0b1714]/90 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <BookOpen size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-emerald-50">AuraRead Studio</h1>
            <p className="text-xs text-emerald-400/80 font-medium">Protected Admin Publishing Portal</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200/70 mb-1.5">
              Admin Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl bg-[#07100d] border border-emerald-900/70 px-3.5 py-2.5 text-sm text-emerald-50 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200/70 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                required
                placeholder="Enter administrator password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl bg-[#07100d] border border-emerald-900/70 px-3.5 py-2.5 text-sm text-emerald-50 focus:outline-none focus:border-emerald-500"
              />
              <Lock size={15} className="absolute right-3.5 top-3 text-emerald-500/60" />
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 px-3.5 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold py-2.5 text-sm transition cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Verifying Credentials...' : 'Sign In to Admin Console'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-emerald-900/50 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-emerald-400" />
            ROLE_ADMIN RBAC Enforced
          </span>
          <button
            type="button"
            onClick={() => {
              setEmail('admin@auraread.app');
              setPassword('Admin@1234');
            }}
            className="text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
          >
            Fill Seed Admin
          </button>
        </div>
      </div>
    </div>
  );
}
