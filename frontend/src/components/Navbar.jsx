import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Leaf,
  Bell,
  LogOut,
  User as UserIcon,
  CheckCheck,
  LayoutDashboard,
  Menu,
  X,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiRequest, formatDateTime } from '../lib/api';

const ROLE_LABELS = {
  donor: 'Donor',
  ngo: 'NGO Partner',
  volunteer: 'Volunteer',
  admin: 'Administrator',
};

export default function Navbar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silent background refresh failure
    }
  }, [user]);

  useEffect(() => {
    fetchNotifications();
    if (!user) return;
    const timer = setInterval(fetchNotifications, 15000);
    return () => clearInterval(timer);
  }, [user, fetchNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const markRead = async (id) => {
    try {
      await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const dashboardPath = user ? `/${user.role}` : '/login';

  return (
    <header className="sticky top-0 z-40 bg-[#faf8f4]/85 dark:bg-[#07120e]/85 backdrop-blur-xl border-b border-stone-200/80 dark:border-emerald-900/60 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-3 group shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
            <Leaf className="w-5 h-5" />
          </div>
          <div>
            <span className="font-display font-extrabold text-stone-900 dark:text-white tracking-tight text-base sm:text-lg block leading-none">
              FoodRescue
            </span>
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 tracking-widest uppercase">
              Surplus Logistics Portal
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-stone-200/50 dark:bg-emerald-950/60 border border-stone-200/70 dark:border-emerald-900/50 text-xs font-semibold">
          <Link
            to="/"
            className={`px-3.5 py-1.5 rounded-lg transition-all ${
              location.pathname === '/'
                ? 'bg-white dark:bg-[#132921] text-emerald-700 dark:text-emerald-300 shadow-sm'
                : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            Home
          </Link>
          <a
            href="/#how-it-works"
            className="px-3.5 py-1.5 rounded-lg text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white transition-colors"
          >
            Workflow
          </a>
          <a
            href="/#live-listings"
            className="px-3.5 py-1.5 rounded-lg text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white transition-colors"
          >
            Available Food
          </a>
          {user && (
            <Link
              to={dashboardPath}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition-all ${
                location.pathname === dashboardPath
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/40'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Dashboard
            </Link>
          )}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-2">
          {/* Theme Switcher */}
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Harvest Light Theme' : 'Switch to Midnight Eco Theme'}
            aria-label="Toggle Theme"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-stone-200 dark:border-emerald-900/70 bg-white dark:bg-[#0e1e18] text-stone-700 dark:text-emerald-300 hover:bg-stone-100 dark:hover:bg-emerald-950 transition-colors cursor-pointer text-xs font-semibold"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-emerald-700" />}
            <span className="hidden lg:inline">{isDark ? 'Midnight' : 'Harvest'}</span>
          </button>

          {user ? (
            <>
              {/* Notifications */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    if (!notifOpen) fetchNotifications();
                  }}
                  aria-label="Notifications"
                  className="relative p-2 rounded-xl border border-stone-200 dark:border-emerald-900/70 bg-white dark:bg-[#0e1e18] text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shadow">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0e1e18] rounded-2xl shadow-2xl border border-stone-200 dark:border-emerald-900/80 overflow-hidden z-50 animate-fade-up">
                    <div className="px-4 py-3 border-b border-stone-100 dark:border-emerald-900/60 flex items-center justify-between bg-stone-50 dark:bg-[#132921]">
                      <span className="font-bold text-xs text-stone-900 dark:text-white">
                        Notifications ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-stone-100 dark:divide-emerald-900/40">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-stone-500 dark:text-slate-400">
                          No notifications yet.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => !n.is_read && markRead(n.id)}
                            className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                              n.is_read
                                ? 'bg-white dark:bg-[#0e1e18] hover:bg-stone-50 dark:hover:bg-[#132921]/60'
                                : 'bg-emerald-50/60 dark:bg-emerald-950/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-bold text-stone-900 dark:text-white">
                                {n.title}
                              </span>
                              {!n.is_read && (
                                <span className="w-2 h-2 rounded-full bg-emerald-500 mt-1 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-stone-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                              {n.message}
                            </p>
                            <span className="text-[10px] text-stone-400 dark:text-slate-500 mt-1 block">
                              {formatDateTime(n.created_at)}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile */}
              <Link
                to="/profile"
                className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-emerald-900/70 bg-white dark:bg-[#0e1e18] hover:bg-stone-50 dark:hover:bg-[#132921] transition-colors"
              >
                <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <UserIcon className="w-3.5 h-3.5" />
                </div>
                <div className="text-left leading-tight">
                  <div className="text-xs font-bold text-stone-900 dark:text-white max-w-[110px] truncate">
                    {user.name}
                  </div>
                  <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {ROLE_LABELS[user.role] || user.role}
                  </div>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-stone-700 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 hover:text-rose-700 dark:hover:text-rose-300 border border-stone-200 dark:border-emerald-900/70 bg-white dark:bg-[#0e1e18] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-stone-700 dark:text-slate-200 hover:bg-stone-200/60 dark:hover:bg-emerald-950 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition-all"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl border border-stone-200 dark:border-emerald-900 text-stone-600 dark:text-slate-300"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0e1e18] px-4 py-3 space-y-2">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="block px-3 py-2 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200"
          >
            Home
          </Link>
          {user ? (
            <>
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950"
              >
                Open {ROLE_LABELS[user.role]} Dashboard
              </Link>
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200"
              >
                Profile ({user.name})
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400"
              >
                Logout
              </button>
            </>
          ) : (
            <div className="flex gap-2 pt-1">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-3 py-2 rounded-xl text-xs font-bold border border-stone-200 dark:border-emerald-800 text-stone-700 dark:text-slate-200"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
