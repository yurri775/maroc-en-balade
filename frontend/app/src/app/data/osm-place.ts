export interface OsmPlace {
  id: string;
  name: string;
  category: string;
  kind: 'green-space' | 'visitor-place' | 'beach';
  lat: number;
  lon: number;
  osmType?: 'node' | 'way' | 'relation';
  osmId?: number;
  wikidataId?: string;
  sourceLabel: string;
  sourceUrl: string;
  backendPlaceId?: string;
}
