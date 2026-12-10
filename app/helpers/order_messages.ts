import type { DateTime } from 'luxon'
import env from '#start/env'
import { formatRupiah } from '#helpers/money'
import { displayTime } from '#helpers/opening_hours'
import { normalizePhone } from '#helpers/phone'

type ReceivedOrder = {
  id: number
  number: string
  pickupDate: DateTime
  pickupStartsAt: string
  pickupEndsAt: string
}

// Reusable wa.me click-to-chat builder for MSG-1.* when automated WhatsApp sending is disabled.
export function whatsappMessageUrl(phone: string, text: string): string {
  return `https://wa.me/${normalizePhone(phone)}?text=${encodeURIComponent(text)}`
}

// MSG-1.1, the online version (M5a decision 4 + M5b order link).
export function orderReceivedText(customerName: string, order: ReceivedOrder) {
  const day = order.pickupDate.setLocale('id').toFormat('cccc, d LLL yyyy')
  const slot = `${displayTime(order.pickupStartsAt)}–${displayTime(order.pickupEndsAt)}`
  const baseUrl = env.get('APP_URL').replace(/\/$/, '')
  return `Halo ${customerName}, pesanan ${order.number} sudah kami terima. Penjemputan: ${day}, ${slot}. Ikuti pesanan: ${baseUrl}/pesanan/${order.id}`
}

// MSG-1.1, the walk-in version (GUEST-9): sent after counter payment; link opens 4-digit unlock (GUEST-4).
export function walkInReceivedText(order: { id: number; number: string }, amountPaid: number) {
  const baseUrl = env.get('APP_URL').replace(/\/$/, '')
  return `Pembayaran pesanan ${order.number} sebesar ${formatRupiah(amountPaid)} telah kami terima. Ikuti pesanan: ${baseUrl}/pesanan/${order.id}`
}

// MSG-1.2: sent when a pickup trip starts.
export function courierOnTheWayText(order: { id: number; number: string }) {
  const baseUrl = env.get('APP_URL').replace(/\/$/, '')
  return `Kurir UmimaClean sedang menuju lokasi Anda untuk menjemput pesanan ${order.number}. Ikuti pesanan: ${baseUrl}/pesanan/${order.id}`
}

// MSG-1.3 (online orders only): sent when inspection is saved and the bill is ready.
export function billReadyText(order: { id: number; number: string }, total: number) {
  const baseUrl = env.get('APP_URL').replace(/\/$/, '')
  return `Tagihan pesanan ${order.number} sudah siap, total ${formatRupiah(total)}. Rincian dan pembayaran: ${baseUrl}/pesanan/${order.id}`
}

// MSG-1.4 (PAY-6, online orders only): payment reminder while awaiting_payment.
export function paymentReminderText(order: { id: number; number: string }, total: number) {
  const baseUrl = env.get('APP_URL').replace(/\/$/, '')
  return `Pengingat pembayaran pesanan ${order.number} sebesar ${formatRupiah(total)}. Rincian dan pembayaran: ${baseUrl}/pesanan/${order.id}/bayar`
}

// MSG-1.5 (OWN-3): sent when the owner cancels an order the customer was already told about.
export function cancelledByShopText(order: { id: number; number: string }, reason: string) {
  return `Mohon maaf, pesanan ${order.number} dibatalkan oleh toko. Alasan: ${reason}. Jika ada pertanyaan, silakan hubungi kami melalui WhatsApp.`
}

// MSG-1.6 (OWN-14): come-back reminder sent only when the owner explicitly triggers it.
export function comeBackReminderText(customerName: string, storeName: string) {
  return `Halo ${customerName}, sudah lama tidak mampir ke ${storeName}. Sepatu, tas, atau helm butuh perawatan? Yuk pesan penjemputan atau mampir ke toko kami!`
}
