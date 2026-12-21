import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  MapPin,
  Package,
  ShieldCheck,
  Truck,
  Utensils,
  Users,
  HeartHandshake,
  CheckCircle2,
  Sparkles,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import StatusBadge from '../components/StatusBadge';
import PickupMap from '../components/PickupMap';
import UrgencyBar from '../components/UrgencyBar';

export default function HomePage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [apiOffline, setApiOffline] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsData, listingsData, catData] = await Promise.all([
          apiRequest('/public/stats'),
          apiRequest('/public/listings'),
          apiRequest('/public/categories'),
        ]);
        if (active) {
          setStats(statsData);
          setListings(listingsData);
          setCategories(catData);
          setApiOffline(false);
        }
      } catch {
        if (active) setApiOffline(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      const catOk = selectedCategory === 'All' || item.category_name === selectedCategory;
      const q = searchTerm.trim().toLowerCase();
      const searchOk =
        !q ||
        item.food_name.toLowerCase().includes(q) ||
        item.pickup_location.toLowerCase().includes(q) ||
        item.donor_display_name.toLowerCase().includes(q);
      return catOk && searchOk;
    });
  }, [listings, selectedCategory, searchTerm]);

  const primaryCta = user ? `/${user.role}` : '/register';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#052e23] via-[#064e3b] to-[#0f3d3e] text-white">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute inset-0 opacity-[0.07] bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:22px_22px]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6 animate-fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-emerald-300/25 text-emerald-200 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                UN SDG 2 Zero Hunger &amp; SDG 12 Responsible Consumption
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
                Rescue surplus food.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-200">
                  Share it where it matters.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-emerald-100/85 max-w-2xl leading-relaxed">
                A real-time coordination network linking campus messes, restaurants, and events with
                verified NGOs and dispatch volunteers—turning edible surplus into timely community
                meals.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to={primaryCta}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-400 text-emerald-950 font-bold text-sm hover:bg-emerald-300 hover:-translate-y-0.5 transition-all shadow-xl shadow-emerald-950/30"
                >
                  {user ? 'Open My Dashboard' : 'Join Recovery Network'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#live-listings"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-semibold text-sm backdrop-blur-sm transition-all"
                >
                  Explore Live Listings
                </a>
              </div>
            </div>

            {/* Role Snapshot Card */}
            <div className="lg:col-span-5">
              <div className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-6 shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-widest text-emerald-300 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Coordinated Ecosystem
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200">
                    4 Roles
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      title: 'Food Donors',
                      desc: 'Publish quantity, prep time, safety notes & map pin.',
                      icon: Utensils,
                      accent: 'text-amber-300 bg-amber-400/15',
                    },
                    {
                      title: 'Verified NGOs',
                      desc: 'Filter surplus meals, claim atomically, confirm receipt.',
                      icon: HeartHandshake,
                      accent: 'text-emerald-300 bg-emerald-400/15',
                    },
                    {
                      title: 'Volunteers',
                      desc: 'Accept pickup routes and log live transit status.',
                      icon: Truck,
                      accent: 'text-sky-300 bg-sky-400/15',
                    },
                    {
                      title: 'Administrators',
                      desc: 'Approve NGOs, dispatch volunteers, track impact.',
                      icon: ShieldCheck,
                      accent: 'text-teal-300 bg-teal-400/15',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="p-4 rounded-2xl bg-black/20 border border-white/10 hover:border-emerald-400/40 transition-colors space-y-2"
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${item.accent}`}>
                        <item.icon className="w-4 h-4" />
                      </div>
                      <div className="font-bold text-sm text-white">{item.title}</div>
                      <p className="text-xs text-emerald-100/75 leading-relaxed">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Impact Counters */}
      <section className="relative z-10 -mt-8 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8">
        {apiOffline && (
          <div className="mb-4 px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-medium shadow-sm">
            Backend API / MySQL database is offline. Start the backend server to load live impact
            counters and listings.
          </div>
        )}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: 'Portions Delivered',
              value: stats ? stats.totalQuantityDelivered : '—',
              sub: stats ? `${stats.totalQuantityListed} units listed` : 'Verified records',
              icon: Package,
              color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950',
            },
            {
              label: 'Available Now',
              value: stats ? stats.availableListings : '—',
              sub: 'Ready for NGO claim',
              icon: Utensils,
              color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950',
            },
            {
              label: 'Verified NGOs',
              value: stats ? stats.verifiedNgos : '—',
              sub: 'Approved recipient trusts',
              icon: ShieldCheck,
              color: 'text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950',
            },
            {
              label: 'Completed Pickups',
              value: stats ? stats.completedPickups : '—',
              sub: stats ? `${stats.totalVolunteers} active volunteers` : 'End-to-end tracked',
              icon: Users,
              color: 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-5 rounded-2xl border border-stone-200/90 dark:border-emerald-900/70 bg-white dark:bg-[#0e1e18] shadow-lg shadow-stone-900/5 dark:shadow-black/30 flex items-start gap-4 hover:-translate-y-0.5 transition-transform"
            >
              <div className={`p-3 rounded-xl shrink-0 ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white tabular-nums">
                  {stat.value}
                </div>
                <div className="text-xs font-bold text-stone-700 dark:text-slate-200 mt-0.5">
                  {stat.label}
                </div>
                <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5">
                  {stat.sub}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
              Traceable Recovery Pipeline
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white mt-2">
              How Surplus Food Recovery Works
            </h2>
            <p className="text-sm text-stone-600 dark:text-slate-400 mt-2">
              Strict status transitions and transactional locking keep every food rescue safe,
              accountable, and conflict-free.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                title: 'Donor Posts Food',
                desc: 'Publish food category, quantity, prep timestamp, best-before deadline, and pickup map pin.',
              },
              {
                step: '02',
                title: 'Verified NGO Claims',
                desc: 'Admin-approved NGOs filter nearby food and claim atomically with zero duplicate reservations.',
              },
              {
                step: '03',
                title: 'Volunteer Assigned',
                desc: 'Coordinators dispatch an available volunteer with contact details and safety notes.',
              },
              {
                step: '04',
                title: 'Pickup & Receipt',
                desc: 'Volunteer logs Picked Up & Delivered; NGO confirms final receipt to close the loop.',
              },
            ].map((card) => (
              <div
                key={card.step}
                className="group bg-white dark:bg-[#0e1e18] rounded-2xl p-6 border border-stone-200 dark:border-emerald-900/70 shadow-sm hover:shadow-xl hover:border-emerald-300 dark:hover:border-emerald-700 transition-all"
              >
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-display font-extrabold text-sm flex items-center justify-center mb-4 shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
                  {card.step}
                </div>
                <h3 className="font-bold text-stone-900 dark:text-white text-base">{card.title}</h3>
                <p className="text-xs text-stone-600 dark:text-slate-400 mt-2 leading-relaxed">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Available Listings + Map */}
      <section
        id="live-listings"
        className="py-16 bg-white/80 dark:bg-[#0a1813] border-t border-stone-200/80 dark:border-emerald-900/60"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                Real-Time Availability
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white mt-1">
                Available Surplus Food
              </h2>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search food or pickup area..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-emerald-900 bg-white dark:bg-[#0e1e18] text-xs text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {['All', ...categories.map((c) => c.name)].map((catName) => (
              <button
                key={catName}
                type="button"
                onClick={() => setSelectedCategory(catName)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  selectedCategory === catName
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                    : 'bg-stone-100 dark:bg-[#132921] text-stone-600 dark:text-slate-300 hover:bg-stone-200 dark:hover:bg-emerald-900/50'
                }`}
              >
                {catName}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              {loading ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-56 rounded-2xl border border-stone-200 dark:border-emerald-900/60 bg-stone-100/70 dark:bg-[#0e1e18] animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredListings.length === 0 ? (
                <div className="p-12 text-center text-sm text-stone-500 dark:text-slate-400 border border-dashed border-stone-300 dark:border-emerald-900 rounded-2xl bg-white dark:bg-[#0e1e18]">
                  No active surplus listings match this filter right now.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {filteredListings.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-stone-200 dark:border-emerald-900/70 bg-white dark:bg-[#0e1e18] p-5 shadow-sm hover:shadow-lg hover:border-emerald-300 dark:hover:border-emerald-700 transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/90 px-2.5 py-0.5 rounded-md">
                            {item.category_name}
                          </span>
                          <StatusBadge status={item.status} />
                        </div>

                        <div>
                          <h3 className="font-bold text-stone-900 dark:text-white text-base leading-snug">
                            {item.food_name}
                          </h3>
                          <div className="text-xs text-stone-500 dark:text-slate-400 mt-1">
                            by{' '}
                            <span className="font-semibold text-stone-700 dark:text-slate-200">
                              {item.donor_display_name}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2 text-xs text-stone-600 dark:text-slate-300">
                          <div className="flex items-center gap-2">
                            <Package className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="font-bold text-stone-900 dark:text-white tabular-nums">
                              {item.quantity} {item.unit}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-stone-400 dark:text-slate-500 shrink-0" />
                            <span className="truncate">{item.pickup_location}</span>
                          </div>
                        </div>

                        <UrgencyBar
                          preparedAt={item.prepared_at}
                          deadline={item.collection_deadline}
                        />
                      </div>

                      <Link
                        to={user?.role === 'ngo' ? '/ngo' : '/login'}
                        className="w-full text-center py-2.5 rounded-xl bg-stone-900 dark:bg-emerald-600 hover:bg-emerald-700 dark:hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                      >
                        {user?.role === 'ngo' ? 'Open in NGO Dashboard' : 'Sign in to Claim'}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-3 lg:sticky lg:top-20">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-stone-900 dark:text-white text-sm">
                  Live Pickup Map
                </h3>
                <span className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                  OpenStreetMap • {filteredListings.length} pins
                </span>
              </div>
              <PickupMap listings={filteredListings} height="440px" />
              <p className="text-xs text-stone-500 dark:text-slate-400 leading-relaxed">
                Donor contact details remain privacy-protected until a verified NGO claims the
                listing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-[#052e23] text-emerald-100/80 border-t border-emerald-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid sm:grid-cols-3 gap-8 text-xs">
          <div className="space-y-2">
            <div className="font-display font-bold text-white text-sm">
              FoodRescue • Surplus Food Recovery Portal
            </div>
            <p className="text-emerald-200/70 leading-relaxed">
              Three-Tier Monolithic Web Application built with React, Tailwind CSS, Node.js,
              Express, and MySQL.
            </p>
          </div>
          <div className="space-y-2">
            <div className="font-display font-bold text-white text-sm">UN SDG Alignment</div>
            <ul className="space-y-1.5 text-emerald-200/75">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                SDG 2: Zero Hunger
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                SDG 12: Responsible Consumption &amp; Production
              </li>
            </ul>
          </div>
          <div className="space-y-2">
            <div className="font-display font-bold text-white text-sm">Quick Links</div>
            <div className="flex flex-col gap-1.5 text-emerald-200/75">
              <Link to="/login" className="hover:text-white">
                Sign In
              </Link>
              <Link to="/register" className="hover:text-white">
                Create Account
              </Link>
              <a href="#how-it-works" className="hover:text-white">
                Recovery Workflow
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
