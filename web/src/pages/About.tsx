import { useEffect } from 'react'
import { Link } from 'react-router'
import { about, linked, programmes, words } from '../content'
import { asset } from '../lib'

export function About() {
  useEffect(() => {
    document.title = 'About | Worship Hour Radio'
  }, [])

  return (
    <div className="pt-20 sm:pt-40">
      <div className="wrap">
        <h1 className="max-w-4xl text-4xl leading-[1.02] font-extrabold sm:text-7xl">{words('about.title')}</h1>
        <div className="mt-8 grid gap-6 text-lg text-pretty text-slate md:grid-cols-2 md:gap-12">
          <p>{words('about.text')}</p>
          <p>{words('about.text2')}</p>
        </div>
      </div>

      {about.story.length > 0 && (
        <section className="wrap mt-10 sm:mt-20">
          <h2 className="text-3xl sm:text-4xl">{words('about.story')}</h2>
          {about.story.map((paragraph) => (
            <p key={paragraph} className="mt-4 max-w-prose text-lg text-pretty text-slate">{paragraph}</p>
          ))}
        </section>
      )}

      {about.people.length > 0 && (
        <section className="wrap mt-10 sm:mt-20">
          <h2 className="text-3xl sm:text-4xl">{words('about.people')}</h2>
          {/* One person gets a large picture, more people a row of them */}
          <ul className={about.people.length > 1 ? 'mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4' : 'mt-6 sm:mt-8'}>
            {about.people.map((p) => (
              <li key={p.name} className={about.people.length > 1 ? '' : 'grid items-center gap-5 sm:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] sm:gap-12'}>
                {p.photo && <img src={asset(p.photo)} alt="" loading="lazy" className={`w-full bg-line object-cover object-[50%_8%] ${about.people.length > 1 ? 'mb-4 aspect-square rounded-2xl' : 'aspect-4/5 rounded-3xl'}`} />}
                <div>
                  <h3 className={about.people.length > 1 ? 'text-xl' : 'text-3xl leading-tight wrap-anywhere sm:text-5xl'}>{p.name}</h3>
                  <p className={about.people.length > 1 ? 'text-slate' : 'mt-2 text-lg text-slate sm:text-xl'}>{p.role}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="wrap mt-10 sm:mt-20">
        <h2 className="text-3xl sm:text-4xl">{words('about.programmes')}</h2>
        <ul className="mt-6 border-b border-line">
          {programmes.filter((p) => p.photo).map((p) => (
            <li key={p.name} className="grid gap-1 border-t border-line py-5 md:grid-cols-2 md:gap-12">
              <h3 className="text-2xl">
                <Link to={`/episodes/?programme=${encodeURIComponent(p.name)}`} className="inline-block underline-offset-4 hover:underline">{p.name}</Link>
              </h3>
              <p className="text-lg text-pretty text-slate">{p.line}</p>
            </li>
          ))}
        </ul>
      </section>

      {linked('/journey/') && (
      <section className="mt-10 bg-amber py-12 text-ink sm:mt-20 sm:py-24">
        <div className="wrap grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="text-4xl leading-[1.05] sm:text-5xl">{words('about.invite.title')}</h2>
            <p className="mt-4 max-w-xl text-lg text-pretty">{words('about.invite.text')}</p>
          </div>
          <Link to="/journey/" className="pill justify-self-start bg-ink text-white outline-ink hover:bg-ink/85">{words('journey.title')}</Link>
        </div>
      </section>
      )}
    </div>
  )
}
