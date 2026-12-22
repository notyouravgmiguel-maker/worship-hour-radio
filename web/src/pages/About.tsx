import { useEffect } from 'react'
import { Link } from 'react-router'
import { about, programmes } from '../content'
import { asset } from '../lib'

export function About() {
  useEffect(() => {
    document.title = 'About | Worship Hour Radio'
  }, [])

  return (
    <div className="pt-32 sm:pt-40">
      <div className="wrap">
        <h1 className="max-w-4xl text-5xl leading-[1.02] font-extrabold sm:text-7xl">To speak LIFE to the world</h1>
        <div className="mt-8 grid gap-6 text-lg text-pretty text-slate md:grid-cols-2 md:gap-12">
          <p>Worship Hour Radio is Christian radio from Ondo State, Nigeria. Jesus said, “The words that I speak unto you, they are spirit, and they are life.” (John 6:63, KJV)</p>
          <p>So we share words that give life: the Bible read aloud, prayer, testimonies, honest talk and gospel music. You can listen whenever you need it, wherever you are.</p>
        </div>
      </div>

      {about.story.length > 0 && (
        <section className="wrap mt-20">
          <h2 className="text-3xl sm:text-4xl">How it started</h2>
          {about.story.map((paragraph) => (
            <p key={paragraph} className="mt-4 max-w-prose text-lg text-pretty text-slate">{paragraph}</p>
          ))}
        </section>
      )}

      {about.people.length > 0 && (
        <section className="wrap mt-20">
          <h2 className="text-3xl sm:text-4xl">Who you will hear</h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {about.people.map((p) => (
              <li key={p.name}>
                {p.photo && <img src={asset(p.photo)} alt="" loading="lazy" className="mb-4 aspect-square w-full rounded-2xl bg-line object-cover" />}
                <h3 className="text-xl">{p.name}</h3>
                <p className="text-slate">{p.role}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="wrap mt-20">
        <h2 className="text-3xl sm:text-4xl">What we make</h2>
        <ul className="mt-6 border-b border-line">
          {programmes.map((p) => (
            <li key={p.name} className="grid gap-1 border-t border-line py-5 md:grid-cols-2 md:gap-12">
              <h3 className="text-2xl">
                <Link to={`/episodes/?programme=${encodeURIComponent(p.name)}`} className="inline-block underline-offset-4 hover:underline">{p.name}</Link>
              </h3>
              <p className="text-lg text-pretty text-slate">{p.line}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-20 bg-amber py-16 text-ink sm:py-24">
        <div className="wrap grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="text-4xl leading-[1.05] sm:text-5xl">Do you minister in song?</h2>
            <p className="mt-4 max-w-xl text-lg text-pretty">The Journey is where gospel song ministers from Ondo State tell the story behind their music. We would love to hear yours.</p>
          </div>
          <Link to="/journey/" className="pill justify-self-start bg-ink text-white outline-ink hover:bg-ink/85">Be on The Journey</Link>
        </div>
      </section>
    </div>
  )
}
