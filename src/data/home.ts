// Content for the home page sections that are not products. Edit here.

export const audiences = [
  {
    tag: 'For buyers',
    title: 'Source produce',
    text: 'Steady volumes, graded to spec.',
    cta: 'Request a supply quote',
    to: '/quote',
  },
  {
    tag: 'For farmers',
    title: 'Sell your produce',
    text: 'Clear grades, clear fees, prompt payment.',
    cta: 'Register your farm',
    to: '/work-with-us#farmers',
  },
]

export const whatWeDo = [
  {
    n: '01',
    title: 'We grow',
    text: 'Cucumbers, capsicum, chillies and butternuts from our own farm.',
  },
  {
    n: '02',
    title: 'We buy',
    text: 'Contracted farmers paid at an agreed grade and price.',
  },
  {
    n: '03',
    title: 'We connect',
    text: 'Farmers linked to buyers. Fees only when a sale completes.',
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

// Placeholder story titles carried over from the Lovable site. Replace with real articles.
export const stories = [
  { tag: 'Farmers', title: 'Growing grade-A capsicum in Central Kenya', meta: 'Guide · 6 min' },
  { tag: 'Market', title: 'Fresh produce outlook for November', meta: 'Market report · 3 min' },
  { tag: 'Stories', title: 'Farmer profile: selling beyond the local broker', meta: 'Profile · 5 min' },
]
