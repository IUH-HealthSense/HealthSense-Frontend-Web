// Nonsecret binding shared with the service worker. Never persist bearer tokens here.
const cacheName = "healthsense-reminder-binding-v1"
const bindingPath = "/__healthsense_reminder_binding__"
export interface ReminderBinding { userId: string; subscriptionId: string }
export const supportsReminderPush = () => window.isSecureContext
  && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window

export async function readReminderBinding(): Promise<ReminderBinding | null> {
  if (!("caches" in window)) return null
  const response = await caches.match(bindingPath, { cacheName })
  return response ? response.json() as Promise<ReminderBinding> : null
}
export async function writeReminderBinding(binding: ReminderBinding) {
  const cache = await caches.open(cacheName)
  await cache.put(bindingPath, new Response(JSON.stringify(binding), { headers: { "Content-Type": "application/json" } }))
}
export async function clearReminderBrowser() {
  if (!("serviceWorker" in navigator)) return
  // Remove the binding first: delayed pushes for the old account will be ignored, including offline logout.
  if ("caches" in window) await caches.delete(cacheName)
  const registration = await navigator.serviceWorker.getRegistration("/")
  if (registration?.active?.scriptURL !== new URL("/reminders-sw.js", location.origin).href) return
  const notifications = await registration.getNotifications()
  notifications.forEach(notification => notification.close())
  const subscription = await registration.pushManager.getSubscription()
  await subscription?.unsubscribe()
}

