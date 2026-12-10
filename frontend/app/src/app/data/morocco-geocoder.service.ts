import { Injectable } from '@angular/core';
import { MoroccanCity } from './morocco-cities';

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  address?: { country_code?: string; city?: string; town?: string; village?: string; municipality?: string };
}

const CACHE_PREFIX = 'maroc-en-balade:geocode:ma:v1:';
const GEOCODING_ENDPOINT = 'http://localhost:8080/api/geocoding';
const REQUEST_TIMEOUT_MS = 10_000;

@Injectable({ providedIn: 'root' })
export class MoroccoGeocoderService {
  async findPlace(query: string): Promise<MoroccanCity | undefined> {
    const key = query.trim().toLocaleLowerCase('fr');
    const cacheKey = CACHE_PREFIX + key;
    try {
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) return JSON.parse(cached) as MoroccanCity;
    } catch { /* Continue without browser cache. */ }

    const params = new URLSearchParams({ query: key });
    const response = await fetch(`${GEOCODING_ENDPOINT}?${params}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Le service de recherche a repondu avec le code ${response.status}.`);
    const results = (await response.json()) as NominatimResult[];
    const result = results.find((item) => item.address?.country_code === 'ma');
    if (!result) return undefined;
    const address = result.address ?? {};

    const place: MoroccanCity = {
      name: address.city ?? address.town ?? address.village ?? address.municipality ?? result.display_name.split(',')[0],
      aliases: [],
      coordinates: [Number(result.lat), Number(result.lon)],
    };
    if (!place.coordinates.every(Number.isFinite)) return undefined;
    try { sessionStorage.setItem(cacheKey, JSON.stringify(place)); } catch { /* Cache is optional. */ }
    return place;
  }
}
