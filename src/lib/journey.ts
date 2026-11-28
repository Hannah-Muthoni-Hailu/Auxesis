import { z } from 'zod'
import { todayISO } from './batches'

// Journey steps a batch passes through after harvest, and the farm inputs farmers record.
// The labels here are the English text. Public pages translate them.

export const JOURNEY_EVENTS = ['collected', 'weighed', 'graded', 'packed', 'loaded', 'delivered'] as const
export type JourneyEventType = (typeof JOURNEY_EVENTS)[number]

export const journeyLabels: Record<JourneyEventType, string> = {
  collected: 'Collected from the farm',
  weighed: 'Weighed',
  graded: 'Graded',
  packed: 'Packed',
  loaded: 'Loaded for transport',
  delivered: 'Delivered',
}

export const FARM_INPUTS = ['spray', 'fertiliser', 'irrigation', 'other'] as const
export type FarmInputType = (typeof FARM_INPUTS)[number]

export const inputLabels: Record<FarmInputType, string> = {
  spray: 'Spraying',
  fertiliser: 'Fertiliser',
  irrigation: 'Irrigation',
  other: 'Other',
}

// What the public sees for a journey step.
export interface PublicJourneyEvent {
  batch_code: string
  event_type: JourneyEventType
  occurred_on: string
  location: string | null
  note: string | null
}

// What the public sees for a farm input: the type and the date only.
export interface PublicFarmInput {
  batch_code: string
  input_type: FarmInputType
  applied_on: string
}

// Full records, for staff and the farmer who owns the batch.
export interface StaffJourneyEvent extends Omit<PublicJourneyEvent, 'batch_code'> {
  id: string
  batch_id: string
}

export interface StaffFarmInput {
  id: string
  batch_id: string
  input_type: FarmInputType
  applied_on: string
  product: string | null
  safe_harvest_on: string | null
  note: string | null
}

const isoDate = /^\d{4}-\d{2}-\d{2}$/
const notFuture = (v: string) => v <= todayISO()
const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`)

export const journeyEventSchema = z.object({
  event_type: z.enum(JOURNEY_EVENTS),
  occurred_on: z
    .string()
    .regex(isoDate, 'Enter the date')
    .refine(notFuture, 'The date cannot be in the future'),
  location: optionalText(120),
  note: optionalText(300),
})
export type JourneyEventFormValues = z.infer<typeof journeyEventSchema>

export const farmInputSchema = z
  .object({
    input_type: z.enum(FARM_INPUTS),
    applied_on: z
      .string()
      .regex(isoDate, 'Enter the date')
      .refine(notFuture, 'The date cannot be in the future'),
    product: optionalText(120),
    safe_harvest_on: z.string().refine((v) => v === '' || isoDate.test(v), 'Enter a valid date'),
    note: optionalText(300),
  })
  .superRefine((v, ctx) => {
    if (v.safe_harvest_on && v.safe_harvest_on < v.applied_on) {
      ctx.addIssue({
        code: 'custom',
        path: ['safe_harvest_on'],
        message: 'The safe-harvest date cannot be before the application date',
      })
    }
  })
export type FarmInputFormValues = z.infer<typeof farmInputSchema>

const blankToNull = (v: string) => (v.trim() === '' ? null : v.trim())

export interface JourneyEventPayload {
  event_type: JourneyEventType
  occurred_on: string
  location: string | null
  note: string | null
}

export function toJourneyPayload(v: JourneyEventFormValues): JourneyEventPayload {
  return {
    event_type: v.event_type,
    occurred_on: v.occurred_on,
    location: blankToNull(v.location),
    note: blankToNull(v.note),
  }
}

export interface FarmInputPayload {
  input_type: FarmInputType
  applied_on: string
  product: string | null
  safe_harvest_on: string | null
  note: string | null
}

export function toFarmInputPayload(v: FarmInputFormValues): FarmInputPayload {
  return {
    input_type: v.input_type,
    applied_on: v.applied_on,
    product: blankToNull(v.product),
    safe_harvest_on: blankToNull(v.safe_harvest_on),
    note: blankToNull(v.note),
  }
}
