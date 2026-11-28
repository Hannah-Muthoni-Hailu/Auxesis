import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { locations, mapsLink } from '@/data/locations'
import { renderWithProviders } from '@/test/render'
import Footer from './Footer'

describe('Footer', () => {
  it('lists each place we trade from or visit, with a map link', () => {
    renderWithProviders(<Footer />)
    const heading = screen.getByText('Find us')
    const column = heading.parentElement!
    for (const loc of locations) {
      const item = within(column).getByText(loc.name).closest('li')!
      expect(within(item).getByRole('link', { name: 'Open in Maps' })).toHaveAttribute('href', mapsLink(loc.mapQuery))
    }
  })

  it('shows the Karatina farm as a visit by appointment', () => {
    renderWithProviders(<Footer />)
    expect(screen.getByText(/Visits by appointment · Karatina, Nyeri County/)).toBeInTheDocument()
  })
})
