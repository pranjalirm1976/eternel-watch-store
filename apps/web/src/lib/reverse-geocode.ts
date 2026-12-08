import { z } from 'zod';
import { pincodeSchema } from '@shop/shared';
import { GEOCODER_ORIGIN } from './config';

const text = z.string().optional().catch(undefined);
const resultSchema = z.object({
  name: text,
  address: z.object({
    house_number: text,
    building: text,
    road: text,
    neighbourhood: text,
    quarter: text,
    suburb: text,
    city: text,
    town: text,
    village: text,
    municipality: text,
    county: text,
    state: text,
    postcode: text,
    country_code: text,
  }),
});

export interface FoundAddress {
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
}

const join = (parts: (string | undefined)[], max: number) =>
  [...new Set(parts.filter(Boolean))].join(', ').slice(0, max);

/** The postal address at a point on the map. Throws an Error with a message for the shopper. */
export async function reverseGeocode(
  lat: number,
  lng: number,
  signal: AbortSignal,
): Promise<FoundAddress> {
  const query = new URLSearchParams({
    format: 'jsonv2',
    lat: lat.toFixed(6),
    lon: lng.toFixed(6),
    zoom: '18',
    addressdetails: '1',
    'accept-language': 'en',
  });
  const body: unknown = await fetch(`${GEOCODER_ORIGIN}/reverse?${query}`, { signal })
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
    .catch((err: unknown) => {
      if (signal.aborted) throw err;
      throw new Error('Could not look up the address. Please type it in below.');
    });

  const found = resultSchema.safeParse(body);
  if (!found.success) throw new Error('There is no address here. Move the pin closer to a road.');
  const a = found.data.address;
  if (a.country_code !== 'in') throw new Error('We only deliver within India.');

  return {
    line1: join([a.house_number, a.building, a.road], 120) || found.data.name?.slice(0, 120) || '',
    line2: join([a.neighbourhood ?? a.quarter, a.suburb], 120),
    city: (a.city ?? a.town ?? a.village ?? a.municipality ?? a.county ?? '').slice(0, 60),
    state: (a.state ?? '').slice(0, 60),
    pincode: pincodeSchema.safeParse(a.postcode?.replace(/\s/g, '')).data ?? '',
  };
}
