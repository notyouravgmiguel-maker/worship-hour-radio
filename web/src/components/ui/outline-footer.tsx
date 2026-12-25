import { motion, type Variants } from 'framer-motion'
import { Link } from 'react-router'
import { BuiltBy } from '@/components/BuiltBy'
import { Logo } from '@/components/Logo'
import { joinWords, linked, words } from '@/content'

const columns = [
  { heading: 'Listen', links: [['All episodes', '/episodes/'], ['Programmes', '/#programmes'], ['Bible plan', '/bible-plan/'], ['Events', '/events/'], ['What do you need?', '/#listen']] },
  { heading: 'Take part', links: [[words('testimony.title'), '/testimony/'], [words('prayer.title'), '/prayer/'], [words('journey.title'), '/journey/'], [joinWords('title'), '/waitlist/']] },
  { heading: 'Worship Hour', links: [['About', '/about/'], ['Contact', '/#contact']] },
]
  .map((column) => ({ ...column, links: column.links.filter(([, to]) => linked(to)) }))
  .filter((column) => column.links.length > 0)

const group: Variants = { hidden: {}, visible: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } } }
const item: Variants = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } } }

export function OutlineFooter() {
  return (
    <footer className="overflow-hidden bg-ink pt-16 text-white max-md:hidden sm:pt-24">
      <motion.div
        variants={group}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true }}
        className="wrap flex flex-col justify-between gap-12 md:flex-row"
      >
        <motion.div variants={item}>
          <Logo file="logo-full" label="Worship Hour Radio, radio to speak life to the world" className="h-24 w-auto" />
          <p className="mt-6 text-white/70">© {new Date().getFullYear()} Worship Hour Radio</p>
          <p className="mt-1 text-white/70">Ondo State, Nigeria</p>
          <BuiltBy className="mt-4 text-white" />
        </motion.div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-3 lg:gap-x-16">
          {columns.map(({ heading, links }) => (
            <motion.div key={heading} variants={item}>
              <p className="font-bold">{heading}</p>
              <ul className="mt-2">
                {links.map(([label, href]) => (
                  <li key={label}>
                    <Link to={href} className="inline-block py-2 text-white/75 transition-colors hover:text-amber">{label}</Link>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </nav>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease: 'easeOut' }}
        className="mx-auto mt-16 max-w-7xl px-5 pb-10 sm:mt-20 sm:px-8"
      >
        <Logo file="logo-outline" className="h-auto w-full overflow-visible" />
      </motion.div>
    </footer>
  )
}
