export type LatitudeLongitude = readonly [latitude: number, longitude: number];

const EARTH_MEAN_RADIUS_METERS = 6_371_008.8;

/** Great-circle distance, with numerical clamping for antipodal/near-identical points. */
export function haversineDistanceMeters(from: LatitudeLongitude, to: LatitudeLongitude): number {
  const radians = Math.PI / 180;
  const latitudeDelta = (to[0] - from[0]) * radians;
  const longitudeDelta = (to[1] - from[1]) * radians;
  const fromLatitude = from[0] * radians;
  const toLatitude = to[0] * radians;
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2;
  const bounded = Math.min(1, Math.max(0, haversine));
  return 2 * EARTH_MEAN_RADIUS_METERS * Math.atan2(Math.sqrt(bounded), Math.sqrt(1 - bounded));
}
