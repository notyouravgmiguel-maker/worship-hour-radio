import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { episodes } from './src/content.ts'

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/**
 * Writes a real index.html for every page. The host can then open any address directly, and WhatsApp
 * and Facebook, which do not run JavaScript, find each episode's title and picture.
 * shortcut: a new episode needs a new build, until the PHP API serves these pages (roadmap Phase 6).
 */
function pages(site: string): Plugin {
  return {
    name: 'pages',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (index?.type !== 'asset') throw new Error('index.html is missing from the build')
      const template = String(index.source)

      const page = (path: string, title: string, description: string, image: string, card: string) => {
        const tags = [
          ['og:site_name', 'Worship Hour Radio'],
          ['og:type', 'website'],
          ['og:title', title],
          ['og:description', description],
          ['og:url', site + path],
          ['og:image', site + image],
          ['twitter:card', card],
        ].map(([name, value]) => `    <meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escape(value)}" />\n`)
        return template
          .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
          .replace(/(<meta name="description" content=")[^"]*/, (_, start) => start + escape(description))
          .replace('  </head>', () => `${tags.join('')}  </head>`)
      }

      const about = 'Christian talk, testimonies, prayer and gospel music from Ondo State, Nigeria. Listen any time.'
      index.source = page('', 'Worship Hour Radio', about, 'share.jpg', 'summary_large_image')
      for (const [path, title, description] of [
        ['episodes', 'Episodes', about],
        ['events', 'Events', 'Days in the Christian year to pray, read and give thanks together.'],
        ['about', 'About', 'Christian radio from Ondo State, Nigeria. Our vision is to speak LIFE to the world.'],
        ['testimony', 'Share your testimony', 'Tell us what God has done for you.'],
        ['prayer', 'Ask for prayer', 'Tell us what you would like prayer for.'],
        ['journey', 'Be on The Journey', 'For gospel song ministers in Ondo State: tell us the story behind your song.'],
      ]) {
        this.emitFile({ type: 'asset', fileName: `${path}/index.html`, source: page(`${path}/`, `${title} | Worship Hour Radio`, description, 'share.jpg', 'summary_large_image') })
      }
      for (const e of episodes) {
        this.emitFile({
          type: 'asset',
          fileName: `episodes/${e.slug}/index.html`,
          source: page(`episodes/${e.slug}/`, `${e.title} | Worship Hour Radio`, e.notes[0], `covers/${e.cover}.jpg`, 'summary'),
        })
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const site = loadEnv(mode, import.meta.dirname, 'SITE_').SITE_URL ?? 'http://localhost/'
  return {
    base: new URL(site).pathname,
    plugins: [react(), tailwindcss(), pages(site)],
    resolve: { tsconfigPaths: true },
    // The forms need PHP, which Vite does not run: see "Trying the forms" in docs/DEPLOY.md
    server: { proxy: { '/forms/submit.php': 'http://127.0.0.1:8099' } },
  }
})
