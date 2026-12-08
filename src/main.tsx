import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './index.css'
import App from './App'
import { AppProviders } from './app/providers'

// Retire the previous reminder-only push registration; the web now configures schedules only.
if ('caches' in window) void caches.delete('healthsense-reminder-binding-v1').catch(() => {})
if ('serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then(registrations => Promise.all(
    registrations.filter(registration => [registration.active,registration.waiting,registration.installing]
      .some(worker => worker && new URL(worker.scriptURL).pathname === '/reminders-sw.js'))
      .map(async registration => {
        try {
          const notifications = await registration.getNotifications()
          notifications.filter(notification => notification.tag.startsWith('healthsense-reminder-')).forEach(notification => notification.close())
          const subscription = await registration.pushManager.getSubscription()
          await subscription?.unsubscribe()
        } finally {
          await registration.unregister()
        }
      })
  )).catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders>
      <App />
    </AppProviders>
  </StrictMode>,
)
