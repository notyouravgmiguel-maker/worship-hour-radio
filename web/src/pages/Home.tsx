import { ArrowRight, ChevronDown, Mail, Pause, Play } from 'lucide-react'
import { Fragment, useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { EventList } from '../components/EventList'
import { TestimonialsSection } from '@/components/ui/testimonials-with-marquee'
import { PassageHero } from '@/components/ui/passage-hero'
import { usePlayer } from '../App'
import { BrandLogo, brandName } from '../components/BrandLogo'
import { EpisodeGrid } from '../components/EpisodeGrid'
import { WaitlistForm } from '../components/WaitlistForm'
import { NotifyButton } from '../components/NotifyButton'
import { PlayButton } from '../components/PlayButton'
import { contact, episodes, events, joinWords, linked, platforms, programmes, testimonies, words } from '../content'
import { asset, hasSamples, listenOn, upcoming } from '../lib'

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
  const latest = episodes.at(0) // none before the first one is out
  const listen = listenOn(platforms)
  const newest = (programme: string) => episodes.find((e) => e.programme === programme)
  const show = (section: 'listen' | 'episodes' | 'platforms' | 'about' | 'programmes' | 'testimonies' | 'invite' | 'more' | 'verse' | 'contact') => words(`show.${section}`) === 'on'
  const needs = programmes.filter((p) => p.need && newest(p.name))
  const more = programmes.filter((p) => !p.photo)
  const nextEvents = upcoming(events).slice(0, 3)
  const latestPlaying = latest !== undefined && playingSlug === latest.slug

  function play(programme?: string) {
    const episode = episodes.find((e) => !programme || e.programme === programme)
    return episode && { title: episode.title, label: programme ? `Play ${programme}` : 'Play the latest episode', playing: playingSlug === episode.slug, onToggle: () => toggle(episode) }
  }

  useEffect(() => {
    document.title = 'Worship Hour Radio'
  }, [])

  // By the names in home.order, which the admin can put in another order
  const parts: Record<string, ReactNode> = {
    listen: show('listen') && needs.length > 0 && (
        <div className="px-3 pt-4 sm:px-5 sm:pt-16">
          <section id="listen" className="mx-auto max-w-[90rem] rounded-3xl bg-amber pt-6 pb-2 text-ink sm:py-20">
            <div className="wrap grid grid-cols-1 gap-4 sm:gap-10 lg:grid-cols-2 lg:items-center lg:gap-16">
              <div>
                <h2 className="text-2xl leading-none font-extrabold sm:text-6xl lg:text-7xl">{words('home.listen.title')}</h2>
                <p className="mt-6 max-w-md text-lg text-pretty max-sm:hidden">{words('home.listen.text')}</p>
              </div>
              <ul className="border-ink/25 sm:border-b">
                {needs.map(({ need, name }) => {
                  const episode = newest(name)!
                  const playing = playingSlug === episode.slug
                  const Icon = playing ? Pause : Play
                  return (
                    <li key={name} className="border-t border-ink/25">
                      <button
                        type="button"
                        onClick={() => toggle(episode)}
                        aria-pressed={playing}
                        className="group flex w-full cursor-pointer items-center justify-between gap-4 py-2.5 text-left -outline-offset-2 outline-ink sm:py-5"
                      >
                        <span className="min-w-0 transition-transform duration-300 ease-out group-hover:translate-x-2">
                          <span className="block font-display text-lg leading-tight font-bold tracking-tight sm:text-3xl">{need}</span>
                          <span className="block max-sm:text-sm sm:mt-1">{playing ? 'Now playing: ' : ''}{episode.programme}</span>
                        </span>
                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ink sm:size-14 text-white transition group-hover:scale-110 group-active:scale-95">
                          <Icon size={18} fill="currentColor" aria-hidden />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </section>
        </div>
        ),

    episodes: show('episodes') && (
        <section id="episodes" className="wrap pt-10 pb-6 sm:py-24">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-2xl sm:text-4xl">{words('home.episodes.title')}</h2>
            <Link to="/episodes/" className="shrink-0 py-2 font-semibold text-slate md:hidden">See all</Link>
          </div>
          {!latest && <p className="mt-2 text-slate">The first episodes are on their way.</p>}
          {hasSamples(episodes) && <p className="mt-2 text-slate">Sample episodes, shown until the real ones are uploaded.</p>}
          <EpisodeGrid episodes={episodes.slice(0, 4)} playingSlug={playingSlug} toggle={toggle} swipe />
          <Link to="/episodes/" className="pill mt-10 border border-line hover:bg-tint max-md:hidden">
            See all episodes <ArrowRight size={18} aria-hidden />
          </Link>
        </section>
        ),

    platforms: show('platforms') && (
        <section aria-labelledby="platforms" className="wrap pb-20 text-center max-md:hidden sm:pb-24">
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
        ),

    about: show('about') && (
        <section id="about" className="bg-tint py-24 max-md:hidden">
          <div className="wrap grid grid-cols-1 items-center gap-10 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)_minmax(0,1fr)] lg:gap-14">
            <div>
              <h2 className="text-4xl leading-[1.05] sm:text-5xl">{words('home.about.title')}</h2>
              <p className="mt-5 text-lg text-pretty text-slate">
                {words('home.about.text')}
              </p>
              <Link to="/about/" className="pill mt-7 bg-fg text-page hover:bg-fg/85">About us</Link>
            </div>
            <div className="grid aspect-[5/6] w-full place-items-center rounded-3xl bg-ink p-8 md:row-span-2 lg:row-span-1">
              <img src={asset(words('home.about.photo'))} alt="" width={546} height={642} loading="lazy" className="h-auto max-h-full w-full max-w-sm object-contain" />
            </div>
            <div>
              {latest && <PlayButton episode={latest} playing={latestPlaying} onToggle={toggle} label="Play the latest episode" className="pill bg-amber text-ink hover:bg-white" />}
              {linked('/bible-plan/') && (
                <>
              <p className="mt-8 font-display text-6xl font-extrabold tracking-tight">365</p>
              <p className="mt-1 text-lg text-pretty text-slate">{words('home.about.plan')}</p>
              <Link to="/bible-plan/" className="mt-2 inline-block py-2 font-semibold underline underline-offset-4">Open the reading plan</Link>
                </>
              )}
            </div>
          </div>
        </section>
        ),

    programmes: show('programmes') && (
        <section id="programmes" className="wrap grid grid-cols-1 gap-4 py-6 sm:gap-10 sm:py-24 lg:grid-cols-[1fr_18rem] lg:gap-14">
          <div className="lg:order-last lg:self-center">
            <h2 className="text-2xl leading-[1.05] sm:text-5xl">{words('home.programmes.title')}</h2>
            <p className="mt-5 text-lg text-pretty text-slate max-md:hidden">{words('home.programmes.text')}</p>
          </div>
          <ul className="swipe md:grid md:grid-cols-3 md:gap-6">
            {programmes.filter((p) => p.photo).map((p) => (
              <li key={p.name} className="relative max-md:w-36 max-md:sm:w-60">
                <img src={asset(p.photo)} alt="" loading="lazy" className="aspect-[3/4] w-full rounded-2xl bg-line object-cover" />
                <h3 className="mt-3 text-base md:mt-4 md:text-xl">
                  <Link to={`/episodes/?programme=${encodeURIComponent(p.name)}`} className="underline-offset-4 after:absolute after:inset-0 after:rounded-2xl hover:underline">{p.name}</Link>
                </h3>
                <p className="mt-1 text-pretty text-slate max-md:hidden">{p.line}</p>
              </li>
            ))}
          </ul>
        </section>
        ),

    testimonies: show('testimonies') && testimonies.length > 0 && (
          <TestimonialsSection
            title={words('home.testimonies.title')}
            description={words('home.testimonies.text')}
            testimonials={testimonies}
          />
        ),

    invite: show('invite') && linked('/testimony/') && (
        <section className="px-3 pt-3 sm:px-5 sm:pt-5">
          <div className="relative isolate mx-auto max-w-[90rem] overflow-hidden rounded-3xl bg-ink text-white">
            <img src={asset(words('home.invite.photo'))} alt="" loading="lazy" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover sm:w-3/5" />
            <div className="absolute inset-0 -z-10 bg-ink/80 sm:bg-transparent sm:bg-linear-to-r sm:from-ink sm:from-40% sm:to-ink/20" />
            <div className="wrap py-8 sm:py-24">
              <h2 className="max-w-lg text-2xl leading-[1.05] sm:text-5xl">{words('home.invite.title')}</h2>
              <p className="mt-3 max-w-md text-pretty text-white/85 sm:mt-5 sm:text-lg">{words('home.invite.text')}</p>
              <Link to="/testimony/" className="pill mt-5 bg-amber text-ink hover:bg-white sm:mt-8">{words('testimony.title')}</Link>
            </div>
          </div>
        </section>
        ),

    more: show('more') && more.length > 0 && (
        <section className="wrap grid grid-cols-1 gap-10 py-24 max-md:hidden md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-4xl leading-[1.05] sm:text-5xl">{words('home.more.title')}</h2>
            <p className="mt-5 max-w-md text-lg text-pretty text-slate">{words('home.more.text')}</p>
          </div>
          <div className="border-b border-line">
            {more.map((item, i) => (
              <details key={item.name} name="also-on-air" open={i === 0} className="group border-t border-line">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 font-display text-xl font-bold [&::-webkit-details-marker]:hidden">
                  {item.name}
                  <ChevronDown size={22} aria-hidden className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-md text-lg text-pretty text-slate">{item.line}</p>
                <p className="pb-5">
                  {newest(item.name) ? (
                    <Link to={`/episodes/?programme=${encodeURIComponent(item.name)}`} className="inline-block py-2 font-semibold underline underline-offset-4">Listen</Link>
                  ) : (
                    <span className="inline-block py-2 font-semibold">Coming soon</span>
                  )}
                </p>
              </details>
            ))}
          </div>
        </section>
        ),

    waitlist: linked('/waitlist/') && (
        <section aria-labelledby="waitlist" className="px-3 pt-3 sm:px-5 sm:pt-5 md:pb-24">
          <div className="rounded-3xl bg-amber py-6 text-ink sm:py-16">
            <div className="wrap grid grid-cols-1 gap-4 md:grid-cols-2 md:items-center md:gap-12">
              <div>
                <h2 id="waitlist" className="text-2xl leading-[1.05] sm:text-5xl">{joinWords('title')}</h2>
                <p className="mt-2 max-w-md text-pretty sm:mt-4 sm:text-lg">{joinWords('intro')}</p>
              </div>
              <div>
                <WaitlistForm />
                <NotifyButton className="mt-3 flex min-h-11 cursor-pointer items-center gap-2 text-left font-semibold underline underline-offset-4" />
              </div>
            </div>
          </div>
        </section>
        ),

    events: linked('/events/') && nextEvents.length > 0 && (
          <section className="wrap grid grid-cols-1 gap-3 pt-10 sm:gap-10 sm:pb-24 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
            <div className="max-md:flex max-md:items-center max-md:justify-between">
              <h2 className="text-2xl leading-[1.05] sm:text-5xl">{words('home.events.title')}</h2>
              <Link to="/events/" className="py-2 font-semibold text-slate md:hidden">See all</Link>
              <Link to="/events/" className="pill mt-6 border border-line hover:bg-tint max-md:hidden">
                See all events <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
            <EventList events={nextEvents} />
          </section>
        ),

    verse: show('verse') && (
        <section className="bg-tint py-28 max-md:hidden">
          <figure className="wrap text-center">
            <blockquote className="mx-auto max-w-4xl font-display text-3xl leading-tight font-bold tracking-tight text-balance sm:text-5xl">
              “{words('home.verse.text')}”
            </blockquote>
            <figcaption className="mt-6 text-lg text-slate">{words('home.verse.source')}</figcaption>
          </figure>
        </section>
        ),

    contact: show('contact') && (
        <section id="contact" className="wrap grid grid-cols-1 items-center gap-10 py-24 max-md:hidden md:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="text-4xl leading-[1.05] sm:text-5xl">{words('home.contact.title')}</h2>
            <p className="mt-5 max-w-md text-lg text-pretty text-slate">{words('home.contact.text')}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-3xl bg-tint p-3">
            {[
              ['/testimony/', words('testimony.title')],
              ['/prayer/', words('prayer.title')],
              ['/journey/', words('journey.title')],
            ].filter(([to]) => linked(to)).map(([to, label]) => (
              <Link key={to} to={to} className="group flex min-h-18 items-center justify-between gap-4 rounded-2xl bg-card px-6 py-4 font-display text-xl font-bold hover:shadow-md">
                {label}
                <ArrowRight size={22} aria-hidden className="shrink-0 transition-transform group-hover:translate-x-1" />
              </Link>
            ))}
            {contact.whatsapp && <ContactLink href={`https://wa.me/${contact.whatsapp}`} icon={<BrandLogo brand="whatsapp" className="size-10" />} label="WhatsApp" value={`+${contact.whatsapp}`} />}
            {contact.email && <ContactLink href={`mailto:${contact.email}`} icon={<Mail size={34} strokeWidth={1.75} aria-hidden />} label="Email" value={contact.email} />}
            {contact.whatsappChannel && <ContactLink href={contact.whatsappChannel} icon={<BrandLogo brand="whatsapp" className="size-10" />} label="Follow us on WhatsApp" value="New episodes in your updates" />}
            {(['instagram', 'facebook', 'tiktok'] as const).map((brand) => contact[brand] && <ContactLink key={brand} href={contact[brand]} icon={<BrandLogo brand={brand} className="size-10" />} label={brandName(brand)} value="Follow us" />)}
          </div>
        </section>
        ),
  }

  return (
    <>
        <div id="hero">
          <PassageHero play={play} />
        </div>

        {[...new Set([...words('home.order').split(','), ...Object.keys(parts)])].map((name) => <Fragment key={name}>{parts[name]}</Fragment>)}
    </>
  )
}
