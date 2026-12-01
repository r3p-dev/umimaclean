export type GeoPoint = {
  lat: number
  lng: number
}

const EARTH_RADIUS_METERS = 6_371_000
// Conservative urban motorbike average speed for straight-line fallback estimates (STAFF-7).
const FALLBACK_SPEED_METERS_PER_SECOND = 25_000 / 3600

function toRadians(degrees: number) {
  return (degrees * Math.PI) / 180
}

export function haversineMeters(from: GeoPoint, to: GeoPoint): number {
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const lat1 = toRadians(from.lat)
  const lat2 = toRadians(to.lat)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(EARTH_RADIUS_METERS * c)
}

export function estimateStraightLineRoute(from: GeoPoint, to: GeoPoint) {
  const distanceMeters = haversineMeters(from, to)
  const durationSeconds = Math.max(
    60,
    Math.round(distanceMeters / FALLBACK_SPEED_METERS_PER_SECOND)
  )
  return {
    distanceMeters,
    durationSeconds,
    geometry: [
      [from.lng, from.lat],
      [to.lng, to.lat],
    ] as [number, number][],
    isEstimate: true as const,
  }
}
