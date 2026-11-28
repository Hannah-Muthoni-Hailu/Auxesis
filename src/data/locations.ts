// Where people can find Auxesis produce or visit us. Shown in the footer.
// Only places we trade from or visit are listed. Edit here when a stall or the farm changes.
//
// TO CONFIRM before launch: the City Park address (the sources we found disagree on its street
// and its opening days) and whether the Marikiti stall is still at Wakulima market.

export interface Location {
  name: string
  /** Shown after the name, in the visitor's language: "Our stall" or "Visits by appointment". */
  note: 'Our stall' | 'Visits by appointment'
  /** Short address shown under the name. */
  area: string
  /** The text Google Maps searches for when the visitor taps "Open in Maps". */
  mapQuery: string
}

export const locations: Location[] = [
  {
    name: 'Wakulima (Marikiti) Market',
    note: 'Our stall',
    area: 'Haile Selassie Avenue, Nairobi',
    mapQuery: 'Wakulima (Marikiti) Market, Haile Selassie Avenue, Nairobi',
  },
  {
    name: 'City Park Market',
    note: 'Our stall',
    area: 'Nairobi',
    mapQuery: 'City Park Market, Nairobi',
  },
  {
    name: 'Auxesis Karatina Farm',
    note: 'Visits by appointment',
    area: 'Karatina, Nyeri County',
    mapQuery: 'Karatina, Nyeri County, Kenya',
  },
]

export function mapsLink(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}
