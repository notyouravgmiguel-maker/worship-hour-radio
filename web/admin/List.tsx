import { ArrowDown, ArrowUp, ChevronRight, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { rowsOf, save, useLoad, type Row } from './api'
import { ask, say, sorry } from './ask'
import { pictureUrl } from './fields'
import type { Section } from './sections'
import { Top, Waiting } from './Shell'
import { OneSwitch } from './Words'

/** Any area that is a list: look, search, open one, add one */
export function List({ of }: { of: Section }) {
  const list = of.list!
  const { data: rows, setData, error, reload } = useLoad(() => rowsOf(list), [list])
  const { data: programmes } = useLoad(async () => (list === 'episodes' ? rowsOf('programmes') : []), [list])
  const [search, setSearch] = useState('')
  const [moving, setMoving] = useState(false)
  const names = new Map(programmes?.map((p) => [p.id, p.name as string]))
  const line = (row: Row) => of.line?.(row, names) ?? ''
  const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const found = rows?.filter((row) => plain(`${of.title!(row)} ${line(row)}`).includes(plain(search.trim())))

  async function move(row: Row, by: number) {
    if (!rows || moving) return
    const next = rows.filter((r) => r !== row)
    next.splice(rows.indexOf(row) + by, 0, row)
    const ordered = next.map((r, i) => ({ ...r, sort_order: i + 1 }))
    setMoving(true)
    setData(ordered)
    try {
      for (const r of ordered) if (rows.find((old) => old.id === r.id)!.sort_order !== r.sort_order) await save(list, r.id, { sort_order: r.sort_order })
      say('Moved')
    } catch (problem) {
      sorry((problem as Error).message)
      reload()
    }
    setMoving(false)
  }

  async function takeOff(row: Row) {
    if (!(await ask({ title: `Remove ${of.title!(row)}?`, text: 'They will not get our emails any more. They can join again themselves.', yes: 'Remove', no: 'Keep' }))) return
    try {
      await save(list, row.id, { delete: true })
      setData(rows!.filter((r) => r !== row))
      say('Removed')
    } catch (problem) {
      sorry((problem as Error).message)
    }
  }

  return (
    <>
      <Top of={of}>
        {!of.fixed && <Link to={`/${of.path}/new`} className="pill bg-amber text-lg text-ink max-sm:w-full"><Plus size={22} aria-hidden /> Add {/^[aeiou]/.test(of.one!) ? 'an' : 'a'} {of.one}</Link>}
      </Top>
      {list === 'subscribers' && <div className="mt-6"><OneSwitch name="feature.waitlist" label="People can join the waitlist" hint="If you turn this off, the page and form are hidden. People who joined still get emails." /></div>}
      {rows && rows.length > 8 && (
        <label className="relative mt-6 block">
          <span className="sr-only">Search</span>
          <Search size={20} aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 text-slate" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" className="field mt-0 pl-12" />
        </label>
      )}
      {!found ? <Waiting error={error} retry={reload} /> : found.length === 0 ? (
        <p className="mt-8 rounded-3xl bg-tint p-8 text-center text-lg text-slate">{search ? 'Nothing found. Try another word.' : of.fields ? 'Nothing here yet. Press the yellow button to add the first one.' : 'Nobody has joined yet. The form is on the home page of the site.'}</p>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-3xl bg-tint">
          {found.map((row, i) => {
            const badge = of.badge?.(row)
            const inside = (
              <>
                {of.picture && <img src={pictureUrl(row[of.picture] || programmes?.find((p) => p.id === row.programme_id)?.cover || 'station')} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl bg-line object-cover" />}
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-lg leading-snug font-bold wrap-anywhere">{of.title!(row)}</span>
                  <span className="line-clamp-2 text-slate">{line(row)}</span>
                  {badge && <span className={`mt-1 inline-flex items-center gap-1.5 font-semibold ${badge.good ? '' : 'text-slate'}`}><span aria-hidden className={`size-2.5 rounded-full ${badge.good ? 'bg-[#16a34a]' : 'border-2 border-slate'}`} />{badge.text}</span>}
                </span>
              </>
            )
            return (
              <li key={row.id} className="flex items-center gap-1 has-[button]:pr-2">
                {of.fields ? (
                  <Link to={`/${of.path}/${row.id}`} className="flex min-w-0 flex-1 items-center gap-4 px-3 py-3 transition-colors hover:bg-line/50 active:bg-line/50 sm:px-5">{inside}{!of.sorted && <ChevronRight size={22} aria-hidden className="shrink-0 text-slate" />}</Link>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-1 items-center gap-4 px-3 py-3 sm:px-5">{inside}</div>
                    <button type="button" onClick={() => takeOff(row)} aria-label={`Remove ${of.title!(row)}`} className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-line/50"><Trash2 size={20} aria-hidden /></button>
                  </>
                )}
                {list === 'events' && (row.signup || row.coming + row.not_coming > 0) ? <Link to={`/events/${row.id}/guests`} aria-label={`Who is coming to ${row.name}: ${row.coming}`} className="mr-3 grid min-w-20 shrink-0 place-items-center rounded-2xl bg-amber px-3 py-2 text-ink active:scale-[0.97]"><span className="font-display text-2xl leading-none font-extrabold tabular-nums">{row.coming}</span><span className="font-semibold">coming</span></Link> : null}
                {of.sorted && !search && [[-1, 'up', ArrowUp, i === 0] as const, [1, 'down', ArrowDown, i === found.length - 1] as const].map(([by, way, Arrow, end]) => (
                  <button key={way} type="button" onClick={() => !end && move(row, by)} aria-disabled={end} aria-label={`Move ${of.title!(row)} ${way}`} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-line/50 aria-disabled:opacity-25"><Arrow size={20} aria-hidden /></button>
                ))}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
