import { z } from 'zod'

// Price alerts: a visitor picks a crop, "above" or "below", a target price and a mobile number.

export type AlertDirection = 'above' | 'below'

/** A Kenyan mobile number in any common spelling (0712…, +254712…, 712…) as 2547…, or null. */
export function normaliseKenyanMobile(raw: string): string | null {
  const m = /^(?:\+?254|0)?([17]\d{8})$/.exec(raw.replace(/[\s\-()]/g, ''))
  return m ? `254${m[1]}` : null
}

export const unitFor = (crop: string) => (crop === 'Butternuts' ? 'piece' : 'kg')

export const priceAlertFormSchema = z.object({
  crop: z.string().min(1, 'Choose a crop'),
  direction: z.enum(['above', 'below']),
  target: z
    .string()
    .trim()
    .regex(/^\d+$/, 'Enter a whole number of shillings')
    .refine((v) => Number(v) >= 1 && Number(v) <= 100_000, 'Enter a price between 1 and 100,000'),
  phone: z
    .string()
    .trim()
    .refine((v) => normaliseKenyanMobile(v) !== null, 'Enter a Kenyan mobile number, for example 0712 345 678'),
  // Honeypot: real visitors never see or fill this. Bots often do.
  website: z.string(),
})

export type PriceAlertFormValues = z.infer<typeof priceAlertFormSchema>

export interface PriceAlertPayload {
  crop: string
  direction: AlertDirection
  target_kes: number
  phone: string
}

export const toAlertPayload = (v: PriceAlertFormValues): PriceAlertPayload => ({
  crop: v.crop,
  direction: v.direction,
  target_kes: Number(v.target),
  phone: v.phone.trim(),
})

export interface MarketPrice {
  crop: string
  price_kes: number
  previous_price: number | null
  unit: 'kg' | 'piece'
  updated_at: string
}

// What staff see for an alert (it holds a phone number, so only staff can load these).
export interface StaffPriceAlert {
  id: string
  crop: string
  direction: AlertDirection
  target_kes: number
  phone: string
  status: 'active' | 'triggered'
  price_at_trigger: number | null
  triggered_at: string | null
  notified_at: string | null
  notified_via: 'sms' | 'manual' | null
  created_at: string
}

/** A ready-to-send WhatsApp message for an alert that fired. */
export function alertWhatsAppText(a: Pick<StaffPriceAlert, 'crop' | 'direction' | 'target_kes' | 'price_at_trigger'>, origin: string): string {
  return (
    `Hello, this is Auxesis. ${a.crop} is now KSh ${a.price_at_trigger} per ${unitFor(a.crop)}, ` +
    `${a.direction} your KSh ${a.target_kes} price alert. See today's prices: ${origin}/tracker`
  )
}
