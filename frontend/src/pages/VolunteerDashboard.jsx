import React, { useState, useEffect, useCallback } from 'react';
import { Truck, MapPin, Phone, CheckCircle2, Package } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatDateTime } from '../lib/api';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';
import PickupMap from '../components/PickupMap';
import UrgencyBar from '../components/UrgencyBar';

export default function VolunteerDashboard() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('active');
  const [notesByPickup, setNotesByPickup] = useState({});

  const fetchTasks = useCallback(async () => {
    try {
      const data = await apiRequest('/volunteer/tasks');
      setTasks(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const updateAvailability = async (nextStatus) => {
    try {
      await apiRequest('/volunteer/availability', {
        method: 'PATCH',
        body: JSON.stringify({ availabilityStatus: nextStatus }),
      });
      const updated = { ...user, availability_status: nextStatus };
      setUser(updated);
      localStorage.setItem('sfrp_user', JSON.stringify(updated));
      showToast(`Availability set to "${nextStatus}".`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const updatePickupStatus = async (pickupId, nextStatus) => {
    try {
      await apiRequest(`/volunteer/tasks/${pickupId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          pickupNotes: notesByPickup[pickupId] || undefined,
        }),
      });
      showToast(`Pickup status updated to "${nextStatus}".`, 'success');
      await fetchTasks();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const activeTasks = tasks.filter((t) => ['Assigned', 'Picked Up'].includes(t.pickup_status));
  const completedTasks = tasks.filter((t) =>
    ['Delivered', 'Cancelled'].includes(t.pickup_status)
  );
  const displayed = tab === 'active' ? activeTasks : completedTasks;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
      {/* Header Banner + Availability Switcher */}
      <div className="rounded-3xl bg-gradient-to-r from-[#052e23] via-[#064e3b] to-[#0f3d3e] text-white p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            Logistics &amp; Dispatch Workspace
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">Volunteer Dashboard</h1>
          <p className="text-xs sm:text-sm text-emerald-100/80">
            Manage your availability, view donor &amp; NGO locations, and update pickup progress.
          </p>
        </div>

        <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-1.5 flex items-center gap-1 self-start sm:self-center">
          <span className="text-xs font-semibold text-emerald-200 px-2.5">Status:</span>
          {['available', 'busy', 'offline'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => updateAvailability(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize transition-all cursor-pointer ${
                user?.availability_status === st
                  ? 'bg-emerald-400 text-emerald-950 shadow'
                  : 'text-emerald-100 hover:bg-white/10'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-stone-200/70 dark:bg-[#0e1e18] border border-stone-200 dark:border-emerald-900/60">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tab === 'active'
              ? 'bg-white dark:bg-emerald-600 text-stone-900 dark:text-white shadow-sm'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Assigned Pickups ({activeTasks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tab === 'history'
              ? 'bg-white dark:bg-emerald-600 text-stone-900 dark:text-white shadow-sm'
              : 'text-stone-600 dark:text-slate-400'
          }`}
        >
          Completed Task History ({completedTasks.length})
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-60 rounded-2xl bg-stone-200/60 dark:bg-[#0e1e18] animate-pulse"
                />
              ))}
            </div>
          ) : displayed.length === 0 ? (
            <div className="bg-white dark:bg-[#0e1e18] rounded-3xl border border-dashed border-stone-300 dark:border-emerald-900 p-12 text-center text-sm text-stone-500 dark:text-slate-400">
              {tab === 'active'
                ? 'No active pickup assignments right now.'
                : 'No completed pickup history yet.'}
            </div>
          ) : (
            displayed.map((task) => (
              <div
                key={task.pickup_id}
                className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-md">
                      {task.category_name}
                    </span>
                    <h3 className="font-bold text-stone-900 dark:text-white text-base mt-1.5">
                      {task.food_name}
                    </h3>
                  </div>
                  <StatusBadge status={task.pickup_status} />
                </div>

                <WorkflowStepper status={task.listing_status} />

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-[#07120e] border border-stone-100 dark:border-emerald-950 space-y-1">
                    <div className="font-bold text-stone-500 dark:text-slate-400 uppercase text-[10px] tracking-wider">
                      1. Pickup From (Donor)
                    </div>
                    <div className="font-bold text-stone-900 dark:text-white">
                      {task.donor_display_name}
                    </div>
                    <div className="flex items-start gap-1 text-stone-600 dark:text-slate-300">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{task.pickup_location}</span>
                    </div>
                    {task.donor_phone && (
                      <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                        <Phone className="w-3.5 h-3.5" />
                        {task.donor_phone}
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 rounded-xl bg-sky-50/70 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-900/60 space-y-1">
                    <div className="font-bold text-sky-900 dark:text-sky-300 uppercase text-[10px] tracking-wider">
                      2. Deliver To (NGO)
                    </div>
                    <div className="font-bold text-stone-900 dark:text-white">{task.ngo_name}</div>
                    <div className="flex items-start gap-1 text-stone-600 dark:text-slate-300">
                      <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
                      <span>{task.ngo_address}</span>
                    </div>
                    {task.ngo_phone && (
                      <div className="flex items-center gap-1 text-sky-800 dark:text-sky-300 font-semibold">
                        <Phone className="w-3.5 h-3.5" />
                        {task.ngo_phone}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="inline-flex items-center gap-1.5 font-bold text-stone-900 dark:text-white tabular-nums">
                    <Package className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    {task.quantity} {task.unit}
                  </div>
                  <UrgencyBar preparedAt={task.prepared_at} deadline={task.collection_deadline} />
                </div>

                {task.pickup_notes && (
                  <div className="text-xs bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 rounded-xl p-3 text-amber-900 dark:text-amber-200">
                    <strong>Instructions:</strong> {task.pickup_notes}
                  </div>
                )}

                {['Assigned', 'Picked Up'].includes(task.pickup_status) && (
                  <div className="space-y-2.5 pt-2 border-t border-stone-100 dark:border-emerald-900/50">
                    <input
                      type="text"
                      value={notesByPickup[task.pickup_id] || ''}
                      onChange={(e) =>
                        setNotesByPickup((prev) => ({
                          ...prev,
                          [task.pickup_id]: e.target.value,
                        }))
                      }
                      placeholder="Optional pickup/hand-off notes..."
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-xs text-stone-900 dark:text-white"
                    />

                    <div className="flex gap-2">
                      {task.pickup_status === 'Assigned' && (
                        <button
                          type="button"
                          onClick={() => updatePickupStatus(task.pickup_id, 'Picked Up')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md cursor-pointer"
                        >
                          <Truck className="w-4 h-4" />
                          Mark Picked Up
                        </button>
                      )}
                      {task.pickup_status === 'Picked Up' && (
                        <button
                          type="button"
                          onClick={() => updatePickupStatus(task.pickup_id, 'Delivered')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Mark Delivered to NGO
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {task.pickup_status === 'Delivered' && (
                  <div className="text-xs text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/70 rounded-xl px-3 py-2">
                    Picked up: {formatDateTime(task.pickup_time)} • Delivered:{' '}
                    {formatDateTime(task.delivery_time)}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-2.5">
          <h3 className="text-sm font-bold text-stone-900 dark:text-white">
            Pickup Locations Map
          </h3>
          <PickupMap listings={displayed} height="460px" />
        </div>
      </div>
    </div>
  );
}
