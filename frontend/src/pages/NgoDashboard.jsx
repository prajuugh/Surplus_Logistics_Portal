import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  MapPin,
  Package,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Flag,
  Phone,
  Map as MapIcon,
  List as ListIcon,
  HeartHandshake,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatDateTime, getTimeRemaining } from '../lib/api';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';
import PickupMap from '../components/PickupMap';
import UrgencyBar from '../components/UrgencyBar';

export default function NgoDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [tab, setTab] = useState('browse');
  const [viewMode, setViewMode] = useState('split');
  const [listings, setListings] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    categoryId: '',
    location: '',
    minQuantity: '',
  });

  const [claimTarget, setClaimTarget] = useState(null);
  const [claimNotes, setClaimNotes] = useState('');
  const [claiming, setClaiming] = useState(false);

  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');

  const isVerified = user?.verification_status === 'verified';

  const fetchAll = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (filters.search) qs.set('search', filters.search);
      if (filters.categoryId) qs.set('categoryId', filters.categoryId);
      if (filters.location) qs.set('location', filters.location);
      if (filters.minQuantity) qs.set('minQuantity', filters.minQuantity);

      const [listingsData, claimsData, catsData] = await Promise.all([
        apiRequest(`/listings?${qs.toString()}`),
        apiRequest('/claims/my'),
        apiRequest('/public/categories'),
      ]);

      setListings(listingsData);
      setMyClaims(claimsData);
      setCategories(catsData);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleClaim = async (e) => {
    e.preventDefault();
    if (!claimTarget) return;
    setClaiming(true);
    try {
      const res = await apiRequest('/claims', {
        method: 'POST',
        body: JSON.stringify({
          listingId: claimTarget.id,
          notes: claimNotes,
        }),
      });
      showToast(res.message, 'success');
      setClaimTarget(null);
      setClaimNotes('');
      await fetchAll();
      setTab('claims');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setClaiming(false);
    }
  };

  const handleConfirmDelivery = async (claimId) => {
    try {
      await apiRequest(`/claims/${claimId}/confirm-delivery`, { method: 'POST' });
      showToast('Delivery receipt confirmed and donation closed!', 'success');
      await fetchAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    try {
      await apiRequest(`/listings/${reportTarget.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason }),
      });
      showToast('Issue report submitted for administrator review.', 'info');
      setReportTarget(null);
      setReportReason('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#052e23] via-[#064e3b] to-[#0f3d3e] text-white p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              NGO Partner Workspace
            </span>
            <StatusBadge status={user?.verification_status || 'pending'} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
            {user?.organization_name || 'NGO'} Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/80">
            Discover available surplus food, claim eligible listings atomically, and confirm
            delivery receipt.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3">
          <HeartHandshake className="w-6 h-6 text-emerald-300" />
          <div className="text-xs">
            <div className="font-bold text-white tabular-nums">{myClaims.length} Total Claims</div>
            <div className="text-emerald-200/80">{listings.length} Available Now</div>
          </div>
        </div>
      </div>

      {/* Verification Status Banner */}
      {!isVerified ? (
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-bold text-sm">
              Organization Verification: {user?.verification_status || 'pending'}
            </div>
            <p>
              You can browse listings, but <strong>claiming food is disabled</strong> until an
              Administrator verifies your NGO registration.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200 font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          Verified NGO Partner — authorized to reserve available surplus food listings.
        </div>
      )}

      {/* Tabs & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-stone-200/70 dark:bg-[#0e1e18] border border-stone-200 dark:border-emerald-900/60">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              tab === 'browse'
                ? 'bg-white dark:bg-emerald-600 text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-slate-400'
            }`}
          >
            Available Food ({listings.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('claims')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              tab === 'claims'
                ? 'bg-white dark:bg-emerald-600 text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-slate-400'
            }`}
          >
            My Claims &amp; Deliveries ({myClaims.length})
          </button>
        </div>

        {tab === 'browse' && (
          <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-[#0e1e18] border border-stone-200 dark:border-emerald-900/60 gap-1">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-stone-900 dark:bg-emerald-600 text-white'
                  : 'text-stone-600 dark:text-slate-400'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              Split Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-stone-900 dark:bg-emerald-600 text-white'
                  : 'text-stone-600 dark:text-slate-400'
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" />
              List Only
            </button>
          </div>
        )}
      </div>

      {tab === 'browse' ? (
        <div className="space-y-5">
          {/* Search & Filters */}
          <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-sm">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder="Search food name or notes..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
              />
            </div>

            <select
              value={filters.categoryId}
              onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={filters.location}
              onChange={(e) => setFilters({ ...filters, location: e.target.value })}
              placeholder="Filter by area / address..."
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
            />

            <input
              type="number"
              min="0"
              value={filters.minQuantity}
              onChange={(e) => setFilters({ ...filters, minQuantity: e.target.value })}
              placeholder="Min quantity (e.g. 20)"
              className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
            />
          </div>

          <div className={viewMode === 'split' ? 'grid lg:grid-cols-12 gap-6 items-start' : ''}>
            <div className={viewMode === 'split' ? 'lg:col-span-7' : ''}>
              {loading ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-56 rounded-2xl bg-stone-200/60 dark:bg-[#0e1e18] animate-pulse"
                    />
                  ))}
                </div>
              ) : listings.length === 0 ? (
                <div className="bg-white dark:bg-[#0e1e18] rounded-3xl border border-dashed border-stone-300 dark:border-emerald-900 p-12 text-center text-sm text-stone-500 dark:text-slate-400">
                  No available food listings match your current filters.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {listings.map((item) => {
                    const rem = getTimeRemaining(item.collection_deadline);
                    return (
                      <div
                        key={item.id}
                        className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 shadow-sm hover:shadow-lg hover:border-emerald-300 dark:hover:border-emerald-700 transition-all flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-md">
                              {item.category_name}
                            </span>
                            <StatusBadge status={item.status} />
                          </div>

                          <div>
                            <h3 className="font-bold text-stone-900 dark:text-white text-base">
                              {item.food_name}
                            </h3>
                            <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                              Donor:{' '}
                              <strong className="text-stone-700 dark:text-slate-200">
                                {item.donor_display_name}
                              </strong>
                            </div>
                          </div>

                          <div className="space-y-1.5 text-xs text-stone-600 dark:text-slate-300">
                            <div className="flex items-center gap-1.5">
                              <Package className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span className="font-bold text-stone-900 dark:text-white tabular-nums">
                                {item.quantity} {item.unit}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                              <span>{item.pickup_location}</span>
                            </div>
                          </div>

                          <UrgencyBar
                            preparedAt={item.prepared_at}
                            deadline={item.collection_deadline}
                          />

                          {item.storage_notes && (
                            <div className="text-[11px] bg-stone-50 dark:bg-[#07120e] border border-stone-100 dark:border-emerald-950 rounded-xl p-2.5 text-stone-600 dark:text-slate-300">
                              <strong>Storage:</strong> {item.storage_notes}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-stone-100 dark:border-emerald-900/50">
                          <button
                            type="button"
                            disabled={!isVerified || rem.expired}
                            onClick={() => {
                              setClaimTarget(item);
                              setClaimNotes('');
                            }}
                            className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-200 dark:disabled:bg-emerald-950/60 disabled:text-stone-500 dark:disabled:text-slate-500 text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            {isVerified ? 'Claim Food' : 'Verification Required'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReportTarget(item);
                              setReportReason('');
                            }}
                            title="Report Listing"
                            className="p-2.5 rounded-xl border border-stone-200 dark:border-emerald-800 text-stone-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {viewMode === 'split' && (
              <div className="lg:col-span-5 lg:sticky lg:top-20">
                <PickupMap
                  listings={listings}
                  height="480px"
                  onSelectListing={(item) => isVerified && setClaimTarget(item)}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {myClaims.length === 0 ? (
            <div className="bg-white dark:bg-[#0e1e18] rounded-3xl border border-dashed border-stone-300 dark:border-emerald-900 p-12 text-center text-sm text-stone-500 dark:text-slate-400">
              You have not claimed any food listings yet.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">
              {myClaims.map((claim) => (
                <div
                  key={claim.claim_id}
                  className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-md">
                        {claim.category_name}
                      </span>
                      <h3 className="font-bold text-stone-900 dark:text-white text-base mt-1.5">
                        {claim.food_name}
                      </h3>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        Claimed {formatDateTime(claim.claim_time)}
                      </div>
                    </div>
                    <StatusBadge status={claim.listing_status} />
                  </div>

                  <WorkflowStepper status={claim.listing_status} />

                  <div className="bg-stone-50 dark:bg-[#07120e] rounded-xl p-3.5 text-xs space-y-1.5 text-stone-700 dark:text-slate-300 border border-stone-100 dark:border-emerald-950">
                    <div>
                      <strong>Quantity:</strong> {claim.quantity} {claim.unit}
                    </div>
                    <div>
                      <strong>Donor:</strong> {claim.donor_display_name}
                    </div>
                    {claim.donor_phone && (
                      <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-semibold">
                        <Phone className="w-3.5 h-3.5" />
                        Donor Contact: {claim.donor_phone}
                      </div>
                    )}
                    <div>
                      <strong>Pickup Address:</strong> {claim.pickup_location}
                    </div>
                    {claim.volunteer_name && (
                      <div className="pt-1.5 border-t border-stone-200 dark:border-emerald-900/60 text-sky-900 dark:text-sky-300">
                        <strong>Assigned Volunteer:</strong> {claim.volunteer_name}{' '}
                        {claim.volunteer_phone ? `(${claim.volunteer_phone})` : ''}
                      </div>
                    )}
                  </div>

                  {claim.claim_status === 'Active' &&
                    ['Assigned', 'Picked Up', 'Delivered'].includes(claim.listing_status) && (
                      <button
                        type="button"
                        onClick={() => handleConfirmDelivery(claim.claim_id)}
                        className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md transition-colors cursor-pointer"
                      >
                        Confirm Delivery Receipt
                      </button>
                    )}

                  {claim.claim_status === 'Completed' && (
                    <div className="text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800/70 rounded-xl px-3 py-2 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      Receipt confirmed on {formatDateTime(claim.confirmed_at)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Claim Modal */}
      {claimTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0e1e18] border border-stone-200 dark:border-emerald-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-fade-up">
            <h2 className="font-display text-lg font-extrabold text-stone-900 dark:text-white">
              Confirm Food Claim
            </h2>
            <div className="text-xs text-stone-600 dark:text-slate-300 bg-stone-50 dark:bg-[#07120e] rounded-2xl p-4 space-y-1 border border-stone-100 dark:border-emerald-950">
              <div className="font-bold text-stone-900 dark:text-white text-sm">
                {claimTarget.food_name}
              </div>
              <div>
                Quantity:{' '}
                <strong>
                  {claimTarget.quantity} {claimTarget.unit}
                </strong>
              </div>
              <div>Pickup: {claimTarget.pickup_location}</div>
              <div>Best before: {formatDateTime(claimTarget.collection_deadline)}</div>
            </div>

            <form onSubmit={handleClaim} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Collection / Beneficiary Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={claimNotes}
                  onChange={(e) => setClaimNotes(e.target.value)}
                  placeholder="e.g., Needed for evening shelter distribution"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setClaimTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-800 text-xs font-bold text-stone-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={claiming}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  {claiming ? 'Claiming...' : 'Confirm Claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0e1e18] border border-stone-200 dark:border-emerald-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-fade-up">
            <h2 className="font-display text-lg font-extrabold text-stone-900 dark:text-white">
              Report Listing Issue
            </h2>
            <p className="text-xs text-stone-600 dark:text-slate-300">
              Reporting: <strong>{reportTarget.food_name}</strong>
            </p>
            <form onSubmit={handleReportSubmit} className="space-y-4">
              <textarea
                rows={3}
                required
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe the issue (e.g., incorrect location, expired item, safety concern)"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-800 text-xs font-bold text-stone-700 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
