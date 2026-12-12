import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import ProofPhotoService from '#services/proof_photo_service'

export default class PhotosPrune extends BaseCommand {
  static override commandName = 'photos:prune'
  static override description =
    'Hapus file foto bukti yang berusia lebih dari 90 hari dan pertahankan catatannya (PHOTO-3)'

  static override options: CommandOptions = {
    startApp: true,
  }

  override async run() {
    const proofPhotoService = await this.app.container.make(ProofPhotoService)
    const result = await proofPhotoService.pruneOldPhotos()

    this.logger.info(
      `Pembersihan foto bukti selesai: ${result.pruned} dihapus, ${result.missing} sudah hilang.`
    )
  }
}
