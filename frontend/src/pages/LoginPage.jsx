import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Sparkles, AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  { label: 'Donor (KLE Hostel Mess)', email: 'donor@kle.edu', role: 'Donor' },
  { label: 'Verified NGO (Akshaya)', email: 'ngo@akshaya.org', role: 'Verified NGO' },
  { label: 'Pending NGO (Seva Care)', email: 'ngo.pending@seva.org', role: 'Unverified' },
  { label: 'Volunteer (Aarav Patil)', email: 'volunteer@portal.org', role: 'Volunteer' },
  { label: 'Admin Coordinator', email: 'admin@portal.org', role: 'Admin' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`, 'success');
      navigate(`/${user.role}`);
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (demoEmail, label) => {
    setEmail(demoEmail);
    setPassword('Password@123');
    setError('');
    showToast(`Filled credentials for ${label}`, 'info', 2500);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="max-w-4xl w-full grid md:grid-cols-12 gap-6 items-stretch animate-fade-up">
        {/* Login Form */}
        <div className="md:col-span-7 bg-white dark:bg-[#0e1e18] rounded-3xl border border-stone-200 dark:border-emerald-900/70 shadow-xl shadow-stone-900/5 dark:shadow-black/30 p-7 sm:p-9 flex flex-col justify-center">
          <div className="mb-6">
            <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
              Role-Based Access
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white mt-1">
              Sign in to Portal
            </h1>
            <p className="text-sm text-stone-600 dark:text-slate-400 mt-1">
              Access your Donor, NGO, Volunteer, or Administrator workspace.
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@organization.org"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="text-xs text-stone-600 dark:text-slate-400 mt-6 text-center">
            New organization or volunteer?{' '}
            <Link
              to="/register"
              className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>

        {/* Demo Quick-Fill Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#052e23] to-[#0b3b34] text-white rounded-3xl p-6 sm:p-7 flex flex-col justify-between shadow-xl">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-emerald-200 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Quick Demo Access
            </div>
            <h2 className="font-display text-lg font-extrabold">One-Click Credential Fill</h2>
            <p className="text-xs text-emerald-100/80 leading-relaxed">
              Select any seeded role below to populate credentials (password:{' '}
              <code className="bg-black/30 px-1.5 py-0.5 rounded text-emerald-300 font-semibold">
                Password@123
              </code>
              ).
            </p>

            <div className="space-y-2 pt-1">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => quickFill(acc.email, acc.label)}
                  className="w-full text-left px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 hover:border-emerald-300/40 transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{acc.label}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200">
                      {acc.role}
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-200/75 mt-0.5">{acc.email}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/10 text-[11px] text-emerald-200/80 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>
              Unverified NGOs are restricted from claiming food until approved by an Admin.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
