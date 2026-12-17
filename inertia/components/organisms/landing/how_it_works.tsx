const STEPS = [
  {
    title: 'Pesan penjemputan',
    description: 'Pilih tanggal dan jam, kurir datang ke alamat Anda.',
  },
  {
    title: 'Kami periksa barangnya',
    description: 'Tim kami memilih layanan dan harga sesuai kondisinya.',
  },
  {
    title: 'Bayar, lalu kami cuci',
    description: 'Tagihan via WhatsApp, bayar pakai QRIS.',
  },
  {
    title: 'Kami antar kembali',
    description: 'Pantau statusnya dari akun Anda.',
  },
]

export default function HowItWorks() {
  return (
    <section
      id="cara-kerja"
      aria-labelledby="how-heading"
      className="scroll-mt-4 bg-background pb-14"
    >
      <div className="mx-auto max-w-6xl px-5">
        <div className="rounded-4xl bg-sidebar p-6 text-sidebar-foreground sm:p-10 lg:p-12">
          <h2
            id="how-heading"
            className="text-3xl leading-tight font-bold tracking-tight text-sidebar-accent-foreground sm:text-4xl"
          >
            Cara kerjanya
          </h2>
          <ol className="mt-6 grid gap-6 lg:grid-cols-4 lg:gap-0">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="flex gap-4 border-b border-sidebar-border pb-5 last:border-b-0 last:pb-0 lg:flex-col lg:gap-2 lg:border-r lg:border-b-0 lg:px-6 lg:pb-0 lg:first:pl-0 lg:last:border-r-0 lg:last:pr-0"
              >
                <span className="text-2xl font-bold text-chart-2 tabular-nums">{index + 1}</span>
                <div>
                  <h3 className="text-lg font-semibold text-sidebar-accent-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-base text-sidebar-foreground">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
