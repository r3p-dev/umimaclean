import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import { ActivityCategory, ActivityCategoryLabel } from '#enums/activity_category_enum'
import { OrderStatus } from '#enums/order_status_enum'
import { PaymentStatus } from '#enums/payment_status_enum'
import { Role, STAFF_ROLES } from '#enums/role_enum'
import { ZONE } from '#helpers/opening_hours'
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
}
