import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createHashRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import '../src/index.css'
import '../src/install'
import { save } from '../src/lib'
import { call } from './api'
import { Asking } from './ask'
import { Comments } from './Comments'
import { Edit } from './Edit'
import { Email } from './Email'
import { Flyer } from './Flyer'
import { Guests } from './Guests'
import { List } from './List'
import { Login } from './Login'
import { Messages } from './Messages'
import { section, sections } from './sections'
import { Menu, Shell } from './Shell'
import { Team } from './Team'
import { Today } from './Today'
import { Write } from './Write'
import { Switches, Words, WordsOf } from './Words'

// Someone on the team gave them this link. Taken out of the address before the router reads it
const invite = location.hash.match(/^#invite=([0-9a-f]{64})$/)?.[1]
if (invite) history.replaceState(null, '', location.pathname)

// The page is in the part of the address after #, so the host needs no rules to open any of them
const router = createHashRouter([
  {
    element: <Shell />,
    children: [
      { path: '/', element: <Today /> },
      { path: '/menu', element: <Menu /> },
      { path: '/messages', element: <Messages /> },
      { path: '/comments', element: <Comments /> },
      { path: '/flyer', element: <Flyer /> },
      { path: '/write', element: <Write /> },
      { path: '/email', element: <Email /> },
      { path: '/team', element: <Team /> },
      { path: '/events/:id/guests', element: <Guests /> },
      { path: '/words', element: <Words /> },
      { path: '/words/:page', element: <WordsOf /> },
      { path: '/switches', element: <Switches /> },
      { path: '/station', element: <Edit key="station" of={section('station')} only={1} /> },
      { path: '/podcast', element: <Edit key="podcast" of={section('podcast')} only={1} /> },
      ...sections.filter((s) => s.list && s.list !== 'site').flatMap((s) => [
        { path: `/${s.path}`, element: <List key={s.path} of={s} /> },
        ...(s.fields ? [{ path: `/${s.path}/:id`, element: <Edit key={s.path} of={s} /> }] : []),
      ]),
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

function Admin() {
  const [state, setState] = useState<'asking' | 'in' | 'out'>('asking')
  const [opened, setOpened] = useState(false)
  useEffect(() => {
    if (invite) setState('out')
    else call('session.php').then(() => enter(), () => setState('out'))
    const out = () => setState('out')
    addEventListener('signed-out', out)
    return () => removeEventListener('signed-out', out)
  }, [])
  function enter() {
    save('preview', true) // see App.tsx: the team can look around before the website opens
    setOpened(true)
    setState('in')
  }
  return (
    <>
      {/* Stays under the sign-in when a sign-in runs out, with everything that was typed */}
      {opened && <div inert={state === 'out'}><RouterProvider router={router} /><Asking /></div>}
      {state === 'out' && <Login invite={opened ? undefined : invite} onDone={enter} />}
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Admin />
  </StrictMode>,
)

// Not while developing: it would serve yesterday's code
if (import.meta.env.PROD) navigator.serviceWorker?.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {})
