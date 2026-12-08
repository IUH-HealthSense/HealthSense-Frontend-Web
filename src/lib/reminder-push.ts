import { reminderApi } from "@/services/reminder.service"
import { clearReminderBrowser, readReminderBinding, writeReminderBinding } from "./reminder-browser"

function publicKeyBytes(value: string): Uint8Array<ArrayBuffer> {
  const decoded = atob(value.replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(decoded, character => character.charCodeAt(0))
}
export async function enableReminderPush(userId: string, publicKey: string) {
  // Must be called from a user gesture, before the first network await.
  const permission = await Notification.requestPermission()
  if (permission !== "granted") return false
  const previous = await readReminderBinding()
  if (previous && previous.userId !== userId) await clearReminderBrowser()
  const registration = await navigator.serviceWorker.register("/reminders-sw.js", { scope: "/" })
  await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()
  if (subscription) {
    const actual = new Uint8Array(subscription.options.applicationServerKey ?? new ArrayBuffer(0))
    const expected = publicKeyBytes(publicKey)
    if (actual.length !== expected.length || actual.some((byte, i) => byte !== expected[i])) {
      await subscription.unsubscribe()
      subscription = null
    }
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKeyBytes(publicKey) })
  const json = subscription.toJSON()
  if (!json.keys?.p256dh || !json.keys.auth) throw new Error("Missing browser push keys")
  try {
    const subscriptionId = await reminderApi.subscribe(subscription.endpoint, json.keys.p256dh, json.keys.auth)
    await writeReminderBinding({ userId, subscriptionId })
  } catch (error) {
    await clearReminderBrowser()
    throw error
  }
  return true
}
export async function disableReminderPush() {
  const binding = await readReminderBinding()
  try { if (binding) await reminderApi.unsubscribe(binding.subscriptionId) }
  finally { await clearReminderBrowser() }
}
export async function reminderPushEnabled(userId: string) {
  const binding = await readReminderBinding()
  if (binding?.userId !== userId || Notification.permission !== "granted") return false
  const registration = await navigator.serviceWorker.getRegistration("/")
  return Boolean(await registration?.pushManager.getSubscription())
}

