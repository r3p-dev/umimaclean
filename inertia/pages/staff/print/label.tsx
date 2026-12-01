import { usePage } from '@inertiajs/react'
import PrintLayout from '~/components/templates/print_layout'
import { formatRupiah } from '~/lib/format'

type Props = {
  label: {
    id: number
    number: string
    returnMethod: string
    returnMethodLabel: string
    recipient: string
    phone: string | null
    address: string | null
    details: string | null
    itemCount: number
    items: string[]
    isPaid: boolean
    due: number | null
  }
}

export default function PrintLabel({ label }: Props) {
  const { store } = usePage<{ store: { name: string; whatsapp: string } }>().props
  return (
    <PrintLayout title={`Label ${label.number}`}>
      <h1 className="text-center font-mono text-2xl leading-none font-bold">{label.number}</h1>
      <hr className="my-2 border-dashed border-black/40" />
      <p className="text-xs font-semibold uppercase">{label.returnMethodLabel}</p>
      <p className="text-sm font-bold">{label.recipient}</p>
      {label.phone && <p className="text-xs font-semibold tabular-nums">{label.phone}</p>}
      {label.address && <p className="text-xs">{label.address}</p>}
      {label.details && <p className="text-xs">Patokan: {label.details}</p>}
      <hr className="my-2 border-dashed border-black/40" />
      <div className="flex items-center justify-between font-bold">
        <span>Jumlah barang</span>
        <span className="tabular-nums">{label.itemCount}</span>
      </div>
      {label.items.map((name, index) => (
        <p key={`${name}-${index}`}>· {name}</p>
      ))}
      <hr className="my-2 border-dashed border-black/40" />
      <p className="border border-black py-1 text-center font-bold">
        {label.isPaid
          ? 'LUNAS'
          : label.due !== null
            ? `BELUM LUNAS · ${formatRupiah(label.due)}`
            : 'BELUM DITAGIH'}
      </p>
      <hr className="my-2 border-dashed border-black/40" />
      <p className="text-center font-bold">{store.name}</p>
      <p className="text-center">WA {store.whatsapp}</p>
    </PrintLayout>
  )
}
