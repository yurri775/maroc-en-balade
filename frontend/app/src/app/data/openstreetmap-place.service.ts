import { Injectable } from '@angular/core';
import { MoroccanCity } from './morocco-cities';
import { OsmPlace } from './osm-place';
import { haversineDistanceMeters } from './geo-distance';

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
  remark?: string;
}

interface CachedPlaces {
  savedAt: number;
  places: OsmPlace[];
}

const OVERPASS_ENDPOINTS = [
  'https://ovp.dresel.systems/api-af/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const CACHE_DURATION_MS = 6 * 60 * 60 * 1000;
const CACHE_PREFIX = 'maroc-en-balade:osm-places:v7:';
const RESULT_LIMIT = 80;
const MIN_REQUEST_INTERVAL_MS = 1_000;
const REQUEST_TIMEOUT_MS = 45_000;

@Injectable({ providedIn: 'root' })
export class OpenStreetMapPlaceService {
  private lastRequestAt = 0;
  private requestQueue: Promise<void> = Promise.resolve();

  async findNearbyPlaces(city: MoroccanCity, radiusMeters: number): Promise<OsmPlace[]> {
    return this.enqueue(async () => {
      const cacheKey = this.cacheKey(city, radiusMeters);
      const cached = this.readCache(cacheKey);
      if (cached) return cached;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const saved = this.readCache(cacheKey, true);
        if (saved) return saved;
      }

      try {
        await this.waitForRequestSlot();
        const query = this.buildQuery(city, radiusMeters);
        const result = await this.fetchOverpass(query, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        const places = (result.elements ?? [])
          .map((element) => this.toPlace(element))
          .filter((place): place is OsmPlace => place !== undefined)
          .sort((left, right) => this.distanceFrom(city, left) - this.distanceFrom(city, right))
          .slice(0, 40);

        this.writeCache(cacheKey, places);
        return places;
      } catch (error) {
        const saved = this.readCache(cacheKey, true);
        if (saved) return saved;
        throw error;
      }
    });
  }

  private buildQuery(city: MoroccanCity, radiusMeters: number): string {
    const [lat, lon] = city.coordinates;
    return `
      [out:json][timeout:20];
      (
        nwr(around:${radiusMeters},${lat},${lon})["leisure"~"^(park|garden|nature_reserve|beach_resort)$"]["name"];
        nwr(around:${radiusMeters},${lat},${lon})["tourism"~"^(attraction|viewpoint|museum|gallery)$"]["name"];
        nwr(around:${radiusMeters},${lat},${lon})["tourism"~"^(hotel|hostel|guest_house|motel|apartment|camp_site)$"]["name"];
        nwr(around:${radiusMeters},${lat},${lon})["amenity"~"^(cafe|pharmacy|police)$"]["name"];
        nwr(around:${radiusMeters},${lat},${lon})["railway"="station"]["name"];
        nwr(around:${radiusMeters},${lat},${lon})["natural"="beach"]["name"];
      );
      out center tags ${RESULT_LIMIT};
    `;
  }

  private async fetchOverpass(query: string, init: RequestInit): Promise<OverpassResponse> {
    let lastError: unknown;
    let emptyResponse: OverpassResponse | undefined;
    for (const endpoint of OVERPASS_ENDPOINTS) {
      try {
        const response = await fetch(endpoint, {
          ...init,
          body: new URLSearchParams({ data: query }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}.`);
        const result = await response.json() as OverpassResponse;
        if (!Array.isArray(result.elements)) throw new Error('Overpass returned an invalid response.');
        if (result.elements.length > 0) return result;
        if (result.remark) throw new Error(`Overpass query incomplete: ${result.remark}`);
        emptyResponse = result;
        lastError = undefined;
      } catch (error) {
        lastError = error;
      }
    }
    if (emptyResponse && !lastError) return emptyResponse;
    throw lastError instanceof Error ? lastError : new Error('Overpass services are unavailable.');
  }

  private toPlace(element: OverpassElement): OsmPlace | undefined {
    const tags = element.tags ?? {};
    const name = tags['name:fr'] ?? tags['name'] ?? tags['name:ar'];
    const lat = element.lat ?? element.center?.lat;
    const lon = element.lon ?? element.center?.lon;
    if (!name || lat === undefined || lon === undefined) return undefined;

    if (tags['leisure']) {
      return {
        id: `${element.type}/${element.id}`,
        name,
        category: this.leisureLabel(tags['leisure']),
        kind: tags['leisure'] === 'beach_resort' ? 'beach' : 'green-space',
        lat,
        lon,
        osmType: element.type,
        osmId: element.id,
        wikidataId: this.wikidataId(tags['wikidata']),
        wikimediaCommons: this.commonsFile(tags['wikimedia_commons']),
        wikimediaCommonsCategory: this.commonsCategory(tags['wikimedia_commons']),
        sourceLabel: 'OpenStreetMap',
        sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      };
    }

    if (tags['tourism']) {
      return {
        id: `${element.type}/${element.id}`,
        name,
        category: this.tourismLabel(tags['tourism']),
        kind: 'visitor-place',
        lat,
        lon,
        osmType: element.type,
        osmId: element.id,
        wikidataId: this.wikidataId(tags['wikidata']),
        wikimediaCommons: this.commonsFile(tags['wikimedia_commons']),
        wikimediaCommonsCategory: this.commonsCategory(tags['wikimedia_commons']),
        sourceLabel: 'OpenStreetMap',
        sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      };
    }

    if (tags['natural'] === 'beach') {
      return {
        id: `${element.type}/${element.id}`,
        name,
        category: 'Plage',
        kind: 'beach',
        lat,
        lon,
        osmType: element.type,
        osmId: element.id,
        wikidataId: this.wikidataId(tags['wikidata']),
        wikimediaCommons: this.commonsFile(tags['wikimedia_commons']),
        wikimediaCommonsCategory: this.commonsCategory(tags['wikimedia_commons']),
        sourceLabel: 'OpenStreetMap',
        sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      };
    }

    const serviceCategory = this.serviceLabel(tags);
    if (serviceCategory) {
      return {
        id: `${element.type}/${element.id}`,
        name,
        category: serviceCategory,
        kind: 'visitor-place',
        lat,
        lon,
        osmType: element.type,
        osmId: element.id,
        wikidataId: this.wikidataId(tags['wikidata']),
        wikimediaCommons: this.commonsFile(tags['wikimedia_commons']),
        wikimediaCommonsCategory: this.commonsCategory(tags['wikimedia_commons']),
        sourceLabel: 'OpenStreetMap',
        sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
      };
    }

    return undefined;
  }

  private serviceLabel(tags: Record<string, string>): string | undefined {
    const amenityLabels: Record<string, string> = {
      cafe: 'Café',
      pharmacy: 'Pharmacie',
      police: 'Service de police',
    };
    return amenityLabels[tags['amenity']] ?? (tags['railway'] === 'station' ? 'Gare' : undefined);
  }

  private leisureLabel(value: string): string {
    const labels: Record<string, string> = {
      park: 'Parc',
      garden: 'Jardin',
      nature_reserve: 'Réserve naturelle',
      beach_resort: 'Plage aménagée',
    };
    return labels[value] ?? 'Espace de loisirs';
  }

  private tourismLabel(value: string): string {
    const labels: Record<string, string> = {
      attraction: 'Attraction touristique',
      viewpoint: 'Point de vue',
      museum: 'Musée',
      gallery: 'Galerie',
      hotel: 'Hébergement · hôtel',
      hostel: 'Hébergement · auberge',
      guest_house: 'Hébergement · maison d’hôtes',
      motel: 'Hébergement · motel',
      apartment: 'Hébergement · appartement',
      camp_site: 'Hébergement · camping',
    };
    return labels[value] ?? 'Lieu touristique';
  }

  private wikidataId(value: string | undefined): string | undefined {
    return value && /^Q\d+$/.test(value) ? value : undefined;
  }

  private commonsFile(value: string | undefined): string | undefined {
    if (!value || /^(category|creator|data):/i.test(value)) return undefined;
    return value.replace(/^file:/i, '').trim() || undefined;
  }

  private commonsCategory(value: string | undefined): string | undefined {
    if (!value || !/^category:/i.test(value)) return undefined;
    return value.replace(/^category:/i, '').trim() || undefined;
  }

  private distanceFrom(city: MoroccanCity, place: OsmPlace): number {
    return haversineDistanceMeters(city.coordinates, [place.lat, place.lon]);
  }

  private enqueue<T>(request: () => Promise<T>): Promise<T> {
    const queued = this.requestQueue.then(request, request);
    this.requestQueue = queued.then(() => undefined, () => undefined);
    return queued;
  }

  private cacheKey(city: MoroccanCity, radiusMeters: number): string {
    return `${CACHE_PREFIX}${city.coordinates[0]}:${city.coordinates[1]}:${radiusMeters}`;
  }

  private async waitForRequestSlot(): Promise<void> {
    const delay = Math.max(0, MIN_REQUEST_INTERVAL_MS - (Date.now() - this.lastRequestAt));
    if (delay > 0) await new Promise((resolve) => window.setTimeout(resolve, delay));
    this.lastRequestAt = Date.now();
  }

  private readCache(key: string, allowStale = false): OsmPlace[] | undefined {
    try {
      const cached = localStorage.getItem(key);
      if (!cached) return undefined;
      const parsed = JSON.parse(cached) as CachedPlaces;
      if (!Array.isArray(parsed.places)) return undefined;
      if (!allowStale && Date.now() - parsed.savedAt > CACHE_DURATION_MS) {
        return undefined;
      }
      return parsed.places;
    } catch {
      return undefined;
    }
  }

  private writeCache(key: string, places: OsmPlace[]): void {
    try {
      const cached: CachedPlaces = { savedAt: Date.now(), places };
      localStorage.setItem(key, JSON.stringify(cached));
    } catch {
      try {
        const oldEntries = Object.keys(localStorage)
          .filter((entry) => entry.startsWith(CACHE_PREFIX))
          .map((entry) => {
            try { return { entry, savedAt: (JSON.parse(localStorage.getItem(entry) ?? '{}') as CachedPlaces).savedAt ?? 0 }; }
            catch { return { entry, savedAt: 0 }; }
          })
          .sort((left, right) => left.savedAt - right.savedAt);
        for (const old of oldEntries.slice(0, Math.max(1, Math.ceil(oldEntries.length / 4)))) {
          localStorage.removeItem(old.entry);
        }
        localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), places } satisfies CachedPlaces));
      } catch {
        // The current results stay usable when browser storage is disabled or full.
      }
    }
  }
}
