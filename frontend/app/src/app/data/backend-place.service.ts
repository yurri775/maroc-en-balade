import { Injectable } from '@angular/core';
import { MoroccanCity } from './morocco-cities';
import { OsmPlace } from './osm-place';

const REQUEST_TIMEOUT_MS = 10_000;

interface BackendPlace {
  id: string;
  name: string;
  category: 'PARK' | 'GARDEN' | 'BEACH' | 'TOURIST_ATTRACTION' | 'MUSEUM' | 'VIEWPOINT' | 'NATURE_RESERVE' | 'GALLERY' | 'ACCOMMODATION' | 'OTHER';
  location: { latitude: number; longitude: number };
  wikidataId?: string;
  wikimediaCommons?: string;
  wikimediaCommonsCategory?: string;
  source: string;
}

@Injectable({ providedIn: 'root' })
export class BackendPlaceService {
  async findNearbyPlaces(city: MoroccanCity, radiusMeters: number): Promise<OsmPlace[]> {
    const [lat, lon] = city.coordinates;
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon), radius: String(radiusMeters) });
    const response = await fetch(`/api/places?${params}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`L'API a répondu avec le code ${response.status}.`);

    const places = (await response.json()) as BackendPlace[];
    return places.map((place) => this.toMapPlace(place));
  }

  async searchByName(query: string, signal?: AbortSignal): Promise<OsmPlace[]> {
    const params = new URLSearchParams({ q: query.trim(), limit: '40' });
    const response = await fetch(`/api/places/search?${params}`, {
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
        : AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`L'API a répondu avec le code ${response.status}.`);
    const places = (await response.json()) as BackendPlace[];
    return places.map((place) => this.toMapPlace(place));
  }

  private toMapPlace(place: BackendPlace): OsmPlace {
    const lat = place.location.latitude;
    const lon = place.location.longitude;
    const osmSource = place.source.match(/^OpenStreetMap\/([NWR])\/(\d+)$/);
    return {
      id: `backend/${place.id}`,
      backendPlaceId: place.id,
      name: place.name,
      category: this.categoryLabel(place.category),
      kind: this.mapKind(place.category),
      lat,
      lon,
      osmType: osmSource ? this.osmType(osmSource[1]) : undefined,
      osmId: osmSource ? Number(osmSource[2]) : undefined,
      wikidataId: place.wikidataId,
      wikimediaCommons: place.wikimediaCommons,
      wikimediaCommonsCategory: place.wikimediaCommonsCategory,
      sourceLabel: place.source.includes('OpenStreetMap') ? 'OpenStreetMap' : place.source,
      sourceUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`,
    };
  }

  private osmType(value: string): NonNullable<OsmPlace['osmType']> {
    if (value === 'N') return 'node';
    if (value === 'W') return 'way';
    return 'relation';
  }

  private mapKind(category: BackendPlace['category']): OsmPlace['kind'] {
    if (category === 'PARK' || category === 'GARDEN' || category === 'NATURE_RESERVE') return 'green-space';
    if (category === 'BEACH') return 'beach';
    return 'visitor-place';
  }

  private categoryLabel(category: BackendPlace['category']): string {
    const labels: Record<BackendPlace['category'], string> = {
      PARK: 'Parc',
      GARDEN: 'Jardin',
      BEACH: 'Plage',
      TOURIST_ATTRACTION: 'Lieu touristique',
      MUSEUM: 'Musée',
      VIEWPOINT: 'Point de vue',
      NATURE_RESERVE: 'Reserve naturelle',
      GALLERY: 'Galerie',
      ACCOMMODATION: 'Hebergement',
      OTHER: 'Autre lieu',
    };
    return labels[category];
  }

}
