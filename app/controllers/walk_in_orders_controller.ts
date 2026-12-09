import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'
import { ReturnMethod } from '#enums/return_method_enum'
import { mapTiles } from '#helpers/map'
import { fieldError } from '#helpers/validation'
import AreaService from '#services/area_service'
import OrderService from '#services/order_service'
import SettingService from '#services/setting_service'
import ServiceAreaShapeTransformer from '#transformers/service_area_shape_transformer'
import { lookupWalkInCustomerValidator, placeWalkInValidator } from '#validators/walk_in_validator'

// STAFF-12, STAFF-13: new walk-in intake at `/staf/transaksi`.
@inject()
export default class WalkInOrdersController {
  constructor(
    protected orderService: OrderService,
    protected areaService: AreaService,
    protected settings: SettingService
  ) {}

  async create({ inertia }: HttpContext) {
    const [shapes, store] = await Promise.all([
      this.areaService.getAreaShapes(),
      this.settings.getStoreSettings(),
    ])
    const { tilesUrl, devWarning } = mapTiles()

    return inertia.render('staff/walk_in', {
      shapes: ServiceAreaShapeTransformer.transform(shapes.filter((area) => area.isActive)),
      tilesUrl,
      devWarning,
      shopCenter: { lat: store.lat, lng: store.lng },
    })
  }

  async lookupCustomer({ request, response }: HttpContext) {
    const { phone } = await lookupWalkInCustomerValidator.validate(request.qs())
    const result = await this.orderService.lookupWalkInCustomerByPhone(phone)
    return response.ok(result)
  }

  async store({ auth, request, response, session }: HttpContext) {
    const payload = await request.validateUsing(placeWalkInValidator)
    const photos = request.files('photos', {
      size: '8mb',
      extnames: ['jpg', 'jpeg', 'png', 'webp'],
    })

    if (photos.length < 1 || photos.length > 3) {
      fieldError('photos', 'Ambil 1 sampai 3 foto penerimaan barang.', 'photos.range')
    }
    const invalidPhoto = photos.find((file) => !file.isValid)
    if (invalidPhoto) {
      fieldError(
        'photos',
        invalidPhoto.errors[0]?.message ?? 'Format atau ukuran foto tidak valid.',
        'photos.invalid'
      )
    }

    const isDelivery = payload.returnMethod === ReturnMethod.DELIVERY
    const usePrimary = isDelivery && payload.deliveryAddressMode === 'primary'
    const useTyped = isDelivery && !usePrimary

    if (
      useTyped &&
      (!payload.deliveryAddressText ||
        payload.deliveryLat === undefined ||
        payload.deliveryLng === undefined)
    ) {
      fieldError(
        'deliveryAddressText',
        'Alamat antar dan titik peta wajib diisi.',
        'deliveryAddress.required'
      )
    }

    const { order } = await this.orderService.placeWalkInOrder(auth.user!, {
      phone: payload.phone,
      name: payload.name,
      shoeCount: payload.shoeCount,
      bagCount: payload.bagCount,
      helmetCount: payload.helmetCount,
      returnMethod: payload.returnMethod,
      deliveryAddressId: usePrimary ? (payload.deliveryAddressId ?? null) : null,
      deliveryAddress: useTyped
        ? {
            addressText: payload.deliveryAddressText!,
            details: payload.deliveryDetails ?? null,
            lat: payload.deliveryLat!,
            lng: payload.deliveryLng!,
            street: payload.deliveryStreet ?? null,
            kelurahan: payload.deliveryKelurahan ?? null,
          }
        : null,
      note: payload.note ?? null,
      photos,
      requestKey: payload.requestKey,
    })

    session.flash(
      'success',
      `Pesanan walk-in ${order.number()} dibuat. Lanjutkan pemeriksaan barang.`
    )
    return response.redirect().toRoute('staff.process.inspect', { id: order.id })
  }
}
