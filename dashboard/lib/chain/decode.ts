/**
 * Event decoding for the indexer (docs/06-backend-api-indexer.md §4.2).
 * Topics are `(namespace, name)`; payloads are validated with the shared zod
 * schemas from @apstar/shared/events. On mismatch the raw payload is kept.
 */
import { scValToNative, xdr } from '@stellar/stellar-sdk'
import { isDeskEventName, parseEventPayload, type EventName } from '@apstar/shared/events'

export interface DecodedEvent {
  txHash: string
  eventIndex: number
  ledger: number
  ts: number
  contractId: string
  kind: string
  payload: Record<string, unknown>
  valid: boolean
  eventName: EventName | null
}

export function decodeTopicName(topic: xdr.ScVal | undefined): string {
  if (!topic) return ''
  const value = scValToNative(topic)
  return typeof value === 'string' ? value : String(value)
}

/** Convert decoded native values (bigint, buffers, maps) to JSON-safe values. */
export function jsonSafe(value: unknown): unknown {
  if (typeof value === 'bigint') return value.toString()
  if (value === null || value === undefined) return value
  if (Array.isArray(value)) return value.map(jsonSafe)
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return Buffer.from(value).toString('hex')
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value)
    if (proto === Object.prototype || proto === null || value instanceof Map) {
      const entries = value instanceof Map ? [...value.entries()] : Object.entries(value as Record<string, unknown>)
      const out: Record<string, unknown> = {}
      for (const [k, v] of entries) out[String(k)] = jsonSafe(v)
      return out
    }
    return String(value)
  }
  return value
}

export interface RawEventLike {
  txHash?: string
  ledger?: number
  ledgerClosedAt?: string
  // The SDK exposes a Contract object here, not a plain string.
  contractId?: string | { toString(): string }
  topic?: xdr.ScVal[]
  value?: xdr.ScVal
  id?: string
}

/**
 * Decode one RPC event. `index` is the 0-based position within the batch.
 * Returns null when the event has no usable topic name.
 */
export function decodeEvent(event: RawEventLike, index: number): DecodedEvent | null {
  const topic = event.topic ?? []
  if (topic.length < 2 || !event.value) return null
  const kind = decodeTopicName(topic[1])
  if (!kind) return null
  let native: unknown
  try {
    native = scValToNative(event.value)
  } catch {
    return null
  }
  const rawPayload = jsonSafe(native)
  const payload =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? (rawPayload as Record<string, unknown>)
      : { value: rawPayload }
  const eventName = isDeskEventName(kind) ? kind : null
  const parsed = eventName ? parseEventPayload(eventName, payload) : null
  const ts = event.ledgerClosedAt ? Math.floor(new Date(event.ledgerClosedAt).getTime() / 1000) : 0
  const rawContractId = event.contractId
  const contractId =
    typeof rawContractId === 'string' ? rawContractId : rawContractId ? String(rawContractId) : ''
  return {
    txHash: event.txHash ?? '',
    eventIndex: index,
    ledger: Number(event.ledger ?? 0),
    ts,
    contractId,
    kind,
    payload: (parsed as Record<string, unknown> | null) ?? payload,
    valid: parsed !== null,
    eventName,
  }
}

export function extractEntityIds(payload: Record<string, unknown>): {
  offerId: bigint | null
  tradeId: bigint | null
} {
  const asBigInt = (v: unknown): bigint | null => {
    if (typeof v === 'bigint') return v
    if (typeof v === 'number' && Number.isInteger(v)) return BigInt(v)
    if (typeof v === 'string' && /^\d+$/.test(v)) return BigInt(v)
    return null
  }
  return {
    offerId: asBigInt(payload.offer_id),
    tradeId: asBigInt(payload.trade_id),
  }
}
