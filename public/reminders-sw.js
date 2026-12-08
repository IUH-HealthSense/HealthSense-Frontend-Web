/* Only measurement reminders. No caching of application pages or API responses. */
const bindingCache = "healthsense-reminder-binding-v1"
self.addEventListener("install", event => { event.waitUntil(self.skipWaiting()) })
self.addEventListener("activate", event => { event.waitUntil(self.clients.claim()) })

self.addEventListener("push", event => {
  event.waitUntil((async () => {
    if (!event.data) return
    const payload = event.data.json()
    const response = await caches.match("/__healthsense_reminder_binding__", { cacheName: bindingCache })
    const binding = response ? await response.json() : null
    if (!binding || payload.userId !== binding.userId || payload.subscriptionId !== binding.subscriptionId) return
    if (typeof payload.occurrenceId !== "string") return
    await self.registration.showNotification("HealthSense · Nhắc đo", {
      body: "Đã đến giờ đo theo lịch của bạn. Mở để xem và quản lý lời nhắc.",
      icon: "/logo.png",
      tag: "healthsense-reminder-" + payload.occurrenceId,
      data: { userId: binding.userId },
    })
  })())
})
self.addEventListener("notificationclick", event => {
  event.notification.close()
  event.waitUntil((async () => {
    // Open the authenticated page; never store an access token in the worker.
    const target = new URL("/app/general/reminders", self.location.origin).href
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true })
    const client = windows.find(window => new URL(window.url).origin === self.location.origin)
    if (client) { await client.navigate(target); await client.focus() }
    else await self.clients.openWindow(target)
  })())
})

