'use client';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';

export interface MapPoint {
  lat: number;
  lng: number;
  /** How far off the device says it may be, in metres. Unknown for a pin placed by hand. */
  accuracy?: number;
}

const INDIA: L.LatLngTuple = [22.5, 80];

const pinIcon = L.divIcon({
  className: '', // no default white box
  html: '<svg viewBox="0 0 24 32" width="30" height="40" aria-hidden="true"><path fill="#D4AF37" stroke="#080A0D" stroke-width="1.5" d="M12 1C5.9 1 1 5.9 1 12c0 8 11 19 11 19s11-11 11-19C23 5.9 18.1 1 12 1z"/><circle cx="12" cy="12" r="4" fill="#080A0D"/></svg>',
  iconSize: [30, 40],
  iconAnchor: [15, 40],
});

/** An OpenStreetMap map with one pin, moved by dragging it or clicking the map. */
export default function AddressMap({
  point,
  onMove,
}: {
  point: MapPoint | null;
  onMove: (point: MapPoint) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<{ map: L.Map; pin: L.Marker; circle: L.Circle } | null>(null);
  const move = useRef(onMove);

  useEffect(() => {
    move.current = onMove;
  }, [onMove]);

  useEffect(() => {
    if (!box.current) return;
    // Wheel zoom would trap people scrolling down the page; the + and - buttons remain.
    const map = L.map(box.current, { scrollWheelZoom: false }).setView(INDIA, 4);
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      className: 'map-tiles',
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);
    const pin = L.marker(INDIA, { icon: pinIcon, draggable: true, title: 'Delivery location' });
    const circle = L.circle(INDIA, { radius: 0, color: '#D4AF37', weight: 1, fillOpacity: 0.12 });
    const placed = ({ lat, lng }: L.LatLng) => move.current({ lat, lng });
    map.on('click', (event) => placed(event.latlng.wrap()));
    pin.on('dragend', () => placed(pin.getLatLng().wrap()));
    view.current = { map, pin, circle };
    return () => {
      view.current = null;
      map.remove();
    };
  }, []);

  useEffect(() => {
    if (!view.current || !point) return;
    const { map, pin, circle } = view.current;
    pin.setLatLng(point).addTo(map);
    if (point.accuracy === undefined) {
      circle.remove();
      // Placed by hand: leave the map where the visitor has it, unless it is far zoomed out.
      if (map.getZoom() < 15) map.setView(point, Math.min(map.getZoom() + 4, 17));
      return;
    }
    circle.setLatLng(point).setRadius(point.accuracy).addTo(map);
    // Close enough to see the house, or far enough to see the whole circle.
    map.fitBounds(L.latLng(point).toBounds(Math.max(point.accuracy * 2, 150)), { maxZoom: 18 });
  }, [point]);

  return (
    <div
      ref={box}
      role="application"
      aria-label="Map for choosing the delivery location"
      className="isolate h-72 w-full border border-line-strong bg-ink-raised"
    />
  );
}
