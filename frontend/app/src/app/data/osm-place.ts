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
  wikimediaCommons?: string;
  wikimediaCommonsCategory?: string;
  photo?: PlacePhoto;
  sourceLabel: string;
  sourceUrl: string;
  backendPlaceId?: string;
}

export interface PlacePhoto {
  thumbnailUrl: string;
  sourceUrl: string;
  credit: string;
  license: string;
}
