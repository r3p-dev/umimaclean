import AreaCheckForm from '~/components/molecules/area_check_form'

export default function AreaBand() {
  return (
    <section
      id="cek-area"
      aria-labelledby="cek-area-heading"
      className="scroll-mt-4 bg-primary py-12 text-primary-foreground sm:py-14"
    >
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 lg:grid-cols-2 lg:gap-10">
        <div>
          <h2
            id="cek-area-heading"
            className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl"
          >
            Alamat Anda bisa dijemput?
          </h2>
          <p className="mt-2 text-base text-primary-foreground/80 sm:text-lg">
            Kota Bandung, Kota Cimahi, dan sebagian Kabupaten Bandung.
          </p>
        </div>
        <AreaCheckForm />
      </div>
    </section>
  )
}
