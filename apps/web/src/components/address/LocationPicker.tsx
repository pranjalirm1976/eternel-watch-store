'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { Alert, Button } from '@/components/ui/form';
import { reverseGeocode, type FoundAddress } from '@/lib/reverse-geocode';
import type { MapPoint } from './AddressMap';

// Only loaded, and OpenStreetMap only contacted, once the visitor asks for the map.
const AddressMap = dynamic(() => import('./AddressMap'), {
  ssr: false,
  loading: () => <div className="h-72 border border-line-strong bg-ink-raised" />,
});

const LOOKUP_GAP_MS = 1100;

const LOCATION_ERRORS: Record<number, string> = {
  1: 'Location is blocked for this site. Allow it in your browser, or click your place on the map.',
  2: 'Your device could not find its location. Click your place on the map instead.',
  3: 'Finding your location took too long. Try again, or click your place on the map.',
};

const distance = (metres: number) =>
  metres < 1000 ? `${Math.max(1, Math.round(metres))} m` : `${Math.round(metres / 1000)} km`;

/** Fills in the address from the visitor's location or a pin on the map. */
export function LocationPicker({ onFound }: { onFound: (address: FoundAddress) => void }) {
  const [open, setOpen] = useState(false);
  const [point, setPoint] = useState<MapPoint | null>(null);
  const [status, setStatus] = useState<'' | 'locating' | 'looking' | 'found'>('');
  const [problem, setProblem] = useState('');
  const lookup = useRef<AbortController | null>(null);
  const lastLookup = useRef(0);

  useEffect(() => () => lookup.current?.abort(), []);

  async function place(next: MapPoint) {
    lookup.current?.abort(); // only the newest pin counts
    const { signal } = (lookup.current = new AbortController());
    setPoint(next);
    setProblem('');
    setStatus('looking');
    const wait = lastLookup.current + LOOKUP_GAP_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    if (signal.aborted) return;
    lastLookup.current = Date.now();
    try {
      const address = await reverseGeocode(next.lat, next.lng, signal);
      if (signal.aborted) return;
      onFound(address);
      setStatus('found');
    } catch (err) {
      if (signal.aborted) return;
      setProblem((err as Error).message);
      setStatus('');
    }
  }

  function locate() {
    setOpen(true);
    setProblem('');
    if (!('geolocation' in navigator)) {
      setProblem(LOCATION_ERRORS[2]!);
      return;
    }
    lookup.current?.abort();
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        void place({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      (err) => {
        setStatus('');
        setProblem(LOCATION_ERRORS[err.code] ?? LOCATION_ERRORS[2]!);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={status === 'locating'} onClick={locate}>
          {status === 'locating' ? 'Finding you…' : 'Use my current location'}
        </Button>
        {!open && (
          <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
            Choose on map
          </Button>
        )}
      </div>
      {open && <AddressMap point={point} onMove={(next) => void place(next)} />}
      {problem && <Alert>{problem}</Alert>}
      {open && !problem && (
        <p role="status" className="text-[13px] text-mist">
          {status === 'looking' && 'Looking up the address…'}
          {status === 'locating' && 'Your browser may ask for permission.'}
          {status === 'found' &&
            `Address filled in below${
              point?.accuracy === undefined
                ? ''
                : ` (accurate to about ${distance(point.accuracy)})`
            }. Drag the pin if it is not exact, then add your house or flat number.`}
          {status === '' && 'Click the map where you want the delivery.'}
        </p>
      )}
    </div>
  );
}
