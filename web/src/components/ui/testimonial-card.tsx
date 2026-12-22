import type { Testimony } from '@/content'

export function TestimonialCard({ name, source, text }: Testimony) {
  return (
    <figure className="flex w-[min(20rem,80vw)] shrink-0 flex-col justify-between rounded-2xl bg-card p-6">
      <blockquote className="font-display text-xl leading-snug font-bold text-pretty">“{text}”</blockquote>
      <figcaption className="mt-6">
        <span className="block font-semibold">{name}</span>
        <span className="block text-slate">{source}</span>
      </figcaption>
    </figure>
  )
}
