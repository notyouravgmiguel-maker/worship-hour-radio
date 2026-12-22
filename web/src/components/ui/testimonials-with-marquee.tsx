import { Pause, Play } from 'lucide-react'
import { useState } from 'react'
import type { Testimony } from '@/content'
import { TestimonialCard } from './testimonial-card'

/** Cards that drift past. With reduced motion they stand still and scroll by hand. */
export function TestimonialsSection({ title, description, testimonials }: { title: string; description: string; testimonials: Testimony[] }) {
  const [paused, setPaused] = useState(false)
  const Icon = paused ? Play : Pause
  const moves = testimonials.length > 4 // fewer do not fill a wide screen

  return (
    <section aria-labelledby="testimonies" className="bg-tint py-10 sm:py-24">
      <div className="wrap flex items-end justify-between gap-6">
        <div>
          <h2 id="testimonies" className="text-2xl leading-[1.05] sm:text-5xl">{title}</h2>
          <p className="mt-4 max-w-xl text-lg text-pretty text-slate max-md:hidden">{description}</p>
        </div>
        {moves && <button
          type="button"
          onClick={() => setPaused(!paused)}
          aria-label={paused ? 'Start the moving cards' : 'Stop the moving cards'}
          className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full border border-line transition hover:bg-card active:scale-95 motion-reduce:hidden"
        >
          <Icon size={18} fill="currentColor" strokeWidth={0} aria-hidden />
        </button>}
      </div>
      {!moves && <div className="wrap mt-5 sm:mt-10"><div className="swipe md:flex md:flex-wrap md:gap-4">{testimonials.map((t) => <TestimonialCard key={t.source + t.text} {...t} />)}</div></div>}
      {/* Two copies of the row: as the first leaves, the second takes its place. The width limit keeps one row wider than the window. */}
      {moves && <div className="group mx-auto mt-5 flex sm:mt-10 max-w-[100rem] overflow-hidden mask-x-from-90% mask-x-to-100% motion-reduce:overflow-x-auto">
        {[false, true].map((copy) => (
          <div
            key={String(copy)}
            aria-hidden={copy}
            className={`flex shrink-0 animate-marquee gap-4 pr-4 group-hover:[animation-play-state:paused] motion-reduce:animate-none ${copy ? 'motion-reduce:hidden' : ''}`}
            style={paused ? { animationPlayState: 'paused' } : undefined}
          >
            {testimonials.map((t) => (
              <TestimonialCard key={t.source + t.text} {...t} />
            ))}
          </div>
        ))}
      </div>}
    </section>
  )
}
