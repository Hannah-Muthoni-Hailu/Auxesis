import { HTTPException } from 'hono/http-exception'
import type { Context } from 'hono'
import { z } from 'zod'
import { STAGES } from './types.ts'

export const CROPS = [
  'Local Cucumber',
  'English Cucumber',
  'Red Capsicum',
  'Yellow Capsicum',
  'Chillies',
  'Butternuts',
  'Broccoli',
  'Cauliflower',
  'Zucchini',
] as const

export function fail(status: 400 | 401 | 403 | 404 | 409 | 429 | 503, message: string): never {
  throw new HTTPException(status, { message })
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date')
const optionalDate = z.union([isoDate, z.literal('')]).nullable().optional()
const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`).nullable().optional()
const phone = z
  .string()
  .trim()
  .refine((v) => /^\+?[\d\s\-()]+$/.test(v) && v.replace(/\D/g, '').length >= 7 && v.length <= 30, 'Enter a valid phone number')

// ---- Batches

const batchFields = {
  farm_id: z.string().min(1),
  crop: z.enum(CROPS),
  variety: optionalText(80),
  stage: z.enum(STAGES),
  planted_on: isoDate,
  expected_harvest: optionalDate,
  harvested_on: optionalDate,
  market_ready_on: optionalDate,
  quantity_kg: z.number().int().min(0).max(10_000_000),
  block: optionalText(60),
  grade: optionalText(10),
  notes: optionalText(500),
  featured: z.boolean(),
  sold_out: z.boolean(),
}

export const batchCreateSchema = z.object({
  ...batchFields,
  stage: batchFields.stage.optional(),
  featured: batchFields.featured.optional(),
  sold_out: batchFields.sold_out.optional(),
})
export const batchUpdateSchema = z.object(batchFields).partial()

// ---- Journey events and farm inputs

export const journeyEventSchema = z.object({
  event_type: z.enum(['collected', 'weighed', 'graded', 'packed', 'loaded', 'delivered']),
  occurred_on: isoDate,
  location: optionalText(120),
  note: optionalText(300),
})

export const farmInputSchema = z
  .object({
    input_type: z.enum(['spray', 'fertiliser', 'irrigation', 'other']),
    applied_on: isoDate,
    product: optionalText(120),
    safe_harvest_on: optionalDate,
    note: optionalText(300),
  })
  .refine((v) => !v.safe_harvest_on || v.safe_harvest_on >= v.applied_on, {
    message: 'The safe-harvest date cannot be before the application date',
  })

// ---- Public forms

export const enquirySchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(120),
  phone,
  email: z.string().trim().max(200).refine((v) => v === '' || z.email().safeParse(v).success, 'Enter a valid email').nullable().optional(),
  crop: optionalText(120),
  quantity: optionalText(120),
  delivery_point: optionalText(200),
  message: optionalText(2000),
})

export const registrationSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(120),
  phone,
  county: z.string().trim().min(1, 'Enter your county').max(80),
  crops: z.string().trim().min(1, 'Tell us what you grow').max(200),
  volume: optionalText(120),
  message: optionalText(2000),
})

// ---- Market prices and price alerts

/** A Kenyan mobile number in any common spelling (0712…, +254712…, 712…) as 2547…, or null. */
export function normaliseKenyanMobile(raw: string): string | null {
  const m = /^(?:\+?254|0)?([17]\d{8})$/.exec(raw.replace(/[\s\-()]/g, ''))
  return m ? `254${m[1]}` : null
}

export const cropSchema = z.enum(CROPS)
export const unitFor = (crop: (typeof CROPS)[number]) => (crop === 'Butternuts' ? 'piece' : 'kg')

export const setPriceSchema = z.object({ price_kes: z.number().int().min(1, 'Enter a price').max(100_000, 'That price looks too high') })

export const priceAlertSchema = z.object({
  crop: cropSchema,
  direction: z.enum(['above', 'below']),
  target_kes: z.number().int().min(1, 'Enter a price').max(100_000, 'That price looks too high'),
  phone: z.string().trim().refine((v) => normaliseKenyanMobile(v) !== null, 'Enter a Kenyan mobile number, for example 0712 345 678'),
})

export const cancelAlertSchema = z.object({ token: z.string().min(10).max(100) })

// ---- Farms and accounts

export const farmSchema = z.object({
  name: z.string().trim().min(1, 'Enter the farm name').max(120),
  county: z.string().trim().min(1, 'Enter the county').max(80),
  farmer: optionalText(120),
  is_own_farm: z.boolean().optional(),
})

export const passwordSchema = z.string().min(10, 'Use at least 10 characters').max(128, 'Use at most 128 characters')
export const emailSchema = z.string().trim().max(200).pipe(z.email('Enter a valid email address'))

export const createUserSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  isStaff: z.boolean().optional(),
  farmId: z.string().min(1).optional(),
})

/** Reads the JSON body and checks it. Anything outside the schema is dropped, and a bad body is a 400. */
export async function body<S extends z.ZodType>(c: Context, schema: S): Promise<z.output<S>> {
  let raw: unknown
  try {
    raw = await c.req.json()
  } catch {
    fail(400, 'Send the details as JSON')
  }
  const result = schema.safeParse(raw)
  if (!result.success) fail(400, result.error.issues[0]?.message ?? 'Check the details and try again')
  return result.data
}

/** Empty text becomes "nothing", and left-out fields stay left out. */
export function clean<T extends Record<string, unknown>>(data: T): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) out[key] = value === '' ? null : value
  }
  return out
}
