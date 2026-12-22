import { ArrowRight, ChevronDown, Mail, Pause, Play } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EventList } from '../components/EventList'
import { TestimonialsSection } from '@/components/ui/testimonials-with-marquee'
import { PassageHero } from '@/components/ui/passage-hero'
import { usePlayer } from '../App'
import { BrandLogo, brandName } from '../components/BrandLogo'
import { EpisodeGrid } from '../components/EpisodeGrid'
import { PlayButton } from '../components/PlayButton'
import { alsoOnAir, contact, episodes, events, needs, platforms, programmes, testimonies } from '../content'
import { asset, listenOn, upcoming } from '../lib'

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

export function Home() {
  const { playingSlug, toggle } = usePlayer()
  const latest = episodes[0]
  const listen = listenOn(platforms)
  const nextEvents = upcoming(events).slice(0, 3)
  const latestPlaying = playingSlug === latest.slug

  useEffect(() => {
    document.title = 'Worship Hour Radio'
  }, [])

  return (
    <>
        <div id="hero">
          <PassageHero title={latest.title} playing={latestPlaying} onToggle={() => toggle(latest)} />
        </div>

        <section aria-labelledby="platforms" className="wrap pt-12 text-center sm:pt-16">
          <h2 id="platforms" className="font-sans text-base font-normal tracking-normal text-slate">{listen.live ? 'Listen on' : 'Coming soon to'}</h2>
          <ul className="mx-auto mt-5 grid max-w-4xl grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] items-center gap-x-4 gap-y-6 font-display font-bold sm:flex sm:justify-between sm:text-lg">
            {listen.list.map(({ brand, url }) => (
              <li key={brand} className="relative flex min-h-11 items-center justify-center gap-2 sm:gap-2.5">
                {/* The Amazon Music mark already spells out its name */}
                <BrandLogo brand={brand} className={brand === 'amazonmusic' ? 'size-20 -my-5' : 'size-7 shrink-0 sm:size-8'} />
                {url ? (
                  <a href={url} target="_blank" rel="noreferrer" className="underline-offset-4 after:absolute after:inset-0 hover:underline"><span className={brand === 'amazonmusic' ? 'sr-only' : ''}>{brandName(brand)}</span></a>
                ) : (
                  <span className={brand === 'amazonmusic' ? 'sr-only' : ''}>{brandName(brand)}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section id="episodes" className="wrap py-20 sm:py-24">
          <h2 className="text-3xl sm:text-4xl">Latest episodes</h2>
          <p className="mt-2 text-slate">Sample episodes, shown until the real ones are uploaded.</p>
          <EpisodeGrid episodes={episodes.slice(0, 4)} playingSlug={playingSlug} toggle={toggle} />
          <Link to="/episodes/" className="pill mt-10 border border-line hover:bg-tint">
            See all episodes <ArrowRight size={18} aria-hidden />
          </Link>
        </section>

        <section id="about" className="bg-tint py-20 sm:py-24">
          <div className="wrap grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)_minmax(0,1fr)] lg:gap-14">
            <div>
              <h2 className="text-4xl leading-[1.05] sm:text-5xl">Faith you can hear</h2>
              <p className="mt-5 text-lg text-pretty text-slate">
                Worship Hour Radio is Christian radio you play when it suits you: on the way to work, in the kitchen, or before you sleep.
              </p>
              <Link to="/about/" className="pill mt-7 bg-fg text-page hover:bg-fg/85">About us</Link>
            </div>
            <div className="grid aspect-[5/6] w-full place-items-center rounded-3xl bg-ink p-8 md:row-span-2 lg:row-span-1">
              <img src={asset('megaphone.webp')} alt="" width={546} height={642} loading="lazy" className="h-auto w-full max-w-sm" />
            </div>
            <div>
              <PlayButton episode={latest} playing={latestPlaying} onToggle={toggle} label="Play the latest episode" className="pill bg-amber text-ink hover:bg-white" />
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
              <li key={p.name} className="relative">
                <img src={asset(p.photo)} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-2xl bg-line object-cover sm:aspect-[3/4]" />
                <h3 className="mt-4 text-xl">
                  <Link to={`/episodes/?programme=${encodeURIComponent(p.name)}`} className="underline-offset-4 after:absolute after:inset-0 after:rounded-2xl hover:underline">{p.name}</Link>
                </h3>
                <p className="mt-1 text-pretty text-slate">{p.line}</p>
              </li>
            ))}
          </ul>
        </section>

        <TestimonialsSection
          title="They told what God did"
          description="These testimonies are in the Bible because someone spoke up. Yours can be heard too."
          testimonials={testimonies}
        />

        <section className="px-3 pt-3 sm:px-5 sm:pt-5">
          <div className="relative isolate mx-auto max-w-[90rem] overflow-hidden rounded-3xl bg-ink text-white">
            <img src={asset('photos/mic-mono.webp')} alt="" loading="lazy" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover sm:w-3/5" />
            <div className="absolute inset-0 -z-10 bg-ink/80 sm:bg-transparent sm:bg-linear-to-r sm:from-ink sm:from-40% sm:to-ink/20" />
            <div className="wrap py-16 sm:py-24">
              <h2 className="max-w-lg text-4xl leading-[1.05] sm:text-5xl">Has God done something for you? Tell us.</h2>
              <p className="mt-5 max-w-md text-lg text-pretty text-white/85">Your testimony could be the one another listener needs to hear.</p>
              <Link to="/testimony/" className="pill mt-8 bg-amber text-ink hover:bg-white">Share your testimony</Link>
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

        {nextEvents.length > 0 && (
          <section className="wrap grid grid-cols-1 gap-10 pb-20 sm:pb-24 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
            <div>
              <h2 className="text-4xl leading-[1.05] sm:text-5xl">Coming up</h2>
              <Link to="/events/" className="pill mt-6 border border-line hover:bg-tint">
                See all events <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
            <EventList events={nextEvents} />
          </section>
        )}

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
            <p className="mt-5 max-w-md text-lg text-pretty text-slate">Send a testimony, ask for prayer, or tell us about your music. It takes a minute.</p>
            <p className="mt-4 max-w-md text-lg text-pretty text-slate">
              <strong className="font-semibold text-fg">Do you minister in song in Ondo State?</strong> We would love to hear your story, and your music, on The Journey.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-3xl bg-tint p-3">
            {[
              ['/testimony/', 'Share your testimony'],
              ['/prayer/', 'Ask for prayer'],
              ['/journey/', 'Be on The Journey'],
            ].map(([to, label]) => (
              <Link key={to} to={to} className="group flex min-h-18 items-center justify-between gap-4 rounded-2xl bg-card px-6 py-4 font-display text-xl font-bold hover:shadow-md">
                {label}
                <ArrowRight size={22} aria-hidden className="shrink-0 transition-transform group-hover:translate-x-1" />
              </Link>
            ))}
            {contact.whatsapp && <ContactLink href={`https://wa.me/${contact.whatsapp}`} icon={<BrandLogo brand="whatsapp" className="size-10" />} label="WhatsApp" value={`+${contact.whatsapp}`} />}
            {contact.email && <ContactLink href={`mailto:${contact.email}`} icon={<Mail size={34} strokeWidth={1.75} aria-hidden />} label="Email" value={contact.email} />}
            {contact.whatsappChannel && <ContactLink href={contact.whatsappChannel} icon={<BrandLogo brand="whatsapp" className="size-10" />} label="Follow us on WhatsApp" value="New episodes in your updates" />}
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
                        onClick={() => toggle(episode)}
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
    </>
  )
}
