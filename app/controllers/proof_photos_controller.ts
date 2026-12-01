import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import OrderPhoto from '#models/order_photo'
import OrderPolicy from '#policies/order_policy'
import ProofPhotoService from '#services/proof_photo_service'

// PHOTO-2: serves proof photos only to signed-in users allowed to see that order.
@inject()
export default class ProofPhotosController {
  constructor(protected proofPhotos: ProofPhotoService) {}

  async show({ params, bouncer, response }: HttpContext) {
    const id = Number(params.id)
    if (!Number.isInteger(id) || id <= 0) {
      return response.notFound()
    }
    const photo = await OrderPhoto.query().where('id', id).preload('order').firstOrFail()
    await bouncer.with(OrderPolicy).authorize('view', photo.order)

    const file = await this.proofPhotos.openForServing(photo)
    response.header('Content-Type', file.mimeType)
    response.header('X-Content-Type-Options', 'nosniff')
    response.header('Cache-Control', 'private, max-age=3600')
    return response.stream(file.stream)
  }
}
