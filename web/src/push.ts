import { asset, load, save } from './lib'

/** news: for listeners. team: for who runs the station, in the admin */
export type About = 'news' | 'team'

/** On an iPhone only once the site is on the home screen */
export const canNotify = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const notified = (about: About) => canNotify() && Notification.permission === 'granted' && load<boolean>(`notify-${about}`, false)

async function tell(body?: object) {
  const answer = await fetch(asset('api/device.php'), body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => null)
  if (!answer || answer.error) throw new Error(answer?.error ?? 'It did not work. Check your connection and try again.')
  return answer
}

/** Turns notifications on this device on or off. Throws with a sentence for the visitor. */
export async function notify(about: About, on: boolean) {
  const team = about === 'team'
  if (on && (await Notification.requestPermission()) !== 'granted') throw new Error('Your browser blocks our notifications. Allow them in its settings for this site, then try again.')
  await navigator.serviceWorker.register(asset('sw.js'))
  const { pushManager } = await navigator.serviceWorker.ready
  const old = await pushManager.getSubscription()
  if (!on) {
    if (old) await tell({ endpoint: old.endpoint, team, off: true })
  } else {
    const options = { userVisibleOnly: true, applicationServerKey: (await tell()).key as string }
    const device = await pushManager.subscribe(options).catch(async () => {
      await old?.unsubscribe() // it said yes to an older key of ours
      return pushManager.subscribe(options)
    }).catch(() => {
      throw new Error('This browser cannot get notifications. Try Chrome, Edge or Firefox.')
    })
    await tell({ ...device.toJSON(), team })
  }
  save(`notify-${about}`, on)
}
