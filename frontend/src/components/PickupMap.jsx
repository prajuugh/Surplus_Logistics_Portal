import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

const DEFAULT_CENTER = [15.3692, 75.1217];

function createPinIcon(color = '#059669') {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `<div style="
      width: 30px; height: 30px; border-radius: 50% 50% 50% 0;
      background: ${color}; transform: rotate(-45deg);
      border: 2.5px solid #ffffff; box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      display: flex; align-items: center; justify-content: center;
    "><div style="width:9px;height:9px;border-radius:50%;background:#fff;transform:rotate(45deg);"></div></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30],
  });
}

const STATUS_COLORS = {
  Available: '#059669',
  Claimed: '#d97706',
  Assigned: '#0284c7',
  'Picked Up': '#4f46e5',
  Delivered: '#0f766e',
  Expired: '#e11d48',
  Cancelled: '#64748b',
};

export default function PickupMap({
  listings = [],
  height = '340px',
  pickerMode = false,
  selectedCoords = null,
  onPickCoords = null,
  onSelectListing = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter =
      selectedCoords && selectedCoords.lat && selectedCoords.lng
        ? [Number(selectedCoords.lat), Number(selectedCoords.lng)]
        : DEFAULT_CENTER;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 13,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode || !onPickCoords) return;

    const handleClick = (e) => {
      onPickCoords({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickerMode, onPickCoords]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (pickerMode) {
      const lat = selectedCoords?.lat ? Number(selectedCoords.lat) : DEFAULT_CENTER[0];
      const lng = selectedCoords?.lng ? Number(selectedCoords.lng) : DEFAULT_CENTER[1];
      const marker = L.marker([lat, lng], { icon: createPinIcon('#059669') }).addTo(group);
      marker.bindPopup('<strong>Pickup Location</strong><br/>Click anywhere on map to move pin.');
      map.setView([lat, lng], map.getZoom());
      return;
    }

    const validPins = listings.filter(
      (item) =>
        item.latitude !== null &&
        item.latitude !== undefined &&
        item.longitude !== null &&
        item.longitude !== undefined
    );

    if (validPins.length === 0) {
      map.setView(DEFAULT_CENTER, 13);
      return;
    }

    const bounds = [];
    validPins.forEach((item) => {
      const lat = Number(item.latitude);
      const lng = Number(item.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;
      bounds.push([lat, lng]);

      const marker = L.marker([lat, lng], {
        icon: createPinIcon(STATUS_COLORS[item.status] || '#059669'),
      }).addTo(group);

      const popupDiv = document.createElement('div');
      popupDiv.className = 'text-xs space-y-1';
      popupDiv.innerHTML = `
        <div class="font-bold text-sm">${item.food_name}</div>
        <div class="opacity-80">${item.quantity} ${item.unit} • ${item.category_name || ''}</div>
        <div class="opacity-70">${item.pickup_location}</div>
        <div class="font-semibold text-emerald-600">Status: ${item.status}</div>
      `;

      if (onSelectListing) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Claim / View';
        btn.className =
          'mt-1.5 px-2.5 py-1 bg-emerald-600 text-white rounded-md text-xs font-semibold hover:bg-emerald-700 cursor-pointer';
        btn.onclick = () => onSelectListing(item);
        popupDiv.appendChild(btn);
      }

      marker.bindPopup(popupDiv);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [listings, pickerMode, selectedCoords, onSelectListing]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-emerald-900/70 bg-stone-100 dark:bg-[#0b1914] shadow-sm">
      <div ref={containerRef} style={{ height, width: '100%' }} />
      {pickerMode && (
        <div className="absolute bottom-3 left-3 z-[400] bg-white/95 dark:bg-[#0e1e18]/95 backdrop-blur px-3 py-1.5 rounded-xl shadow-md text-xs font-semibold text-stone-700 dark:text-emerald-200 border border-stone-200 dark:border-emerald-800/70">
          Click anywhere on map to set pickup coordinates
        </div>
      )}
    </div>
  );
}
