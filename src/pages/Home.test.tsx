import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '@/test/render'
import Home from './Home'

describe('Home page structure', () => {
  it('has the sections in order: hero, buy and grow, stall prices, traceability, contact', () => {
    renderWithProviders(<Home />)
    const headings = screen.getAllByRole('heading').map((h) => h.textContent)
    expect(headings).toEqual([
      'Fresh Kenyan produce, traced from farm to market.',
      'If you buy',
      'If you grow',
      'On the stall today',
      'Every crate has a record',
      'Contact information',
    ])
  })

  it('sends buyers to the quote form and farmers to registration', () => {
    renderWithProviders(<Home />)
    expect(screen.getByRole('link', { name: 'Request a quote' })).toHaveAttribute('href', '/quote')
    expect(screen.getByRole('link', { name: 'Register your farm' })).toHaveAttribute('href', '/work-with-us#farmers')
  })

  it('switches the contact panel between our markets', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Home />)
    await user.click(screen.getByRole('tab', { name: 'Karatina farm' }))
    expect(screen.getByText('Karatina, Nyeri County')).toBeInTheDocument()
    expect(screen.queryByText(/Call first/)).not.toBeInTheDocument()
  })

  it('keeps the page short: no market board or placeholder stories', () => {
    renderWithProviders(<Home />)
    expect(screen.queryByText('This week at Marikiti')).not.toBeInTheDocument()
    expect(screen.queryByText('Stories from the field')).not.toBeInTheDocument()
  })
})
