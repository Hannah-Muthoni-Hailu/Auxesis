// Content for the home page sections that are not products. Edit here.

export const audiences = [
  {
    heading: 'If you buy',
    text: 'Tell us the crop, how much, and where it is going. We reply with a price the same day.',
    cta: 'Request a quote',
    to: '/quote',
    primary: true,
  },
  {
    heading: 'If you grow',
    text: 'We pay at the agreed grade and price, with no fee on crops we buy ourselves. For others we charge only when your sale completes.',
    cta: 'Register your farm',
    to: '/work-with-us#farmers',
    primary: false,
  },
]

// Prices are not published yet, so the board shows a dash until real figures are added.
export const marketBoard = [
  { item: 'Cucumbers', unit: 'KES per kg', price: null as number | null },
  { item: 'Red capsicum', unit: 'KES per kg', price: null as number | null },
  { item: 'Yellow capsicum', unit: 'KES per kg', price: null as number | null },
  { item: 'Chillies', unit: 'KES per kg', price: null as number | null },
  { item: 'Butternuts', unit: 'KES per piece', price: null as number | null },
]
