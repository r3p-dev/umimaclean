import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { ActivityCategory, ActivityCategoryLabel } from '#enums/activity_category_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { Role, STAFF_ROLES } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
import { maskPhone } from '#helpers/phone'
import ActivityLog from '#models/activity_log'
import SettingService from '#services/setting_service'

export type ActivityLogItem = {
  id: number
  actorName: string
  actorRole: string | null
  category: string
  categoryLabel: string
  action: string
  description: string
  isSensitive: boolean
  orderId: number | null
  orderNumber: string | null
  createdAtIso: string
  createdAtLabel: string
}

export type ActivityLogPage = {
  items: ActivityLogItem[]
  meta: {
    total: number
    perPage: number
    currentPage: number
    lastPage: number
  }
}

export type ServiceReportRow = {
  serviceName: string
  itemCount: number
  totalRevenue: number
}

export type OwnerSummary = {
  today: {
    revenue: number
    paidTransactions: number
    ordersCreated: number
    averagePerTransaction: number
  }
  servicesReport: ServiceReportRow[]
  inactiveCustomers: {
    count: number
    thresholdDays: number
  }
  latestActivity: ActivityLogItem[]
}

export type CustomerSegment = 'new' | 'active' | 'inactive'

export type OwnerCustomerRow = {
  id: number
  fullName: string
  phoneMasked: string
  isRegistered: boolean
  area: string | null
  paidOrderCount: number
  totalSpent: number
  moneyHeld: number
  firstPaidAtIso: string | null
  firstPaidAtLabel: string | null
  lastPaidAtIso: string | null
  lastPaidAtLabel: string | null
  lastRemindedAtIso: string | null
  lastRemindedAtLabel: string | null
  segment: CustomerSegment | null
  segmentLabel: string
}

export type OwnerCustomerListPage = {
  items: OwnerCustomerRow[]
  thresholdDays: number
  segmentCounts: {
    all: number
    inactive: number
    active: number
    new: number
    none: number
  }
  meta: {
    total: number
    perPage: number
    currentPage: number
    lastPage: number
  }
}

const VALID_CATEGORIES = new Set<string>(Object.values(ActivityCategory))

function formatOrderNumber(orderId: number | null): string | null {
  if (orderId === null) {
    return null
  }
  return `UMC-${String(orderId).padStart(5, '0')}`
}

@inject()
export default class OwnerReportService {
  constructor(private settingService: SettingService) {}

  /**
   * Lists staff and owner activity logs (OWN-1), excluding customer actions.
   */
  async listActivityLogs(options: {
    category?: string | null
    page?: number
    perPage?: number
  }): Promise<ActivityLogPage> {
    const page = Math.max(1, options.page ?? 1)
    const perPage = Math.min(100, Math.max(1, options.perPage ?? 25))
    const category =
      options.category && VALID_CATEGORIES.has(options.category) ? options.category : null

    const query = ActivityLog.query()
      .where((builder) => {
        builder.whereNull('user_id').orWhereIn(
          'user_id',
          db
            .from('users')
            .select('id')
            .whereIn('role', [...STAFF_ROLES])
        )
      })
      .preload('user', (userQuery) => {
        userQuery.select('id', 'fullName', 'role')
      })
      .orderBy('createdAt', 'desc')
      .orderBy('id', 'desc')

    if (category) {
      query.where('category', category)
    }

    const paginated = await query.paginate(page, perPage)
    const items: ActivityLogItem[] = paginated.all().map((log) => {
      const createdJakarta = log.createdAt.setZone(ZONE).setLocale('id')
      return {
        id: log.id,
        actorName: log.user?.fullName ?? 'Staf Dihapus',
        actorRole: log.user?.role ?? null,
        category: log.category,
        categoryLabel: ActivityCategoryLabel[log.category as ActivityCategory] ?? log.category,
        action: log.action,
        description: log.description,
        isSensitive: log.isSensitive,
        orderId: log.orderId,
        orderNumber: formatOrderNumber(log.orderId),
        createdAtIso: log.createdAt.toISO() ?? '',
        createdAtLabel: createdJakarta.toFormat('d LLL yyyy, HH.mm'),
      }
    })

    return {
      items,
      meta: {
        total: paginated.total,
        perPage: paginated.perPage,
        currentPage: paginated.currentPage,
        lastPage: paginated.lastPage,
      },
    }
  }

  /**
   * Computes owner dashboard summary metrics (OWN-2) using Asia/Jakarta day boundaries.
   */
  async getSummary(now: DateTime = DateTime.now()): Promise<OwnerSummary> {
    const jakartaNow = now.setZone(ZONE)
    const todayStart = jakartaNow.startOf('day')
    const tomorrowStart = todayStart.plus({ days: 1 })
    const thirtyDaysStart = todayStart.minus({ days: 29 })

    const todayStartDate = todayStart.toJSDate()
    const tomorrowStartDate = tomorrowStart.toJSDate()
    const thirtyDaysStartDate = thirtyDaysStart.toJSDate()

    const paymentStats = await db
      .from('payments')
      .where('status', PaymentStatus.PAID)
      .where('paid_at', '>=', todayStartDate)
      .where('paid_at', '<', tomorrowStartDate)
      .count('* as paidTransactions')
      .sum('amount as revenue')
      .first()

    const orderStats = await db
      .from('orders')
      .whereNot('status', OrderStatus.CANCELLED)
      .where('created_at', '>=', todayStartDate)
      .where('created_at', '<', tomorrowStartDate)
      .count('* as ordersCreated')
      .first()

    const serviceRows = await db
      .from('bill_lines')
      .innerJoin('bills', 'bills.id', 'bill_lines.bill_id')
      .innerJoin('payments', 'payments.order_id', 'bills.order_id')
      .whereNull('bills.replaced_at')
      .where('payments.status', PaymentStatus.PAID)
      .where('payments.paid_at', '>=', thirtyDaysStartDate)
      .where('payments.paid_at', '<', tomorrowStartDate)
      .groupBy('bill_lines.service_name')
      .select('bill_lines.service_name as serviceName')
      .count('* as itemCount')
      .sum('bill_lines.charged_price as totalRevenue')
      .orderBy('totalRevenue', 'desc')
      .orderBy('itemCount', 'desc')
      .limit(5)

    const thresholdDays = await this.settingService.getInactiveCustomerDays()

    const revenue = Number(paymentStats?.revenue ?? 0)
    const paidTransactions = Number(paymentStats?.paidTransactions ?? 0)
    const ordersCreated = Number(orderStats?.ordersCreated ?? 0)
    const averagePerTransaction = paidTransactions > 0 ? Math.round(revenue / paidTransactions) : 0

    const servicesReport: ServiceReportRow[] = serviceRows.map((row) => ({
      serviceName: String(row.serviceName),
      itemCount: Number(row.itemCount ?? 0),
      totalRevenue: Number(row.totalRevenue ?? 0),
    }))

    const inactiveCutoff = jakartaNow.minus({ days: thresholdDays }).toJSDate()
    // Includes passwordless walk-in customer accounts (D124) that have a paid payment; OWN-14 reminds them.
    const inactiveSubquery = db
      .from('users')
      .innerJoin('orders', 'orders.user_id', 'users.id')
      .innerJoin('payments', 'payments.order_id', 'orders.id')
      .where('users.role', Role.CUSTOMER)
      .where('payments.status', PaymentStatus.PAID)
      .groupBy('users.id')
      .havingRaw('MAX(payments.paid_at) < ?', [inactiveCutoff])
      .select('users.id')

    const inactiveCountRow = await db
      .from(inactiveSubquery.as('inactive_customers'))
      .count('* as total')
      .first()

    const latestActivity = await this.listActivityLogs({ page: 1, perPage: 10 })

    return {
      today: {
        revenue,
        paidTransactions,
        ordersCreated,
        averagePerTransaction,
      },
      servicesReport,
      inactiveCustomers: {
        count: Number(inactiveCountRow?.total ?? 0),
        thresholdDays,
      },
      latestActivity: latestActivity.items,
    }
  }

  /**
   * Lists customers with paid-order aggregates, money held, primary area, segments, and server-side
   * search/filter/pagination (OWN-6, D126, D131).
   */
  async listCustomers(options: {
    search?: string | null
    segment?: string | null
    thresholdDays?: number | null
    page?: number
    perPage?: number
    now?: DateTime
  }): Promise<OwnerCustomerListPage> {
    const jakartaNow = (options.now ?? DateTime.now()).setZone(ZONE)
    const defaultThreshold = await this.settingService.getInactiveCustomerDays()
    const thresholdDays =
      options.thresholdDays && [30, 60, 90, 180].includes(options.thresholdDays)
        ? options.thresholdDays
        : defaultThreshold

    const inactiveCutoff = jakartaNow.minus({ days: thresholdDays }).toJSDate()
    const newCutoff = jakartaNow.minus({ days: 30 }).toJSDate()

    const page = Math.max(1, options.page ?? 1)
    const perPage = Math.min(100, Math.max(1, options.perPage ?? 25))
    const search = options.search?.trim() ?? ''
    const segment =
      options.segment && ['all', 'inactive', 'active', 'new', 'none'].includes(options.segment)
        ? options.segment
        : 'all'

    const statsSubquery = db
      .from('orders')
      .innerJoin('payments', 'payments.order_id', 'orders.id')
      .groupBy('orders.user_id')
      .select('orders.user_id as user_id')
      .select(
        db.raw(`COUNT(*) FILTER (WHERE payments.status = ?) as paid_order_count`, [
          PaymentStatus.PAID,
        ])
      )
      .select(
        db.raw(
          `COALESCE(SUM(payments.amount) FILTER (WHERE payments.status = ?), 0) as total_spent`,
          [PaymentStatus.PAID]
        )
      )
      .select(
        db.raw(
          `COALESCE(SUM(payments.amount) FILTER (WHERE payments.status IN (?, ?)), 0) as money_held`,
          [PaymentStatus.REFUND_DUE, PaymentStatus.AMOUNT_MISMATCH]
        )
      )
      .select(
        db.raw(`MIN(payments.paid_at) FILTER (WHERE payments.status = ?) as first_paid_at`, [
          PaymentStatus.PAID,
        ])
      )
      .select(
        db.raw(`MAX(payments.paid_at) FILTER (WHERE payments.status = ?) as last_paid_at`, [
          PaymentStatus.PAID,
        ])
      )

    function buildBaseQuery() {
      const query = db
        .from('users')
        .with('stats', statsSubquery)
        .leftJoin('stats', 'stats.user_id', 'users.id')
        .leftJoin('customer_addresses', (join) => {
          join
            .on('customer_addresses.user_id', 'users.id')
            .andOnVal('customer_addresses.is_primary', true)
        })
        .where('users.role', Role.CUSTOMER)

      if (search.length > 0) {
        const digits = search.replace(/\D/g, '')
        const normalizedDigits = digits.startsWith('0') ? `62${digits.slice(1)}` : digits
        query.where((builder) => {
          builder.whereILike('users.full_name', `%${search}%`)
          if (digits.length > 0) {
            builder
              .orWhere('users.phone', 'like', `%${digits}%`)
              .orWhere('users.phone', 'like', `%${normalizedDigits}%`)
          }
        })
      }

      return query
    }

    const countsRow = await db
      .from('users')
      .with('stats', statsSubquery)
      .leftJoin('stats', 'stats.user_id', 'users.id')
      .where('users.role', Role.CUSTOMER)
      .select(db.raw('COUNT(*) as all_count'))
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE stats.last_paid_at IS NOT NULL AND stats.last_paid_at < ?) as inactive_count',
          [inactiveCutoff]
        )
      )
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE stats.last_paid_at IS NOT NULL AND stats.last_paid_at >= ? AND stats.first_paid_at < ?) as active_count',
          [inactiveCutoff, newCutoff]
        )
      )
      .select(
        db.raw(
          'COUNT(*) FILTER (WHERE stats.first_paid_at IS NOT NULL AND stats.first_paid_at >= ?) as new_count',
          [newCutoff]
        )
      )
      .select(db.raw('COUNT(*) FILTER (WHERE stats.first_paid_at IS NULL) as none_count'))
      .first()

    const filteredQuery = buildBaseQuery()
    if (segment === 'inactive') {
      filteredQuery
        .whereNotNull('stats.last_paid_at')
        .where('stats.last_paid_at', '<', inactiveCutoff)
    } else if (segment === 'active') {
      filteredQuery
        .whereNotNull('stats.last_paid_at')
        .where('stats.last_paid_at', '>=', inactiveCutoff)
        .where('stats.first_paid_at', '<', newCutoff)
    } else if (segment === 'new') {
      filteredQuery
        .whereNotNull('stats.first_paid_at')
        .where('stats.first_paid_at', '>=', newCutoff)
    } else if (segment === 'none') {
      filteredQuery.whereNull('stats.first_paid_at')
    }

    const totalRow = await filteredQuery.clone().count('* as total').first()
    const total = Number(totalRow?.total ?? 0)
    const lastPage = Math.max(1, Math.ceil(total / perPage))
    const currentPage = Math.min(page, lastPage)

    const rows = await filteredQuery
      .select(
        'users.id',
        'users.full_name as fullName',
        'users.phone',
        db.raw('(users.password IS NOT NULL) as "isRegistered"'),
        'users.last_reminded_at as lastRemindedAt',
        'customer_addresses.kecamatan as area',
        db.raw('COALESCE(stats.paid_order_count, 0) as "paidOrderCount"'),
        db.raw('COALESCE(stats.total_spent, 0) as "totalSpent"'),
        db.raw('COALESCE(stats.money_held, 0) as "moneyHeld"'),
        'stats.first_paid_at as firstPaidAt',
        'stats.last_paid_at as lastPaidAt'
      )
      .orderByRaw('stats.last_paid_at DESC NULLS LAST')
      .orderBy('users.id', 'desc')
      .limit(perPage)
      .offset((currentPage - 1) * perPage)

    const items: OwnerCustomerRow[] = rows.map((row) => {
      const firstPaid = row.firstPaidAt
        ? DateTime.fromJSDate(new Date(row.firstPaidAt)).setZone(ZONE).setLocale('id')
        : null
      const lastPaid = row.lastPaidAt
        ? DateTime.fromJSDate(new Date(row.lastPaidAt)).setZone(ZONE).setLocale('id')
        : null
      const lastReminded = row.lastRemindedAt
        ? DateTime.fromJSDate(new Date(row.lastRemindedAt)).setZone(ZONE).setLocale('id')
        : null

      let rowSegment: CustomerSegment | null = null
      let segmentLabel = 'Belum ada pesanan lunas'
      if (firstPaid && lastPaid) {
        if (firstPaid.toJSDate() >= newCutoff) {
          rowSegment = 'new'
          segmentLabel = 'Baru (30 hari)'
        } else if (lastPaid.toJSDate() < inactiveCutoff) {
          rowSegment = 'inactive'
          segmentLabel = 'Tidak aktif'
        } else {
          rowSegment = 'active'
          segmentLabel = 'Aktif'
        }
      }

      return {
        id: Number(row.id),
        fullName: String(row.fullName),
        phoneMasked: maskPhone(String(row.phone)),
        isRegistered: Boolean(row.isRegistered),
        area: row.area ? String(row.area) : null,
        paidOrderCount: Number(row.paidOrderCount ?? 0),
        totalSpent: Number(row.totalSpent ?? 0),
        moneyHeld: Number(row.moneyHeld ?? 0),
        firstPaidAtIso: firstPaid?.toISO() ?? null,
        firstPaidAtLabel: firstPaid ? firstPaid.toFormat('d LLL yyyy') : null,
        lastPaidAtIso: lastPaid?.toISO() ?? null,
        lastPaidAtLabel: lastPaid ? lastPaid.toFormat('d LLL yyyy') : null,
        lastRemindedAtIso: lastReminded?.toISO() ?? null,
        lastRemindedAtLabel: lastReminded ? lastReminded.toFormat('d LLL yyyy, HH.mm') : null,
        segment: rowSegment,
        segmentLabel,
      }
    })

    return {
      items,
      thresholdDays,
      segmentCounts: {
        all: Number(countsRow?.all_count ?? 0),
        inactive: Number(countsRow?.inactive_count ?? 0),
        active: Number(countsRow?.active_count ?? 0),
        new: Number(countsRow?.new_count ?? 0),
        none: Number(countsRow?.none_count ?? 0),
      },
      meta: {
        total,
        perPage,
        currentPage,
        lastPage,
      },
    }
  }
}
