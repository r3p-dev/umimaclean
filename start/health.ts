import db from '@adonisjs/lucid/services/db'
import { DbCheck } from '@adonisjs/lucid/database'
import { DiskSpaceCheck, HealthChecks, MemoryHeapCheck } from '@adonisjs/core/health'

// The readiness report (D143): the database, the disk that holds uploads, and the heap.
// The container's liveness probe never runs these, so a database blip does not restart the app.
export const healthChecks = new HealthChecks().register([
  new DiskSpaceCheck(),
  // AdonisJS's default fails at 300 MB, which server-side rendering passes in normal use.
  new MemoryHeapCheck().warnWhenExceeds('500 mb').failWhenExceeds('1 gb'),
  new DbCheck(db.connection()),
])
