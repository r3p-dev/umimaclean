import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { MultipartFile } from '@adonisjs/core/bodyparser'
import { Exception } from '@adonisjs/core/exceptions'
import app from '@adonisjs/core/services/app'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'
import type { PhotoKind } from '#enums/photo_kind_enum'
import { fieldError } from '#helpers/validation'
import type Order from '#models/order'
import OrderPhoto from '#models/order_photo'
import type User from '#models/user'
import env from '#start/env'

export const MAX_PROOF_PHOTO_BYTES = 8 * 1024 * 1024

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

function detectMimeFromHeader(header: Buffer): string | null {
  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return 'image/jpeg'
  }
  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47 &&
    header[4] === 0x0d &&
    header[5] === 0x0a &&
    header[6] === 0x1a &&
    header[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (
    header.length >= 12 &&
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

// Proof photos (PHOTO-1, PHOTO-2): stored outside `public/` under `UPLOAD_DIR`, validated by
// size and magic bytes, and served only to authorized signed-in users.
export default class ProofPhotoService {
  storageRoot(): string {
    const configured =
      env.get('UPLOAD_DIR') ?? (app.inTest ? 'tmp/test-uploads' : 'storage/uploads')
    const rootDir = fileURLToPath(app.appRoot)
    return path.resolve(rootDir, configured)
  }

  resolvePath(diskPath: string): string {
    const root = this.storageRoot()
    const resolved = path.resolve(root, diskPath)
    if (!resolved.startsWith(root + path.sep)) {
      throw new Exception('Lokasi foto tidak valid.', { status: 400 })
    }
    return resolved
  }

  // Validates and stores an uploaded photo, returning the created `OrderPhoto` row.
  // If the caller's transaction rolls back after calling this, `removeStoredFile` cleans up.
  async storeUploadedPhoto(
    order: Order,
    actor: User,
    kind: PhotoKind,
    file: MultipartFile,
    transaction?: TransactionClientContract
  ): Promise<OrderPhoto> {
    if (!file.tmpPath) {
      fieldError('photo', 'Foto bukti wajib diambil.', 'photo.required')
    }
    if (file.size > MAX_PROOF_PHOTO_BYTES) {
      fieldError('photo', 'Ukuran foto maksimal 8 MB.', 'photo.size')
    }

    const bytes = await readFile(file.tmpPath)
    if (bytes.length > MAX_PROOF_PHOTO_BYTES) {
      fieldError('photo', 'Ukuran foto maksimal 8 MB.', 'photo.size')
    }

    const mimeType = detectMimeFromHeader(bytes)
    if (!mimeType || !(mimeType in EXTENSION_BY_MIME)) {
      fieldError('photo', 'Format foto harus JPG, PNG, atau WebP.', 'photo.format')
    }

    const extension = EXTENSION_BY_MIME[mimeType]
    const diskPath = `orders/${order.id}/${kind}-${randomUUID()}${extension}`
    const fullPath = this.resolvePath(diskPath)

    await mkdir(path.dirname(fullPath), { recursive: true })
    await writeFile(fullPath, bytes)

    try {
      return await OrderPhoto.create(
        {
          orderId: order.id,
          uploadedById: actor.id,
          kind,
          diskPath,
          mimeType,
          sizeBytes: bytes.length,
        },
        transaction ? { client: transaction } : undefined
      )
    } catch (error) {
      await unlink(fullPath).catch(() => {})
      throw error
    }
  }

  async openForServing(photo: OrderPhoto) {
    if (photo.prunedAt) {
      throw new Exception('Foto bukti sudah dihapus.', { status: 404 })
    }
    const fullPath = this.resolvePath(photo.diskPath)
    try {
      const info = await stat(fullPath)
      if (!info.isFile()) {
        throw new Exception('Foto bukti tidak ditemukan.', { status: 404 })
      }
    } catch {
      throw new Exception('Foto bukti tidak ditemukan.', { status: 404 })
    }
    return {
      mimeType: photo.mimeType,
      stream: createReadStream(fullPath),
    }
  }

  async removeStoredFile(diskPath: string) {
    const fullPath = this.resolvePath(diskPath)
    await unlink(fullPath).catch(() => {})
  }
}
