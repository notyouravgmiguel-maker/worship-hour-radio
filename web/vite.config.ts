import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/**
 * Writes a real index.html for every page. The host can then open any address directly, and WhatsApp
 * and Facebook, which do not run JavaScript, find its title and picture. Episodes get theirs from public/episodes/page.php.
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
      for (const [path, title, description, image = 'share.jpg'] of [
        ['episodes', 'Episodes', about],
        ['events', 'Events', 'Days in the Christian year to pray, read and give thanks together.'],
        ['bible-plan', 'Read the whole Bible in a year', 'Three or four chapters a day, from Genesis to Revelation. Start any day you like.'],
        ['more', 'More', 'Share your testimony, ask for prayer, or get in touch with Worship Hour Radio.'],
        ['about', 'About', 'Christian radio from Ondo State, Nigeria. Our vision is to speak LIFE to the world.'],
        ['testimony', 'Share your testimony', 'Tell us what God has done for you.'],
        ['prayer', 'Ask for prayer', 'Tell us what you would like prayer for.'],
        ['journey', 'Be on The Journey', 'For gospel song ministers in Ondo State: tell us the story behind your song.'],
        ['waitlist', 'Hear it first', 'Gospel music, testimonies and prayer from Ondo State, Nigeria. Leave your email and be the first to know.', 'share-waitlist.jpg'],
      ]) {
        this.emitFile({ type: 'asset', fileName: `${path}/index.html`, source: page(`${path}/`, `${title} | Worship Hour Radio`, description, image, 'summary_large_image') })
      }
    },
  }
}

/** The host adds the last slash by itself, Vite does not: /admin would show the public site */
const adminSlash: Plugin = {
  name: 'admin-slash',
  configureServer: ({ middlewares }) => void middlewares.use((request, response, next) => (request.url === '/admin' ? response.writeHead(302, { Location: '/admin/' }).end() : next())),
}

export default defineConfig(({ mode }) => {
  const site = loadEnv(mode, import.meta.dirname, 'SITE_').SITE_URL ?? 'http://localhost/'
  return {
    base: new URL(site).pathname,
    plugins: [react(), tailwindcss(), pages(site), adminSlash],
    resolve: { tsconfigPaths: true },
    // Two separate pages: listeners never download the admin
    build: { rolldownOptions: { input: ['index.html', 'admin/index.html'] } },
    server: {
      proxy: {
        // Vite does not run PHP. WAMP does, with this project in C:\wamp\www\worshiphr
        '/api': { target: 'http://127.0.0.1', rewrite: (path) => `/worshiphr/web/public${path}` },
        '/forms': { target: 'http://127.0.0.1', rewrite: (path) => `/worshiphr/web/public${path}` },
      },
    },
  }
})
