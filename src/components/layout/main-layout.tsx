import { Outlet } from "react-router-dom"
import { AssistantWidget } from "@/components/assistant/assistant-widget"
import { AppSidebar } from "./app-sidebar"
import { Topbar } from "./topbar"
import { AppShellProvider } from "./app-shell-provider"
import { VoiceCallProvider } from "@/components/consultation-call/voice-call-provider"
import { useAuthStore } from "@/stores/auth-store"
import { ReminderAlert } from "@/components/reminders/reminder-alert"

/**
 * Khung chung của mọi trang trong app: sidebar + topbar + vùng nội dung có khoảng đệm thống nhất.
 * Nội dung từng trang dựng bằng Page / PageHeader / PageBody / PageFooter (./page.tsx).
 * --app-topbar-h và --app-page-pad để trang `fill` tính chiều cao còn lại.
 */
function AppShellInner() {
  return (
    <div className="app-canvas min-h-screen flex text-foreground font-sans [--app-topbar-h:4rem]">
      <AppSidebar />
      <div className="flex-1 min-w-0 flex flex-col pl-[92px]">
        <Topbar />
        <main className="flex-1 flex flex-col w-full min-w-0 p-(--app-page-pad) [--app-page-pad:0.75rem] sm:[--app-page-pad:1rem]">
          <Outlet />
        </main>
      </div>
      {/* Trợ lý AI nổi ở góc phải dưới, có trên mọi trang trong app */}
      <AssistantWidget />
      <ReminderAlert />
    </div>
  )
}

export function MainLayout() {
  const userId = useAuthStore((state) => state.userSession?.userId)
  return (
    <AppShellProvider>
      <VoiceCallProvider key={String(userId ?? "anonymous")}><AppShellInner /></VoiceCallProvider>
    </AppShellProvider>
  )
}
