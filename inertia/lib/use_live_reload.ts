import { useCallback, useEffect, useRef, useState } from 'react'
import { router } from '@inertiajs/react'
import {
  getTransmitClient,
  getTransmitDisconnected,
  subscribeTransmitConnection,
  subscribeTransmitReconnect,
} from '~/lib/transmit_client'

const COALESCE_MS = 500

export type UseLiveReloadOptions = {
  enabled?: boolean
  isDirty?: boolean
}

export type LiveReloadState = {
  isDisconnected: boolean
  hasPendingUpdate: boolean
  applyPendingUpdate: () => void
}

// ORD-4: subscribes to Transmit channels, coalesces bursts, reloads on reconnect, and respects dirty forms.
export function useLiveReload(
  channels: ReadonlyArray<string>,
  only: ReadonlyArray<string>,
  options: UseLiveReloadOptions = {}
): LiveReloadState {
  const { enabled = true, isDirty = false } = options
  const [isDisconnected, setIsDisconnected] = useState(getTransmitDisconnected)
  const [hasPendingUpdate, setHasPendingUpdate] = useState(false)

  const channelsKey = channels.join('|')
  const onlyKey = only.join('|')

  const isDirtyRef = useRef(isDirty)
  const onlyRef = useRef(only)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    isDirtyRef.current = isDirty
    onlyRef.current = only
  }, [isDirty, only])

  const performReload = useCallback(() => {
    setHasPendingUpdate(false)
    const reloadOnly = onlyRef.current
    if (reloadOnly.length > 0) {
      router.reload({ only: [...reloadOnly] })
      return
    }
    router.reload()
  }, [])

  const scheduleReload = useCallback(() => {
    if (isDirtyRef.current) {
      setHasPendingUpdate(true)
      return
    }
    if (timerRef.current !== null) {
      return
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      if (isDirtyRef.current) {
        setHasPendingUpdate(true)
        return
      }
      performReload()
    }, COALESCE_MS)
  }, [performReload])

  useEffect(() => {
    if (!enabled || channels.length === 0) {
      return
    }

    const unsubscribeConnection = subscribeTransmitConnection(setIsDisconnected)
    const unsubscribeReconnect = subscribeTransmitReconnect(() => {
      scheduleReload()
    })

    const client = getTransmitClient()
    const cleanups: Array<() => void> = []

    for (const channel of channels) {
      const subscription = client.subscription(channel)
      const stop = subscription.onMessage(() => {
        scheduleReload()
      })
      subscription.create().catch((error: unknown) => {
        console.error(`Transmit subscribe error on ${channel}`, error)
      })
      cleanups.push(() => {
        stop()
        subscription.delete().catch((error: unknown) => {
          console.error(`Transmit unsubscribe error on ${channel}`, error)
        })
      })
    }

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
      unsubscribeConnection()
      unsubscribeReconnect()
      for (const cleanup of cleanups) {
        cleanup()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, channelsKey, onlyKey, scheduleReload])

  return {
    isDisconnected: enabled ? isDisconnected : false,
    hasPendingUpdate,
    applyPendingUpdate: performReload,
  }
}
