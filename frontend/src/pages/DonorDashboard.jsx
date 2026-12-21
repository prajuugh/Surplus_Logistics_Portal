import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit3,
  XCircle,
  MapPin,
  Package,
  UserCheck,
  Utensils,
  LocateFixed,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest, formatDateTime, toLocalDateTimeInput } from '../lib/api';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';
import PickupMap from '../components/PickupMap';
import UrgencyBar from '../components/UrgencyBar';

const UNITS = ['meal portions', 'kg', 'packs', 'packets', 'trays', 'liters'];

export default function DonorDashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [listings, setListings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('active');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);

  const defaultForm = () => ({
    foodName: '',
    categoryId: categories[0]?.id ? String(categories[0].id) : '1',
    description: '',
    quantity: '',
    unit: 'meal portions',
    preparedAt: toLocalDateTimeInput(new Date()),
    collectionDeadline: toLocalDateTimeInput(new Date(Date.now() + 4 * 3600 * 1000)),
    pickupLocation: user?.address || '',
    latitude: 15.3692,
    longitude: 75.1217,
    storageNotes: '',
    imageUrl: '',
  });

  const [form, setForm] = useState(defaultForm);

  const fetchData = useCallback(async () => {
    try {
      const [myListings, cats] = await Promise.all([
        apiRequest('/listings?mine=true'),
        apiRequest('/public/categories'),
      ]);
      setListings(myListings);
      setCategories(cats);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm({
      ...defaultForm(),
      categoryId: categories[0]?.id ? String(categories[0].id) : '1',
    });
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingId(item.id);
    setForm({
      foodName: item.food_name,
      categoryId: String(item.category_id),
      description: item.description || '',
      quantity: String(item.quantity),
      unit: item.unit,
      preparedAt: toLocalDateTimeInput(item.prepared_at),
      collectionDeadline: toLocalDateTimeInput(item.collection_deadline),
      pickupLocation: item.pickup_location,
      latitude: item.latitude || 15.3692,
      longitude: item.longitude || 75.1217,
      storageNotes: item.storage_notes || '',
      imageUrl: item.image_url || '',
    });
    setShowForm(true);
  };

  const handleUseLiveLocation = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser.', 'error');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));

        setForm((prev) => ({
          ...prev,
          latitude: lat,
          longitude: lng,
        }));

        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
          );
          if (resp.ok) {
            const data = await resp.json();
            if (data?.display_name) {
              setForm((prev) => ({
                ...prev,
                latitude: lat,
                longitude: lng,
                pickupLocation: data.display_name,
              }));
            }
          }
        } catch {
          // Keep existing address or fill coordinate fallback if empty
          setForm((prev) => ({
            ...prev,
            pickupLocation: prev.pickupLocation || `GPS Location (${lat}, ${lng})`,
          }));
        } finally {
          setLocating(false);
          showToast('Live location captured and pinned on map.', 'success');
        }
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          showToast('Location permission denied. Allow location access in your browser.', 'error');
        } else if (geoErr.code === geoErr.TIMEOUT) {
          showToast('Location request timed out. Try again or click the map manually.', 'error');
        } else {
          showToast('Unable to detect live location. Please pin on the map manually.', 'error');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const payload = {
        ...form,
        categoryId: Number(form.categoryId),
        quantity: Number(form.quantity),
      };

      if (editingId) {
        await apiRequest(`/listings/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Food listing updated successfully.', 'success');
      } else {
        await apiRequest('/listings', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Surplus food published! Verified NGOs have been notified.', 'success');
      }
      setShowForm(false);
      setEditingId(null);
      await fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this food donation listing?')) return;
    try {
      await apiRequest(`/listings/${id}/cancel`, { method: 'PATCH' });
      showToast('Listing cancelled.', 'info');
      await fetchData();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const activeListings = listings.filter((l) =>
    ['Available', 'Claimed', 'Assigned', 'Picked Up'].includes(l.status)
  );
  const historyListings = listings.filter((l) =>
    ['Delivered', 'Cancelled', 'Expired'].includes(l.status)
  );
  const displayed = tab === 'active' ? activeListings : historyListings;

  const totalDelivered = listings
    .filter((l) => l.status === 'Delivered')
    .reduce((acc, l) => acc + Number(l.quantity), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
      {/* Banner Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#052e23] via-[#064e3b] to-[#0f3d3e] text-white p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">
            Donor Workspace • {user?.organization_name || user?.name}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold">Donor Dashboard</h1>
          <p className="text-xs sm:text-sm text-emerald-100/80">
            Publish surplus food donations, track NGO claims, and monitor volunteer pickups.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-emerald-950 font-bold text-sm shadow-lg transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Post Surplus Food
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Listings', value: listings.length, accent: 'border-l-stone-400' },
          {
            label: 'Available Now',
            value: listings.filter((l) => l.status === 'Available').length,
            accent: 'border-l-emerald-500',
          },
          {
            label: 'Claimed / In Transit',
            value: listings.filter((l) => ['Claimed', 'Assigned', 'Picked Up'].includes(l.status))
              .length,
            accent: 'border-l-amber-500',
          },
          { label: 'Units Delivered', value: totalDelivered, accent: 'border-l-teal-500' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className={`bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 border-l-4 ${kpi.accent} p-4 shadow-sm`}
          >
            <div className="font-display text-2xl font-extrabold text-stone-900 dark:text-white tabular-nums">
              {kpi.value}
            </div>
            <div className="text-xs font-semibold text-stone-500 dark:text-slate-400 mt-0.5">
              {kpi.label}
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Form */}
      {showForm && (
        <div className="bg-white dark:bg-[#0e1e18] rounded-3xl border border-emerald-300 dark:border-emerald-700 shadow-2xl p-6 sm:p-7 space-y-5 animate-fade-up">
          <div className="flex items-center justify-between border-b border-stone-100 dark:border-emerald-900/60 pb-3">
            <h2 className="font-display text-lg font-extrabold text-stone-900 dark:text-white">
              {editingId ? 'Edit Food Listing' : 'Create Surplus Food Listing'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs font-bold text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                    Food Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.foodName}
                    onChange={(e) => setForm({ ...form, foodName: e.target.value })}
                    placeholder="e.g., Veg Biryani & Curd"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                    placeholder="50"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                    Unit *
                  </label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                    Prepared At *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.preparedAt}
                    onChange={(e) => setForm({ ...form, preparedAt: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                    Collection Deadline (Best Before) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.collectionDeadline}
                    onChange={(e) => setForm({ ...form, collectionDeadline: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Pickup Location / Address *
                </label>
                <input
                  type="text"
                  required
                  value={form.pickupLocation}
                  onChange={(e) => setForm({ ...form, pickupLocation: e.target.value })}
                  placeholder="e.g., KLE Hostel Mess Block A, Vidyanagar, Hubballi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Storage &amp; Food Safety Notes
                </label>
                <input
                  type="text"
                  value={form.storageNotes}
                  onChange={(e) => setForm({ ...form, storageNotes: e.target.value })}
                  placeholder="e.g., Hot containers provided; bring transport crates"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300 mb-1">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ingredients, allergen notes, or packaging details"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-emerald-900 bg-white dark:bg-[#07120e] text-sm text-stone-900 dark:text-white"
                />
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-stone-700 dark:text-slate-300">
                    Pin Pickup Location on Map
                  </label>
                  <button
                    type="button"
                    onClick={handleUseLiveLocation}
                    disabled={locating}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 disabled:opacity-60 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
                    {locating ? 'Locating...' : 'Take Live Location'}
                  </button>
                </div>
                <PickupMap
                  height="270px"
                  pickerMode
                  selectedCoords={{ lat: form.latitude, lng: form.longitude }}
                  onPickCoords={({ lat, lng }) =>
                    setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }))
                  }
                />
                <div className="text-[11px] text-stone-500 dark:text-slate-400 tabular-nums">
                  Coordinates: {form.latitude}, {form.longitude}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 py-2.5 rounded-xl border border-stone-300 dark:border-emerald-800 text-xs font-bold text-stone-700 dark:text-slate-300 hover:bg-stone-50 dark:hover:bg-emerald-950 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  {submitting ? 'Saving...' : editingId ? 'Save Changes' : 'Publish Listing'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Pill Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-stone-200/70 dark:bg-[#0e1e18] border border-stone-200 dark:border-emerald-900/60">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${tab === 'active'
            ? 'bg-white dark:bg-emerald-600 text-stone-900 dark:text-white shadow-sm'
            : 'text-stone-600 dark:text-slate-400'
            }`}
        >
          Active &amp; In Progress ({activeListings.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${tab === 'history'
            ? 'bg-white dark:bg-emerald-600 text-stone-900 dark:text-white shadow-sm'
            : 'text-stone-600 dark:text-slate-400'
            }`}
        >
          Donation History ({historyListings.length})
        </button>
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-5">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-60 rounded-2xl bg-stone-200/60 dark:bg-[#0e1e18] animate-pulse"
            />
          ))}
        </div>
      ) : displayed.length === 0 ? (
        <div className="bg-white dark:bg-[#0e1e18] rounded-3xl border border-dashed border-stone-300 dark:border-emerald-900 p-12 text-center space-y-2">
          <Utensils className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-sm font-medium text-stone-500 dark:text-slate-400">
            {tab === 'active'
              ? 'No active food listings yet. Click "Post Surplus Food" to create one.'
              : 'No completed, cancelled, or expired listings yet.'}
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {displayed.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-[#0e1e18] rounded-2xl border border-stone-200 dark:border-emerald-900/70 p-5 shadow-sm hover:shadow-md transition-shadow space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-md">
                    {item.category_name}
                  </span>
                  <h3 className="text-base font-bold text-stone-900 dark:text-white mt-1.5">
                    {item.food_name}
                  </h3>
                </div>
                <StatusBadge status={item.status} />
              </div>

              <div className="bg-stone-50 dark:bg-[#07120e] rounded-xl p-3.5 space-y-2.5 text-xs text-stone-600 dark:text-slate-300 border border-stone-100 dark:border-emerald-950">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-stone-900 dark:text-white tabular-nums">
                    <Package className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    {item.quantity} {item.unit}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400">
                    Prepared: {formatDateTime(item.prepared_at)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  <span className="truncate">{item.pickup_location}</span>
                </div>
                <UrgencyBar preparedAt={item.prepared_at} deadline={item.collection_deadline} />
              </div>

              <WorkflowStepper status={item.status} />

              {item.claimed_by_org_name && (
                <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/70 text-xs space-y-1">
                  <div className="font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" />
                    Claimed by: {item.claimed_by_org_name}
                  </div>
                  {item.volunteer_name ? (
                    <div className="text-sky-800 dark:text-sky-300">
                      Assigned Volunteer: <strong>{item.volunteer_name}</strong>{' '}
                      {item.volunteer_phone ? `(${item.volunteer_phone})` : ''}
                    </div>
                  ) : (
                    <div className="text-sky-700 dark:text-sky-400">
                      Awaiting Admin volunteer assignment
                    </div>
                  )}
                </div>
              )}

              {(item.status === 'Available' || item.status === 'Claimed') && (
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-emerald-900/50">
                  {item.status === 'Available' && (
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-emerald-800 text-xs font-semibold text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-emerald-950 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCancel(item.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/70 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Cancel Listing
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
