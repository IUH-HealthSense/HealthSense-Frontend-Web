import { useEffect, useEffectEvent, useState } from "react"
import { Client, type IMessage } from "@stomp/stompjs"
import SockJS from "sockjs-client"

import { env } from "@/config"
import { useAuthStore } from "@/stores/auth-store"
import type { ApiResponse } from "@/types/base"
import type { ConsultationMessageItem } from "@/types/consultation"
import { parseJsonWithExactIntegers } from "@/lib/json"

type SocketStatus = "idle" | "connecting" | "connected" | "error"

/**
 * Socket chat — CHIỀU NHẬN DUY NHẤT.
 *
 * Kiến trúc thống nhất của hệ thống: gửi luôn đi HTTP POST
 * (/api/consultation-sessions/{id}/messages), server lưu xong tự phát vào
 * topic; WS/STOMP chỉ để nghe tin đẩy về. Không còn publish từ client.
 */
export function useConsultationSocket(
  sessionId: string | number | null,
  onMessage: (message: ConsultationMessageItem) => void,
  onConnected: () => void,
) {
  const accessToken = useAuthStore((state) => state.accessToken)
  const [connectionStatus, setConnectionStatus] = useState<SocketStatus>("connecting")
  const receive = useEffectEvent(onMessage)
  const connected = useEffectEvent(onConnected)

  useEffect(() => {
    if (!sessionId || !accessToken) {
      setConnectionStatus("idle")
      return
    }
    let alive = true
    setConnectionStatus("connecting")

    const stompClient = new Client({
      reconnectDelay: 4000,
      connectionTimeout: 10000,
      connectHeaders: {
        Authorization: `Bearer ${accessToken}`,
      },
      webSocketFactory: () => new SockJS(`${env.API_BASE_URL}/ws/consultations`),
      onConnect: () => {
        if (!alive) return
        setConnectionStatus("connected")
        stompClient.subscribe(`/topic/consultation-sessions/${sessionId}`, (frame: IMessage) => {
          if (!alive) return
          try {
            const parsed = parseJsonWithExactIntegers<ApiResponse<ConsultationMessageItem> & ConsultationMessageItem>(frame.body)
            // Support both wrapped ApiResponse { code: 1000, data: { ... } } and raw ConsultationMessageItem
            const messageData: ConsultationMessageItem | undefined = parsed?.data
              ? parsed.data
              : parsed?.id && parsed?.sessionId
                ? parsed
                : undefined

            if (messageData) {
              receive(messageData)
            } else {
              if (import.meta.env.DEV) {
                console.warn(
                  "[WebSocket] Received frame body that does not match expected ApiResponse or ConsultationMessageItem shape:",
                  frame.body
                )
              }
            }
          } catch (e) {
            if (import.meta.env.DEV) {
              console.error("[WebSocket] Failed to parse message frame body:", e, frame.body)
            }
          }
        })
        // Runs for the initial connection AND every subsequent reconnect.
        connected()
      },
      beforeConnect: () => {
        if (alive) setConnectionStatus("connecting")
      },
      onWebSocketClose: () => {
        if (alive) setConnectionStatus("connecting")
      },
      onStompError: (frame) => {
        if (!alive) return
        if (import.meta.env.DEV) {
          console.warn("[WebSocket] STOMP error frame:", frame)
        }
        setConnectionStatus("error")
      },
      onWebSocketError: (event) => {
        if (!alive) return
        if (import.meta.env.DEV) {
          console.warn("[WebSocket] Transport error:", event)
        }
        setConnectionStatus("error")
      },
    })

    stompClient.activate()
    const reconnect = () => {
      if (alive && !stompClient.connected) stompClient.forceDisconnect()
    }
    window.addEventListener("online", reconnect)

    return () => {
      alive = false
      window.removeEventListener("online", reconnect)
      void stompClient.deactivate({ force: true })
    }
  }, [accessToken, sessionId])

  const status = sessionId && accessToken ? connectionStatus : "idle"

  return { status }
}
