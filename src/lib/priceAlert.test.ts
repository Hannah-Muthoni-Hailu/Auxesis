import { describe, expect, it } from 'vitest'
import { alertWhatsAppText, normaliseKenyanMobile, priceAlertFormSchema, toAlertPayload, unitFor } from './priceAlert'

describe('normaliseKenyanMobile', () => {
  it.each([
    ['0712345678', '254712345678'],
    ['+254 712 345 678', '254712345678'],
    ['254112345678', '254112345678'],
    ['712-345-678', '254712345678'],
  ])('reads %s', (input, out) => expect(normaliseKenyanMobile(input)).toBe(out))

  it.each(['', '+14155550123', '0212345678', '12345', 'abc', '0712345678901'])('refuses %s', (input) =>
    expect(normaliseKenyanMobile(input)).toBeNull(),
  )
})

describe('priceAlertFormSchema', () => {
  const ok = { crop: 'Chillies', direction: 'above', target: '150', phone: '0712345678', website: '' }
  it('accepts a good form and builds the payload', () => {
    const parsed = priceAlertFormSchema.parse(ok)
    expect(toAlertPayload(parsed)).toEqual({ crop: 'Chillies', direction: 'above', target_kes: 150, phone: '0712345678' })
  })
  it.each([{ crop: '' }, { target: '' }, { target: '12.5' }, { target: '0' }, { target: '100001' }, { phone: '12345' }, { direction: 'x' }])(
    'rejects %j',
    (bad) => expect(priceAlertFormSchema.safeParse({ ...ok, ...bad }).success).toBe(false),
  )
})

describe('helpers', () => {
  it('counts butternuts per piece and everything else per kg', () => {
    expect(unitFor('Butternuts')).toBe('piece')
    expect(unitFor('Chillies')).toBe('kg')
  })
  it('writes a WhatsApp message for a reached alert', () => {
    const text = alertWhatsAppText({ crop: 'Red Capsicum', direction: 'above', target_kes: 150, price_at_trigger: 160 }, 'https://x.test')
    expect(text).toContain('Red Capsicum is now KSh 160 per kg, above your KSh 150')
    expect(text).toContain('https://x.test/tracker')
  })
})
