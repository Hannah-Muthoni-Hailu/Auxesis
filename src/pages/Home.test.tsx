import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import Home from './Home'

describe('Home page structure', () => {
  it('has the sections in order: hero, audiences, what we do, traceability', () => {
    renderWithProviders(<Home />)
    const headings = screen.getAllByRole('heading').map((h) => h.textContent)
    expect(headings).toEqual([
      'Fresh Kenyan produce, traced from farm to market.',
      'Source produce',
      'Sell your produce',
      'We grow',
      'We buy',
      'We connect',
      'Every crate has a record',
    ])
  })

  it('sends buyers to the quote form and farmers to registration', () => {
    renderWithProviders(<Home />)
    expect(screen.getByRole('link', { name: /Request a supply quote/ })).toHaveAttribute('href', '/quote')
    expect(screen.getByRole('link', { name: /Register your farm/ })).toHaveAttribute('href', '/work-with-us#farmers')
  })

  it('keeps the page short: no market board or placeholder stories', () => {
    renderWithProviders(<Home />)
    expect(screen.queryByText('This week at Marikiti')).not.toBeInTheDocument()
    expect(screen.queryByText('Stories from the field')).not.toBeInTheDocument()
  })
})
