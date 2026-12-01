// Skip reasons for courier trips (STAFF-5).
export const SkipReason = {
  UNREACHABLE: 'unreachable',
  NOT_HOME: 'not_home',
  ROAD_CLOSED: 'road_closed',
  INACCESSIBLE: 'inaccessible',
  VEHICLE_ISSUE: 'vehicle_issue',
  OTHER: 'other',
} as const

export type SkipReason = (typeof SkipReason)[keyof typeof SkipReason]

export const SkipReasonLabel: Record<SkipReason, string> = {
  [SkipReason.UNREACHABLE]: 'Pelanggan tidak bisa dihubungi (±15 menit)',
  [SkipReason.NOT_HOME]: 'Pelanggan tidak ada di lokasi',
  [SkipReason.ROAD_CLOSED]: 'Jalan ditutup / masalah rute',
  [SkipReason.INACCESSIBLE]: 'Lokasi tidak bisa diakses',
  [SkipReason.VEHICLE_ISSUE]: 'Kendaraan bermasalah',
  [SkipReason.OTHER]: 'Lainnya',
}
