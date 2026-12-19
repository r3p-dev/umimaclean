import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'
import { isOrderUnlocked } from '#helpers/unlocked_orders'
import OrderPhoto from '#models/order_photo'
import OrderPolicy from '#policies/order_policy'
import ProofPhotoService from '#services/proof_photo_service'

// PHOTO-2: serves proof photos to staff, the owner, the order's customer, and a session that
// unlocked the order (GUEST-4).
@inject()
export default class ProofPhotosController {
  constructor(protected proofPhotos: ProofPhotoService) {}

  async show({ params, bouncer, response, session }: HttpContext) {
    const id = Number(params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return response.notFound()
    }
    const photo = await OrderPhoto.query().where('id', id).preload('order').first()
    const canView =
      photo !== null &&
      (isOrderUnlocked(session, photo.orderId) ||
        (await bouncer.with(OrderPolicy).allows('view', photo.order)))
    // One answer for "no such photo" and "not yours", so nobody learns which photos exist.
    if (!canView) {
      throw new Exception('Foto bukti tidak ditemukan.', { status: 404 })
    }

    const file = await this.proofPhotos.openForServing(photo)
    response.header('Content-Type', file.mimeType)
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Cache-Control', 'private, max-age=3600')
    return response.stream(file.stream)
  }
}
