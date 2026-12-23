import { useState } from 'react'
import { asset } from '../lib'
import { FlyerCard, PickPhoto } from './FlyerCard'

/** "I will be there", with your name and photo, to share with friends */
export default function AttendCard({ name, event, when, place }: { name: string; event: string; when: string; place: string }) {
  const [photo, setPhoto] = useState('')
  return (
    <section className="mt-10 border-t border-line pt-8">
      <h2 className="text-2xl">Tell your friends you are coming</h2>
      <p className="mt-1 text-slate">Add your photo if you like. It stays on your device.</p>
      <div className="mt-5 grid max-w-sm gap-4">
        <PickPhoto label={photo ? 'Choose another photo' : 'Add my photo'} pick={setPhoto} />
        <FlyerCard of={{ style: 'bold', kicker: 'I will be there', title: event, name, detail: [when, place].filter(Boolean).join('\n'), photo: photo || asset('photos/mic-mono.webp') }} />
      </div>
    </section>
  )
}
