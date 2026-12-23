import { Download, Share2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { flyer, type Flyer } from '../flyer'

/** Shows a flyer and lets people share or save it. It is made in this browser: nothing is uploaded */
export function FlyerCard({ of, link }: { of: Flyer; /** Goes along when it is shared */ link?: string }) {
  const [file, setFile] = useState<File>()
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const newest = useRef(0)

  useEffect(() => {
    const turn = ++newest.current
    // Not at every letter
    const timer = setTimeout(async () => {
      try {
        const canvas = await flyer(of)
        const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92))
        if (turn !== newest.current) return
        if (!blob) throw new Error()
        setFile(new File([blob], `${(of.title || 'flyer').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50).replace(/^-|-$/g, '') || 'flyer'}.jpg`, { type: 'image/jpeg' }))
        setError('')
      } catch {
        if (turn === newest.current) setError('This browser could not make the picture. Please try another browser.')
      }
    }, 200)
    return () => clearTimeout(timer)
  }, [JSON.stringify(of)])
  useEffect(() => {
    if (!file) return
    const address = URL.createObjectURL(file)
    setUrl(address)
    return () => URL.revokeObjectURL(address)
  }, [file])

  const parcel = file && { files: [file], ...(link && { text: `${of.title}: ${link}` }) }
  const canShare = parcel && navigator.canShare?.(parcel)
  return (
    <div>
      {url ? <img src={url} width={1080} height={1350} alt={`${of.kicker}: ${of.title}`} className="w-full rounded-2xl shadow-lg" /> : <div className="aspect-[4/5] w-full rounded-2xl bg-tint" />}
      <p role="alert" className="mt-2 font-semibold empty:hidden">{error}</p>
      <div className="mt-4 flex flex-wrap gap-3 [&>*]:grow">
        {/* Closing the share window is not a problem, so nothing is said */}
        {canShare && <button type="button" onClick={() => navigator.share(parcel).catch(() => {})} className="pill bg-amber text-ink"><Share2 size={18} aria-hidden /> Share it</button>}
        {url && <a href={url} download={file!.name} className={`pill ${canShare ? 'border border-slate hover:bg-tint' : 'bg-amber text-ink'}`}><Download size={18} aria-hidden /> Save the picture</a>}
      </div>
    </div>
  )
}

/** Picks a photo that stays on this device */
export function PickPhoto({ label, pick }: { label: string; pick: (url: string) => void }) {
  const last = useRef('')
  useEffect(() => () => URL.revokeObjectURL(last.current), [])
  return (
    <label className="pill w-full cursor-pointer border border-slate hover:bg-tint has-focus-visible:outline-3 has-focus-visible:outline-(--focus)">
      {label}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (!file) return
          URL.revokeObjectURL(last.current)
          last.current = URL.createObjectURL(file)
          pick(last.current)
        }}
      />
    </label>
  )
}
