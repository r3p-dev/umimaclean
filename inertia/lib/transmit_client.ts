import { Transmit } from '@adonisjs/transmit-client'

type ConnectionListener = (isDisconnected: boolean) => void
type ReconnectListener = () => void

let sharedClient: Transmit | null = null
let disconnected = false
let hadDisconnect = false

const connectionListeners = new Set<ConnectionListener>()
const reconnectListeners = new Set<ReconnectListener>()

function setDisconnected(next: boolean) {
  if (next) {
    hadDisconnect = true
  } else if (hadDisconnect) {
    hadDisconnect = false
    for (const listener of reconnectListeners) {
      listener()
    }
  }
  if (disconnected === next) {
    return
  }
  disconnected = next
  for (const listener of connectionListeners) {
    listener(next)
  }
}

// ORD-4, D122: single shared Transmit client per browser tab so multiple subscriptions reuse one EventSource.
export function getTransmitClient(): Transmit {
  if (sharedClient) {
    return sharedClient
  }

  const client = new Transmit({
    baseUrl: typeof window !== 'undefined' ? window.location.origin : '',
    onReconnectAttempt: (attempt) => {
      // Expected when a tab sleeps, the network blips or the page closes; only giving up is an error.
      console.warn('Transmit SSE reconnect attempt', attempt)
      setDisconnected(true)
    },
    onReconnectFailed: () => {
      console.error('Transmit SSE reconnect failed')
      setDisconnected(true)
    },
    onSubscribeFailed: (response) => {
      console.error('Transmit subscription failed', response.status, response.statusText)
    },
  })

  client.on('disconnected', () => {
    setDisconnected(true)
  })
  client.on('reconnecting', () => {
    setDisconnected(true)
  })
  client.on('connected', () => {
    setDisconnected(false)
  })

  sharedClient = client
  return client
}

export function getTransmitDisconnected(): boolean {
  return disconnected
}

export function subscribeTransmitConnection(listener: ConnectionListener): () => void {
  connectionListeners.add(listener)
  listener(disconnected)
  return () => {
    connectionListeners.delete(listener)
  }
}

export function subscribeTransmitReconnect(listener: ReconnectListener): () => void {
  reconnectListeners.add(listener)
  return () => {
    reconnectListeners.delete(listener)
  }
}
