import { useEffect, useRef, useState } from 'react'

interface UseWebSocketOptions {
  path: string | null
  onMessage: (data: unknown) => void
}

export function useQueueWebSocket({ path, onMessage }: UseWebSocketOptions) {
  const [connectionMode, setConnectionMode] = useState<'live' | 'polling'>('polling')
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage

  useEffect(() => {
    if (!path) return
    let ws: WebSocket | null = null
    let closed = false
    let retryDelay = 1500
    let timer: number | undefined

    const buildWsUrl = () => {
      const configured = import.meta.env.VITE_WS_BASE_URL
      if (configured) {
        return `${configured.replace(/\/$/, '')}${path.replace(/^\/ws/, '')}`
      }
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      return `${proto}//${window.location.host}${path}`
    }

    const connect = () => {
      if (closed) return
      try {
        ws = new WebSocket(buildWsUrl())
        ws.onopen = () => {
          setConnectionMode('live')
          retryDelay = 1500
        }
        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data)
            onMessageRef.current(parsed)
          } catch {
            // ignore non-json pong
          }
        }
        ws.onerror = () => {
          setConnectionMode('polling')
        }
        ws.onclose = () => {
          setConnectionMode('polling')
          if (!closed) {
            timer = window.setTimeout(connect, Math.min(retryDelay, 15000))
            retryDelay *= 1.5
          }
        }
      } catch {
        setConnectionMode('polling')
      }
    }

    connect()
    return () => {
      closed = true
      if (timer) window.clearTimeout(timer)
      ws?.close()
    }
  }, [path])

  return { connectionMode }
}
