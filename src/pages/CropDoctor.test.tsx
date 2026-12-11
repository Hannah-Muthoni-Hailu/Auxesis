import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { problems } from '@/data/cropDoctor'
import { renderWithProviders } from '@/test/render'
import CropDoctor from './CropDoctor'

describe('Crop Doctor', () => {
  it('lists every problem and credits the source', () => {
    renderWithProviders(<CropDoctor />)
    for (const p of problems) expect(screen.getByText(p.name)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'AgroPests' })).toHaveAttribute('href', 'https://agropests.com/blog')
  })

  it('finds a problem from what the grower can see', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CropDoctor />)
    await user.type(screen.getByRole('searchbox'), 'silvery')
    expect(screen.getByText('Thrips')).toBeInTheDocument()
    expect(screen.queryByText('Fall armyworm')).not.toBeInTheDocument()
    expect(screen.getByText(/1 of 7 problems shown/)).toBeInTheDocument()
  })

  it('filters by crop and type, and clears', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CropDoctor />)
    await user.click(within(screen.getByRole('group', { name: 'Crop' })).getByRole('button', { name: 'Maize' }))
    expect(screen.getByText('Fall armyworm')).toBeInTheDocument()
    // Thrips is listed for many crops, so it stays; a tomato-only disease goes.
    expect(screen.getByText('Thrips')).toBeInTheDocument()
    expect(screen.queryByText('Bacterial spot')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByText('Bacterial spot')).toBeInTheDocument()
  })

  it('opens a row to show causes and spray groups, with the sulphur warning', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CropDoctor />)
    const button = screen.getByRole('button', { name: 'Show details: Bacterial spot' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    await user.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/copper oxychloride/)).toBeInTheDocument()
    expect(screen.getByText(/Do not use sulphur at flowering/)).toBeInTheDocument()
  })

  it('says plainly when a problem has no spray', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CropDoctor />)
    await user.click(screen.getByRole('button', { name: 'Show details: Tomato spotted wilt virus' }))
    expect(screen.getByText(/None\. This problem is managed by prevention/)).toBeInTheDocument()
  })

  it('shows a message when nothing matches', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CropDoctor />)
    await user.type(screen.getByRole('searchbox'), 'zzzz')
    expect(screen.getByText(/Nothing matches/)).toBeInTheDocument()
  })
})
