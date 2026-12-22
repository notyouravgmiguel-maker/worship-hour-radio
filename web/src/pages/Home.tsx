import { useInView } from 'framer-motion'
import { ChevronDown, Mail, Pause, Play } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { BrandLogo, brandName, type Brand } from '../components/BrandLogo'
import { ThemeToggle } from '../components/ThemeToggle'
import { KineticMenu } from '@/components/ui/kinetic-menu'
import { OutlineFooter } from '@/components/ui/outline-footer'
import { PassageHero } from '@/components/ui/passage-hero'
import { alsoOnAir, contact, episodes, needs, programmes, type Episode } from '../content'

type Props = {
  playingSlug?: string
  onToggle: (episode: Episode) => void
}

const nav = [
  ['Episodes', '#episodes'],
  ['Programmes', '#programmes'],
  ['About', '#about'],
  ['Contact', '#contact'],
]

const footerColumns = [
  { heading: 'Listen', links: [['Latest episodes', '#episodes'], ['Programmes', '#programmes'], ['What do you need?', '#listen']] },
  { heading: 'Take part', links: [['Share your testimony', '#contact'], ['Ask for prayer', '#contact'], ['Be on The Journey', '#contact']] },
  { heading: 'Worship Hour', links: [['About', '#about'], ['Contact', '#contact']] },
]

const platforms: Brand[] = ['spotify', 'applepodcasts', 'amazonmusic', 'youtube']

function Header({ solid }: { solid: boolean }) {
  return (
    <header className={`fixed inset-x-0 top-0 z-20 transition-colors duration-150 ${solid ? 'bg-ink' : ''}`}>
      <div className="flex h-18 items-center justify-between gap-4 pr-2 pl-5 sm:px-5 sm:pl-12">
        <a href="#top" className="min-w-0">
          <img src="./logo.svg" alt="Worship Hour Radio, home" width={1008} height={298} className="h-auto w-37 sm:w-40" />
        </a>
        <div className="flex shrink-0 items-center sm:gap-2">
          <a href="#episodes" className="pill hidden bg-white text-ink hover:bg-amber sm:inline-flex">Listen now</a>
          <ThemeToggle />
          <KineticMenu
            items={nav}
            footer={<img src="./logo-full.svg" alt="Worship Hour Radio, radio to speak life to the world" width={1008} height={363} className="h-20 w-auto" />}
          />
        </div>
      </div>
    </header>
  )
}

function PlayButton({ episode, playing, onToggle, className, label }: { episode: Episode; playing: boolean; onToggle: Props['onToggle']; className?: string; label?: string }) {
  const Icon = playing ? Pause : Play
  return (
    <button type="button" onClick={() => onToggle(episode)} className={className} aria-label={`${playing ? 'Pause' : 'Play'}: ${episode.title}`}>
      <Icon size={18} fill="currentColor" aria-hidden />
      {playing ? 'Pause' : (label ?? 'Play episode')}
    </button>
  )
}

function ContactLink({ href, icon, label, value }: { href: string; icon: ReactNode; label: string; value: string }) {
  const inner = (
    <>
      <span className="grid size-12 shrink-0 place-items-center">{icon}</span>
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        <span className="block wrap-anywhere text-slate">{value}</span>
      </span>
    </>
  )
  return <a href={href} className="flex items-center gap-4 rounded-2xl bg-card p-4 hover:shadow-md">{inner}</a>
}

export function Home({ playingSlug, onToggle }: Props) {
  const latest = episodes[0]
  // The header is see-through while the hero is behind it
  const hero = useRef<HTMLDivElement>(null)
  const overHero = useInView(hero, { margin: '-160px 0px 0px 0px', initial: true })
  const latestPlaying = playingSlug === latest.slug

  return (
    <div id="top">
      <a href="#episodes" className="pill fixed top-3 left-3 z-40 -translate-y-24 bg-white text-ink focus:translate-y-0">Skip to episodes</a>
      <Header solid={!overHero} />

      <main>
        <div ref={hero}>
          <PassageHero title={latest.title} playing={latestPlaying} onToggle={() => onToggle(latest)} />
        </div>

        <section aria-labelledby="platforms" className="wrap pt-12 text-center sm:pt-16">
          <h2 id="platforms" className="font-sans text-base font-normal tracking-normal text-slate">Coming soon to</h2>
          <ul className="mx-auto mt-5 grid max-w-4xl grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] items-center gap-x-4 gap-y-6 font-display font-bold sm:flex sm:justify-between sm:text-lg">
            {platforms.map((brand) => (
              <li key={brand} className="flex items-center justify-center gap-2 sm:gap-2.5">
                {/* The Amazon Music mark already spells out its name */}
                <BrandLogo brand={brand} className={brand === 'amazonmusic' ? 'size-20 -my-5' : 'size-7 shrink-0 sm:size-8'} />
                <span className={brand === 'amazonmusic' ? 'sr-only' : ''}>{brandName(brand)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="episodes" className="wrap py-20 sm:py-24">
          <h2 className="text-3xl sm:text-4xl">Latest episodes</h2>
          <p className="mt-2 text-slate">Sample episodes, shown until the real ones are uploaded.</p>
          <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {episodes.map((episode) => (
              <li key={episode.slug} className="flex flex-col">
                <img src={episode.photo} alt="" loading="lazy" className="aspect-square w-full rounded-2xl bg-line object-cover" />
                <p className="mt-4 text-slate">{episode.programme}</p>
                <h3 className="mt-1 mb-3 text-xl leading-snug wrap-anywhere">{episode.title}</h3>
                <PlayButton
                  episode={episode}
                  playing={playingSlug === episode.slug}
                  onToggle={onToggle}
                  className="mt-auto inline-flex min-h-11 cursor-pointer items-center gap-2 self-start font-semibold underline-offset-4 hover:underline"
                />
              </li>
            ))}
          </ul>
        </section>

        <section id="about" className="bg-tint py-20 sm:py-24">
          <div className="wrap grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)_minmax(0,1fr)] lg:gap-14">
            <div>
              <h2 className="text-4xl leading-[1.05] sm:text-5xl">Faith you can hear</h2>
              <p className="mt-5 text-lg text-pretty text-slate">
                Worship Hour Radio is Christian radio you play when it suits you: on the way to work, in the kitchen, or before you sleep.
              </p>
              <a href="#programmes" className="pill mt-7 bg-fg text-page hover:bg-fg/85">See the programmes</a>
            </div>
            <div className="grid aspect-[5/6] w-full place-items-center rounded-3xl bg-ink p-8 md:row-span-2 lg:row-span-1">
              <img src="./megaphone.webp" alt="" width={546} height={642} loading="lazy" className="h-auto w-full max-w-sm" />
            </div>
            <div>
              <PlayButton episode={latest} playing={latestPlaying} onToggle={onToggle} label="Play the latest episode" className="pill bg-amber text-ink hover:bg-white" />
              <p className="mt-8 font-display text-6xl font-extrabold tracking-tight">365</p>
              <p className="mt-1 text-lg text-pretty text-slate">daily readings in our Bible year plan, to take you through the whole Bible.</p>
            </div>
          </div>
        </section>

        <section id="programmes" className="wrap grid grid-cols-1 gap-10 py-20 sm:py-24 lg:grid-cols-[1fr_18rem] lg:gap-14">
          <div className="lg:order-last lg:self-center">
            <h2 className="text-4xl leading-[1.05] sm:text-5xl">Many voices, one message</h2>
            <p className="mt-5 text-lg text-pretty text-slate">Each programme has its own purpose. Start with the one you need today.</p>
          </div>
          <ul className="grid gap-6 sm:grid-cols-3">
            {programmes.map((p) => (
              <li key={p.name}>
                <img src={p.photo} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-2xl bg-line object-cover sm:aspect-[3/4]" />
                <h3 className="mt-4 text-xl">{p.name}</h3>
                <p className="mt-1 text-pretty text-slate">{p.line}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="px-3 sm:px-5">
          <div className="relative isolate mx-auto max-w-[90rem] overflow-hidden rounded-3xl bg-ink text-white">
            <img src="./photos/mic-mono.webp" alt="" loading="lazy" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover sm:w-3/5" />
            <div className="absolute inset-0 -z-10 bg-ink/80 sm:bg-transparent sm:bg-linear-to-r sm:from-ink sm:from-40% sm:to-ink/20" />
            <div className="wrap py-16 sm:py-24">
              <h2 className="max-w-lg text-4xl leading-[1.05] sm:text-5xl">Has God done something for you? Tell us.</h2>
              <p className="mt-5 max-w-md text-lg text-pretty text-white/85">Your testimony could be the one another listener needs to hear.</p>
              <a href="#contact" className="pill mt-8 bg-amber text-ink hover:bg-white">Share your testimony</a>
            </div>
          </div>
        </section>

        <section className="wrap grid grid-cols-1 gap-10 py-20 sm:py-24 md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-4xl leading-[1.05] sm:text-5xl">There is more to hear</h2>
            <p className="mt-5 max-w-md text-lg text-pretty text-slate">Something for the quiet morning, the long drive and the children at bedtime.</p>
          </div>
          <div className="border-b border-line">
            {alsoOnAir.map((item, i) => (
              <details key={item.name} name="also-on-air" open={i === 0} className="group border-t border-line">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 font-display text-xl font-bold [&::-webkit-details-marker]:hidden">
                  {item.name}
                  <ChevronDown size={22} aria-hidden className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-md pb-5 text-lg text-pretty text-slate">{item.text}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bg-tint py-20 sm:py-28">
          <figure className="wrap text-center">
            <blockquote className="mx-auto max-w-4xl font-display text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl">
              “The words that I speak unto you, they are spirit, and they are life.”
            </blockquote>
            <figcaption className="mt-6 text-lg text-slate">John 6:63 (KJV)</figcaption>
          </figure>
        </section>

        <section id="contact" className="wrap grid grid-cols-1 items-center gap-10 py-20 sm:py-24 md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-4xl leading-[1.05] sm:text-5xl">Get in touch</h2>
            <p className="mt-5 max-w-md text-lg text-pretty text-slate">Send a testimony, ask for prayer, or tell us what you would like to hear.</p>
            <p className="mt-4 max-w-md text-lg text-pretty text-slate">
              <strong className="font-semibold text-fg">Do you minister in song in Ondo State?</strong> We would love to hear your story, and your music, on The Journey.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-3xl bg-tint p-3">
            {!contact.whatsapp && !contact.email && (
              <p className="rounded-2xl bg-card p-6 text-lg text-pretty">Our WhatsApp number and email address will be here soon.</p>
            )}
            {contact.whatsapp && <ContactLink href={`https://wa.me/${contact.whatsapp}`} icon={<BrandLogo brand="whatsapp" className="size-10" />} label="WhatsApp" value={`+${contact.whatsapp}`} />}
            {contact.email && <ContactLink href={`mailto:${contact.email}`} icon={<Mail size={34} strokeWidth={1.75} aria-hidden />} label="Email" value={contact.email} />}
          </div>
        </section>

        <div className="bg-linear-to-b from-page from-50% to-ink to-50% px-3 sm:px-5">
          <section id="listen" className="mx-auto max-w-[90rem] rounded-3xl bg-amber py-14 text-ink sm:py-20">
            <div className="wrap grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
              <div>
                <h2 className="text-5xl leading-none font-extrabold sm:text-6xl lg:text-7xl">What do you need to hear today?</h2>
                <p className="mt-6 max-w-md text-lg text-pretty">Choose one and it starts playing. It is free, and there is nothing to sign up for.</p>
              </div>
              <ul className="border-b border-ink/25">
                {needs.map(({ need, slug }) => {
                  const episode = episodes.find((e) => e.slug === slug)!
                  const playing = playingSlug === slug
                  const Icon = playing ? Pause : Play
                  return (
                    <li key={slug} className="border-t border-ink/25">
                      <button
                        type="button"
                        onClick={() => onToggle(episode)}
                        aria-pressed={playing}
                        className="group flex w-full cursor-pointer items-center justify-between gap-4 py-4 text-left -outline-offset-2 outline-ink sm:py-5"
                      >
                        <span className="min-w-0 transition-transform duration-300 ease-out group-hover:translate-x-2">
                          <span className="block font-display text-2xl leading-tight font-bold tracking-tight sm:text-3xl">{need}</span>
                          <span className="mt-1 block">{playing ? 'Now playing: ' : ''}{episode.programme}</span>
                        </span>
                        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-white transition group-hover:scale-110 group-active:scale-95">
                          <Icon size={22} fill="currentColor" aria-hidden />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>
        </div>
      </main>

      <OutlineFooter columns={footerColumns} />
    </div>
  )
}
