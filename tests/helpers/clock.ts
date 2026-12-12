import { DateTime, Settings } from 'luxon'
import { ZONE } from '#helpers/opening_hours'

// The suite's "now": a Wednesday at 10:00 Jakarta time, when the store is open and tomorrow is
// a pickup day. Tests no longer change result with the weekday or hour they run at (D136).
export const TEST_START = DateTime.fromISO('2027-03-10T10:00:00', { zone: ZONE })

const realNow = Settings.now

// Moves Luxon's clock to TEST_START but lets it keep running, so durations (OTP expiry,
// rate-limit windows, 15-minute QRIS) still pass in real time.
export function startTestClock() {
  const realStartMs = Date.now()
  Settings.now = () => TEST_START.toMillis() + (Date.now() - realStartMs)
}

export function stopTestClock() {
  Settings.now = realNow
}
