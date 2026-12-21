import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState('donor');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
    organizationName: '',
    registrationNumber: '',
    documentNotes: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register({ ...form, role });
      showToast('Account created successfully!', 'success');
      navigate(`/${user.role}`);
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="max-w-xl w-full bg-white dark:bg-[#0e1e18] rounded-3xl border border-stone-200 dark:border-emerald-900/70 shadow-xl shadow-stone-900/5 dark:shadow-black/30 p-7 sm:p-9 animate-fade-up">
        <div className="mb-6">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
            Join the Portal
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white mt-1">
            Create Account
          </h1>
          <p className="text-sm text-stone-600 dark:text-slate-400 mt-1">
            Choose your stakeholder role. NGO registrations are reviewed by an Administrator before
            claiming food.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-stone-100 dark:bg-[#07120e] border border-stone-200/70 dark:border-emerald-900/50 mb-6">
          {[
            { id: 'donor', label: 'Donor' },
            { id: 'ngo', label: 'NGO' },
            { id: 'volunteer', label: 'Volunteer' },
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRole(r.id)}
              className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                role === r.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g., Priya Sharma"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Phone Number {role === 'ngo' ? '*' : ''}
              </label>
              <input
                type="tel"
                required={role === 'ngo'}
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                placeholder="+91 98450 00000"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                placeholder="email@domain.org"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Password * (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                placeholder="Create a password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
              />
            </div>
          </div>

          {(role === 'donor' || role === 'ngo') && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  {role === 'ngo' ? 'NGO / Shelter Name *' : 'Organization / Mess Name'}
                </label>
                <input
                  type="text"
                  required={role === 'ngo'}
                  value={form.organizationName}
                  onChange={(e) => updateField('organizationName', e.target.value)}
                  placeholder={role === 'ngo' ? 'e.g., Hope Shelter Trust' : 'e.g., Campus Mess'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Registration / FSSAI No.
                </label>
                <input
                  type="text"
                  value={form.registrationNumber}
                  onChange={(e) => updateField('registrationNumber', e.target.value)}
                  placeholder="Optional reference number"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
              Address / Service Area {role === 'ngo' ? '*' : ''}
            </label>
            <input
              type="text"
              required={role === 'ngo'}
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="e.g., Vidyanagar, Hubballi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
            />
          </div>

          {role === 'ngo' && (
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                Verification Notes / Document Details
              </label>
              <textarea
                rows={2}
                value={form.documentNotes}
                onChange={(e) => updateField('documentNotes', e.target.value)}
                placeholder="Mention trust registration, 80G details, or shelter beneficiary capacity"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 transition-all cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-stone-600 dark:text-slate-400 mt-6 text-center">
          Already registered?{' '}
          <Link
            to="/login"
            className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
