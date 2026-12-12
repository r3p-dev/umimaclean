import { estimateStraightLineRoute, type GeoPoint } from '#helpers/geo'
import RoutingService from '#services/routing_service'

// OSRM's answers without the OSRM container: straight-line routes, so trip pages show a route line
// and ETA in tests. The unreachable case is tested on purpose in tests/unit/routing_service.spec.ts.
export class FakeRoutingService extends RoutingService {
  override async tableDurations(points: GeoPoint[]) {
    if (points.length < 2) return null
    return points.map((from) =>
      points.map((to) => estimateStraightLineRoute(from, to).durationSeconds)
    )
  }

  override async route(from: GeoPoint, to: GeoPoint) {
    const { distanceMeters, durationSeconds, geometry } = estimateStraightLineRoute(from, to)
    return { distanceMeters, durationSeconds, geometry }
  }
}

export const fakeRouting = new FakeRoutingService()
