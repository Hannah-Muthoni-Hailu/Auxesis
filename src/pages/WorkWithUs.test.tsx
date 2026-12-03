import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeApi, type FakeApi } from '@/test/fakeApi'
import { renderWithProviders } from '@/test/render'
import WorkWithUs from './WorkWithUs'

const holder = vi.hoisted(() => ({ api: null as unknown as FakeApi }))
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: (method: string, path: string, body?: unknown) => holder.api.request(method, path, body),
}))

const inserts = () => holder.api.writes()
const sendButton = () => screen.getByRole('button', { name: 'Send' })
const tab = (name: 'Buyers' | 'Farmers') => screen.getByRole('tab', { name })
// Looks fields up by their label. Hidden tab panels are left out, so only the visible form is matched.
const field = (label: string) => screen.getByRole('textbox', { name: label })

describe('Work with us', () => {
  beforeEach(() => {
    holder.api = createFakeApi({})
  })

  it('shows one form at a time, switched with the Buyers and Farmers tabs', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    expect(screen.getByRole('heading', { name: 'Request a supply quote' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Register your farm' })).not.toBeInTheDocument()
    expect(tab('Buyers')).toHaveAttribute('aria-selected', 'true')

    await user.click(tab('Farmers'))
    expect(screen.getByRole('heading', { name: 'Register your farm' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Request a supply quote' })).not.toBeInTheDocument()
    expect(tab('Farmers')).toHaveAttribute('aria-selected', 'true')
  })

  it('opens the farmer form when the page is reached with #farmers', () => {
    renderWithProviders(<WorkWithUs />, '/work-with-us#farmers')
    expect(screen.getByRole('heading', { name: 'Register your farm' })).toBeInTheDocument()
    expect(tab('Farmers')).toHaveAttribute('aria-selected', 'true')
  })

  it('moves between tabs with the arrow keys', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    tab('Buyers').focus()
    await user.keyboard('{ArrowRight}')
    expect(tab('Farmers')).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Register your farm' })).toBeInTheDocument()
    await user.keyboard('{ArrowLeft}')
    expect(tab('Buyers')).toHaveFocus()
  })

  it('keeps what was typed when switching tabs', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    await user.type(field('Your name'), 'Mama Mboga Ltd')
    await user.click(tab('Farmers'))
    await user.click(tab('Buyers'))
    expect(field('Your name')).toHaveValue('Mama Mboga Ltd')
  })

  it('saves a buyer request as a quote enquiry', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    await user.type(field('Your name'), 'Mama Mboga Ltd')
    await user.type(field('Crops & weekly volume'), 'Capsicum 500kg')
    await user.type(field('Phone or WhatsApp'), '0712345678')
    await user.click(sendButton())

    expect(await screen.findByText("Thanks — we'll be in touch on WhatsApp.")).toBeInTheDocument()
    expect(inserts()).toHaveLength(1)
    expect(inserts()[0].path).toBe('/api/enquiries')
    expect(inserts()[0].body).toMatchObject({
      name: 'Mama Mboga Ltd',
      phone: '0712345678',
      message: 'Crops & weekly volume: Capsicum 500kg',
    })
  })

  it('saves a farmer registration, reading the county from before the comma', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    await user.click(tab('Farmers'))
    await user.type(field('Your name'), 'Wanjiku Kamau')
    await user.type(field('County & crop'), 'Kirinyaga, cucumbers')
    await user.type(field('Phone or WhatsApp'), '0712345678')
    await user.click(sendButton())

    expect(await screen.findByText("Thanks — we'll be in touch on WhatsApp.")).toBeInTheDocument()
    expect(inserts()[0].path).toBe('/api/registrations')
    expect(inserts()[0].body).toMatchObject({
      name: 'Wanjiku Kamau',
      phone: '0712345678',
      county: 'Kirinyaga',
      crops: 'Kirinyaga, cucumbers',
    })
  })

  it('rejects a bad phone number and saves nothing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    await user.click(tab('Farmers'))
    await user.type(field('Your name'), 'Wanjiku')
    await user.type(field('County & crop'), 'Nyeri, chillies')
    await user.type(field('Phone or WhatsApp'), '123')
    await user.click(sendButton())
    expect(await screen.findByText(/Enter a valid phone number/)).toBeInTheDocument()
    expect(inserts()).toHaveLength(0)
  })

  it('says so when the request cannot be saved', async () => {
    holder.api = createFakeApi({}, { writeError: 'Failed to fetch', status: 0 })
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    await user.type(field('Your name'), 'Mama Mboga')
    await user.type(field('Crops & weekly volume'), 'Capsicum')
    await user.type(field('Phone or WhatsApp'), '0712345678')
    await user.click(sendButton())
    expect(await screen.findByText(/could not send that/i)).toBeInTheDocument()
    expect(screen.queryByText(/Thanks/)).not.toBeInTheDocument()
  })

  it('saves nothing when the hidden bot-trap field is filled', async () => {
    const user = userEvent.setup()
    renderWithProviders(<WorkWithUs />)
    await user.type(field('Your name'), 'Bot')
    await user.type(field('Crops & weekly volume'), 'x')
    await user.type(field('Phone or WhatsApp'), '0712345678')
    fireEvent.change(document.getElementById('For buyers-website') as HTMLInputElement, {
      target: { value: 'http://spam.example' },
    })
    await user.click(sendButton())
    await waitFor(() => expect(screen.getByText(/Thanks/)).toBeInTheDocument())
    expect(inserts()).toHaveLength(0)
  })

  it('keeps the two tab panels labelled by their tabs', () => {
    renderWithProviders(<WorkWithUs />)
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByRole('heading', { name: 'Request a supply quote' })).toBeInTheDocument()
    expect(panel).toHaveAttribute('aria-labelledby', 'tab-buyers')
  })
})
