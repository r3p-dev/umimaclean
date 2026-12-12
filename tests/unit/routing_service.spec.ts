import { test } from '@japa/runner'
import RoutingService from '#services/routing_service'
import env from '#start/env'

const BANDUNG = { lat: -6.9175, lng: 107.6191 }
const DAGO = { lat: -6.885, lng: 107.6134 }

test.group('RoutingService with OSRM unreachable (STAFF-6, STAFF-7, NFR-4)', (group) => {
  group.each.setup(() => {
    const realUrl = env.get('OSRM_URL')
    // Nothing listens on this port, so the connection is refused at once.
    env.set('OSRM_URL', 'http://127.0.0.1:59999')
    return () => env.set('OSRM_URL', realUrl ?? '')
  })

  test('the queue order and the route answer null, so callers fall back to estimates', async ({
    assert,
  }) => {
    const service = new RoutingService()
    assert.isNull(await service.tableDurations([BANDUNG, DAGO]))
    assert.isNull(await service.route(BANDUNG, DAGO))
  })
})
