import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldX,
  UserPlus,
  BarChart3,
  Users,
  ClipboardList,
  Flag,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatDateTime } from '../lib/api';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('verification');
  const [ngosData, setNgosData] = useState({ ngos: [], logs: [] });
  const [assignData, setAssignData] = useState({ claims: [], volunteers: [] });
  const [listings, setListings] = useState([]);
  const [users, setUsers] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const [remarksByOrg, setRemarksByOrg] = useState({});
  const [selectedVolByClaim, setSelectedVolByClaim] = useState({});
  const [pickupNotesByClaim, setPickupNotesByClaim] = useState({});

  const fetchAll = useCallback(async () => {
    try {
      const [ngoRes, assignRes, listRes, userRes, analyticsRes] = await Promise.all([
        apiRequest('/admin/ngos'),
        apiRequest('/admin/assignments'),
        apiRequest('/listings'),
        apiRequest('/admin/users'),
        apiRequest('/admin/analytics'),
      ]);
      setNgosData(ngoRes);
      setAssignData(assignRes);
      setListings(listRes);
      setUsers(userRes);
      setAnalytics(analyticsRes);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleVerifyNgo = async (orgId, decision) => {
    try {
      await apiRequest(`/admin/ngos/${orgId}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          remarks: remarksByOrg[orgId] || '',
        }),
      });
      showToast(`Organization marked as ${decision}.`, 'success');
      await fetchAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAssignVolunteer = async (claimId) => {
    const volunteerId = selectedVolByClaim[claimId];
    if (!volunteerId) {
      showToast('Please select a volunteer first.', 'error');
      return;
    }
    try {
      await apiRequest('/admin/assignments', {
        method: 'POST',
        body: JSON.stringify({
          claimId,
          volunteerId: Number(volunteerId),
          pickupNotes: pickupNotesByClaim[claimId] || '',
        }),
      });
      showToast('Volunteer assigned to pickup.', 'success');
      await fetchAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUserStatus = async (userId, accountStatus) => {
    try {
      await apiRequest(`/admin/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus }),
      });
      showToast(`User account updated to ${accountStatus}.`, 'info');
      await fetchAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleReportUpdate = async (reportId, reviewStatus) => {
    try {
      await apiRequest(`/admin/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({ reviewStatus }),
      });
      showToast('Report status updated.', 'success');
      await fetchAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const pendingNgoCount = ngosData.ngos.filter((n) => n.verification_status === 'pending').length;
  const unassignedCount = assignData.claims.filter((c) => !c.pickup_id).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#052e23] via-[#064e3b] to-[#0f3d3e] text-white p-6 sm:p-8 shadow-xl">
        <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
          Operations &amp; Governance
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold mt-1">
          Administrator Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-emerald-100/80 mt-1">
          Verify NGOs, dispatch volunteers to claimed pickups, manage users, and track real-world
          recovery reports.
        </p>
      </div>

      {/* Top Operational KPIs */}
      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 border-l-4 border-l-emerald-500 p-4 shadow-sm">
            <div className="font-display text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {Number(analytics.summary.total_delivered_quantity)}
            </div>
            <div className="text-xs font-bold text-stone-700 dark:text-slate-200 mt-0.5">
              Delivered Units
            </div>
            <div className="text-[11px] text-stone-500 dark:text-slate-400">
              Out of {Number(analytics.summary.total_listed_quantity)} listed
            </div>
          </div>

          <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 border-l-4 border-l-amber-500 p-4 shadow-sm">
            <div className="font-display text-2xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
              {pendingNgoCount}
            </div>
            <div className="text-xs font-bold text-stone-700 dark:text-slate-200 mt-0.5">
              Pending NGO Reviews
            </div>
            <div className="text-[11px] text-stone-500 dark:text-slate-400">
              {ngosData.ngos.length} total registered NGOs
            </div>
          </div>

          <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 border-l-4 border-l-sky-500 p-4 shadow-sm">
            <div className="font-display text-2xl font-extrabold text-sky-700 dark:text-sky-400 tabular-nums">
              {unassignedCount}
            </div>
            <div className="text-xs font-bold text-stone-700 dark:text-slate-200 mt-0.5">
              Claims Awaiting Dispatch
            </div>
            <div className="text-[11px] text-stone-500 dark:text-slate-400">
              {assignData.volunteers.filter((v) => v.availability_status === 'available').length}{' '}
              volunteers available
            </div>
          </div>

          <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 border-l-4 border-l-teal-500 p-4 shadow-sm">
            <div className="font-display text-2xl font-extrabold text-stone-900 dark:text-white tabular-nums">
              {Number(analytics.summary.delivered_count)}
            </div>
            <div className="text-xs font-bold text-stone-700 dark:text-slate-200 mt-0.5">
              Completed Pickups
            </div>
            <div className="text-[11px] text-stone-500 dark:text-slate-400">
              {Number(analytics.summary.total_listings)} total listings
            </div>
          </div>
        </div>
      )}

      {/* Pill Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-stone-200/70 dark:bg-[#0e1e18] border border-stone-200 dark:border-emerald-900/60">
        {[
          { id: 'verification', label: `NGO Verification (${pendingNgoCount})`, icon: ShieldCheck },
          { id: 'assignments', label: `Volunteer Dispatch (${unassignedCount})`, icon: UserPlus },
          { id: 'listings', label: `All Listings (${listings.length})`, icon: ClipboardList },
          { id: 'users', label: `Users (${users.length})`, icon: Users },
          { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              tab === t.id
                ? 'bg-white dark:bg-emerald-600 text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-64 rounded-3xl bg-stone-200/60 dark:bg-[#0e1e18] animate-pulse" />
      ) : (
        <>
          {/* Tab 1: NGO Verification */}
          {tab === 'verification' && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                {ngosData.ngos.map((ngo) => (
                  <div
                    key={ngo.id}
                    className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-stone-900 dark:text-white text-base">
                          {ngo.organization_name}
                        </h3>
                        <div className="text-xs text-stone-500 dark:text-slate-400">
                          Contact: {ngo.owner_name} ({ngo.owner_email})
                        </div>
                      </div>
                      <StatusBadge status={ngo.verification_status} />
                    </div>

                    <div className="text-xs text-stone-600 dark:text-slate-300 bg-stone-50 dark:bg-[#07120e] rounded-xl p-3.5 space-y-1 border border-stone-100 dark:border-emerald-950">
                      <div>
                        <strong>Reg No:</strong> {ngo.registration_number || 'Not provided'}
                      </div>
                      <div>
                        <strong>Address:</strong> {ngo.address}
                      </div>
                      <div>
                        <strong>Phone:</strong> {ngo.contact_phone}
                      </div>
                      {ngo.document_notes && (
                        <div>
                          <strong>Notes:</strong> {ngo.document_notes}
                        </div>
                      )}
                    </div>

                    <input
                      type="text"
                      value={remarksByOrg[ngo.id] || ''}
                      onChange={(e) =>
                        setRemarksByOrg((prev) => ({ ...prev, [ngo.id]: e.target.value }))
                      }
                      placeholder="Reviewer remarks (recorded in audit log)..."
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
                    />

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleVerifyNgo(ngo.id, 'verified')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Approve / Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerifyNgo(ngo.id, 'rejected')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-xs font-bold cursor-pointer"
                      >
                        <ShieldX className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Verification Audit Trail */}
              <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 overflow-hidden shadow-sm">
                <div className="px-5 py-3.5 border-b border-stone-100 dark:border-emerald-900/60 font-bold text-sm text-stone-900 dark:text-white">
                  Verification Audit Log
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-stone-50 dark:bg-[#132921] text-stone-500 dark:text-slate-400 uppercase">
                      <tr>
                        <th className="px-4 py-2.5">Organization</th>
                        <th className="px-4 py-2.5">Decision</th>
                        <th className="px-4 py-2.5">Reviewer</th>
                        <th className="px-4 py-2.5">Remarks</th>
                        <th className="px-4 py-2.5">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                      {ngosData.logs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-2.5 font-semibold text-stone-900 dark:text-white">
                            {log.organization_name}
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={log.decision} />
                          </td>
                          <td className="px-4 py-2.5 text-stone-600 dark:text-slate-300">
                            {log.reviewer_name}
                          </td>
                          <td className="px-4 py-2.5 text-stone-600 dark:text-slate-300">
                            {log.remarks || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-stone-500 dark:text-slate-400">
                            {formatDateTime(log.decision_time)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Volunteer Assignment */}
          {tab === 'assignments' && (
            <div className="space-y-4">
              {assignData.claims.length === 0 ? (
                <div className="bg-white dark:bg-[#0e1e18] rounded-3xl border border-dashed border-stone-300 dark:border-emerald-900 p-10 text-center text-sm text-stone-500 dark:text-slate-400">
                  No claimed donations yet.
                </div>
              ) : (
                assignData.claims.map((claim) => (
                  <div
                    key={claim.claim_id}
                    className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-stone-900 dark:text-white text-base">
                          {claim.food_name}
                        </h3>
                        <StatusBadge status={claim.listing_status} />
                      </div>
                      <div className="text-xs text-stone-600 dark:text-slate-300">
                        <strong>
                          {claim.quantity} {claim.unit}
                        </strong>{' '}
                        • From <strong>{claim.donor_name}</strong> ({claim.pickup_location}) →{' '}
                        <strong>{claim.ngo_name}</strong>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-slate-400">
                        Claimed: {formatDateTime(claim.claim_time)} • Deadline:{' '}
                        {formatDateTime(claim.collection_deadline)}
                      </div>
                    </div>

                    {claim.pickup_id ? (
                      <div className="px-4 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70 text-xs text-sky-900 dark:text-sky-200 shrink-0">
                        Assigned to <strong>{claim.volunteer_name}</strong> ({claim.pickup_status})
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                        <select
                          value={selectedVolByClaim[claim.claim_id] || ''}
                          onChange={(e) =>
                            setSelectedVolByClaim((prev) => ({
                              ...prev,
                              [claim.claim_id]: e.target.value,
                            }))
                          }
                          className="px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
                        >
                          <option value="">Select Volunteer...</option>
                          {assignData.volunteers.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.name} ({v.availability_status} • {v.active_tasks} active)
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={pickupNotesByClaim[claim.claim_id] || ''}
                          onChange={(e) =>
                            setPickupNotesByClaim((prev) => ({
                              ...prev,
                              [claim.claim_id]: e.target.value,
                            }))
                          }
                          placeholder="Pickup note (optional)"
                          className="px-3 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAssignVolunteer(claim.claim_id)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Assign Volunteer
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 3: All Listings */}
          {tab === 'listings' && (
            <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 dark:bg-[#132921] text-stone-500 dark:text-slate-400 uppercase">
                    <tr>
                      <th className="px-4 py-3">Food</th>
                      <th className="px-4 py-3">Donor</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Claimed NGO</th>
                      <th className="px-4 py-3">Volunteer</th>
                      <th className="px-4 py-3">Deadline</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                    {listings.map((l) => (
                      <tr
                        key={l.id}
                        className="hover:bg-stone-50/70 dark:hover:bg-[#132921]/50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-stone-900 dark:text-white">
                            {l.food_name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            {l.category_name}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-stone-700 dark:text-slate-300">
                          {l.donor_display_name}
                        </td>
                        <td className="px-4 py-3 font-semibold text-stone-900 dark:text-white tabular-nums">
                          {l.quantity} {l.unit}
                        </td>
                        <td className="px-4 py-3 text-stone-600 dark:text-slate-300">
                          {l.claimed_by_org_name || '—'}
                        </td>
                        <td className="px-4 py-3 text-stone-600 dark:text-slate-300">
                          {l.volunteer_name || '—'}
                        </td>
                        <td className="px-4 py-3 text-stone-500 dark:text-slate-400">
                          {formatDateTime(l.collection_deadline)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={l.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 4: Users */}
          {tab === 'users' && (
            <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-stone-50 dark:bg-[#132921] text-stone-500 dark:text-slate-400 uppercase">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Organization</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-stone-900 dark:text-white">
                            {u.name}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-slate-400">
                            {u.email}
                          </div>
                        </td>
                        <td className="px-4 py-3 uppercase font-bold text-[11px] text-stone-700 dark:text-emerald-300">
                          {u.role}
                        </td>
                        <td className="px-4 py-3 text-stone-600 dark:text-slate-300">
                          {u.organization_name || '—'}{' '}
                          {u.verification_status ? `(${u.verification_status})` : ''}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge
                            status={u.account_status === 'active' ? 'verified' : 'rejected'}
                          />
                        </td>
                        <td className="px-4 py-3">
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() =>
                                handleUserStatus(
                                  u.id,
                                  u.account_status === 'active' ? 'suspended' : 'active'
                                )
                              }
                              className="px-3 py-1 rounded-lg border border-stone-200 dark:border-emerald-800 hover:bg-stone-100 dark:hover:bg-emerald-950 text-xs font-semibold text-stone-700 dark:text-slate-200 cursor-pointer"
                            >
                              {u.account_status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 5: Analytics & Issue Reports */}
          {tab === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 space-y-4 shadow-sm">
                  <h3 className="font-bold text-stone-900 dark:text-white text-sm">
                    Food Recovery by Category (Listed vs Delivered)
                  </h3>
                  <div className="space-y-3">
                    {analytics.byCategory.map((cat) => {
                      const listed = Number(cat.listed_quantity);
                      const delivered = Number(cat.delivered_quantity);
                      const pct = listed > 0 ? Math.round((delivered / listed) * 100) : 0;
                      return (
                        <div key={cat.category_name} className="space-y-1.5">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-stone-800 dark:text-slate-200">
                              {cat.category_name}
                            </span>
                            <span className="text-stone-600 dark:text-slate-400 tabular-nums">
                              {delivered} delivered / {listed} listed ({cat.listing_count} posts)
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-stone-100 dark:bg-[#07120e] overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 space-y-4 shadow-sm">
                  <h3 className="font-bold text-stone-900 dark:text-white text-sm">
                    Listing Lifecycle Breakdown
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    {[
                      ['Available', analytics.summary.available_count],
                      ['Claimed', analytics.summary.claimed_count],
                      ['Assigned', analytics.summary.assigned_count],
                      ['Picked Up', analytics.summary.picked_up_count],
                      ['Delivered', analytics.summary.delivered_count],
                      ['Expired', analytics.summary.expired_count],
                      ['Cancelled', analytics.summary.cancelled_count],
                    ].map(([label, val]) => (
                      <div
                        key={label}
                        className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#07120e] border border-stone-100 dark:border-emerald-950"
                      >
                        <div className="font-display text-xl font-extrabold text-stone-900 dark:text-white tabular-nums">
                          {Number(val || 0)}
                        </div>
                        <div className="text-stone-600 dark:text-slate-400 font-semibold mt-0.5">
                          {label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 overflow-hidden shadow-sm">
                <div className="px-5 py-3.5 border-b border-stone-100 dark:border-emerald-900/60 font-bold text-sm text-stone-900 dark:text-white flex items-center gap-2">
                  <Flag className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  Submitted Listing Reports
                </div>
                {analytics.recentReports.length === 0 ? (
                  <div className="p-6 text-xs text-stone-500 dark:text-slate-400 text-center">
                    No issue reports submitted.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 dark:divide-emerald-900/40">
                    {analytics.recentReports.map((rep) => (
                      <div
                        key={rep.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-stone-900 dark:text-white">
                            {rep.food_name} —{' '}
                            <span className="text-stone-500 dark:text-slate-400">
                              by {rep.reporter_name}
                            </span>
                          </div>
                          <div className="text-stone-600 dark:text-slate-300 mt-0.5">
                            {rep.reason}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <StatusBadge status={rep.review_status} />
                          {rep.review_status === 'open' && (
                            <button
                              type="button"
                              onClick={() => handleReportUpdate(rep.id, 'resolved')}
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-semibold cursor-pointer"
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
