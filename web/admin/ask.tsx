import { Check, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type Question = { title: string; text?: string; yes: string; no: string; answer: (yes: boolean) => void }

let open: (question: Question) => void
let show: (note: { text: string; bad?: boolean }) => void

/** Asks before something that cannot be undone */
export const ask = (question: Omit<Question, 'answer'>) => new Promise<boolean>((answer) => open({ ...question, answer }))
/** A short note at the top of the screen, such as "Saved" */
export const say = (text: string) => show({ text })
/** The same, for what went wrong. It stays longer */
export const sorry = (text: string) => show({ text, bad: true })

/** Draws both. Once, around the whole admin. */
export function Asking() {
  const [question, setQuestion] = useState<Question>()
  const [note, setNote] = useState<{ text: string; bad?: boolean }>()
  const dialog = useRef<HTMLDialogElement>(null)
  open = setQuestion
  show = setNote

  useEffect(() => {
    if (question) dialog.current?.showModal()
  }, [question])
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(undefined), note.bad ? 8000 : 3500)
    return () => clearTimeout(timer)
  }, [note])

  function finish(yes: boolean) {
    dialog.current?.close()
    question?.answer(yes)
    setQuestion(undefined)
  }

  return (
    <>
      <dialog
        ref={dialog}
        aria-labelledby="question"
        onCancel={(e) => {
          e.preventDefault()
          finish(false)
        }}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl bg-card p-6 text-fg shadow-2xl transition duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] backdrop:bg-black/50 starting:scale-95 starting:opacity-0"
      >
        <h2 id="question" className="text-2xl">{question?.title}</h2>
        {question?.text && <p className="mt-2 text-lg text-pretty text-slate">{question.text}</p>}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => finish(false)} className="pill bg-amber text-ink">{question?.no}</button>
          <button type="button" onClick={() => finish(true)} className="pill border border-slate hover:bg-tint">{question?.yes}</button>
        </div>
      </dialog>
      <div role="status" className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-40 flex justify-center p-4">
        {note && (
          <p key={note.text} className="flex items-center gap-2 rounded-3xl bg-ink px-5 py-3 font-semibold text-white shadow-xl transition duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:-translate-y-3 starting:opacity-0">
            {note.bad ? <TriangleAlert size={20} aria-hidden className="shrink-0 text-amber" /> : <Check size={20} aria-hidden className="shrink-0 text-amber" />} {note.text}
          </p>
        )}
      </div>
    </>
  )
}
