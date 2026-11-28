import { describe, expect, it } from 'vitest'
import { todayISO } from './batches'
import { farmInputSchema, journeyEventSchema, toFarmInputPayload, toJourneyPayload } from './journey'

const yesterday = () => {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return todayISO(d)
}

describe('journey step form', () => {
  it('accepts a step dated today or earlier', () => {
    expect(journeyEventSchema.safeParse({ event_type: 'graded', occurred_on: todayISO(), location: '', note: '' }).success).toBe(true)
    expect(journeyEventSchema.safeParse({ event_type: 'graded', occurred_on: yesterday(), location: '', note: '' }).success).toBe(true)
  })

  it('refuses a date in the future', () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const result = journeyEventSchema.safeParse({
      event_type: 'packed',
      occurred_on: todayISO(tomorrow),
      location: '',
      note: '',
    })
    expect(result.success).toBe(false)
  })

  it('turns blank place and note into nulls', () => {
    expect(
      toJourneyPayload({ event_type: 'delivered', occurred_on: '2026-11-01', location: '  ', note: '' }),
    ).toEqual({ event_type: 'delivered', occurred_on: '2026-11-01', location: null, note: null })
  })
})

describe('farm record form', () => {
  const base = { input_type: 'spray', applied_on: '2026-11-01', product: '', safe_harvest_on: '', note: '' } as const

  it('accepts a spray with no safe-harvest date', () => {
    expect(farmInputSchema.safeParse(base).success).toBe(true)
  })

  it('refuses a safe-harvest date before the application date', () => {
    const result = farmInputSchema.safeParse({ ...base, safe_harvest_on: '2026-10-20' })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues[0].path).toEqual(['safe_harvest_on'])
  })

  it('keeps product and safe-harvest date in the payload for staff, with blanks as nulls', () => {
    expect(toFarmInputPayload({ ...base, product: 'Example spray', safe_harvest_on: '2026-11-15' })).toEqual({
      input_type: 'spray',
      applied_on: '2026-11-01',
      product: 'Example spray',
      safe_harvest_on: '2026-11-15',
      note: null,
    })
    expect(toFarmInputPayload(base).product).toBeNull()
  })
})
