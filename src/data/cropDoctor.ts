// The rows of the Crop Doctor table. Edit the wording here and the page updates.
//
// Facts were read from the AgroPests blog (agropests.com/blog) and rewritten in our own words.
// Only pests and diseases whose articles gave symptoms, cause and control are included.
// Product brand names are left out on purpose: the table names active ingredients only.
// Numbers such as rates and spray intervals are not given in the source, so none appear here.

export type Kind = 'Pest' | 'Disease' | 'Virus'

export interface Problem {
  id: string
  name: string
  kind: Kind
  /** Crops named in the source. "Many crops" means the source does not limit it. */
  crops: string[]
  /** What you see in the field. */
  signs: string
  /** What causes it and how it spreads. */
  cause: string
  /** Steps a grower can take without spraying. */
  actions: string[]
  /** More about the life cycle or damage. */
  detail?: string
  /** Active ingredients named in the source, grouped by type. Empty when none is named. */
  treatments: { group: string; ingredients: string }[]
  /** Warnings that must stay next to the treatment. */
  caution?: string
}

export const ANY_CROP = 'Many crops'

export const problems: Problem[] = [
  {
    id: 'fall-armyworm',
    name: 'Fall armyworm',
    kind: 'Pest',
    crops: ['Maize', 'Sorghum', 'Sugar cane'],
    signs: 'Caterpillars eat see-through "windows" into the leaves.',
    cause: 'Moth (Spodoptera frugiperda). Adults fly at night and lay eggs under the leaves near the base of the stem.',
    actions: ['Check the underside of leaves near the stem base for egg clusters.', 'Expect faster build-up in hot weather, because the life cycle shortens as temperature rises.'],
    detail:
      'Eggs hatch in 3 to 5 days. The caterpillars feed for 14 to 22 days, then pupate in a reddish-brown cocoon 2 to 3 cm long. Adults emerge after 8 to 9 days and start laying about 3 to 4 days later. First reported in Kenya in early 2017.',
    treatments: [
      { group: 'Diamides', ingredients: 'chlorantraniliprole, flubendiamide' },
      { group: 'Avermectins', ingredients: 'abamectin, emamectin benzoate' },
      { group: 'Oxadiazines', ingredients: 'indoxacarb' },
      { group: 'Benzoylphenyl ureas', ingredients: 'lufenuron' },
      { group: 'Juvenile hormone mimics', ingredients: 'pyriproxyfen' },
      { group: 'Organophosphates', ingredients: 'acephate' },
    ],
  },
  {
    id: 'thrips',
    name: 'Thrips',
    kind: 'Pest',
    crops: [ANY_CROP],
    signs: 'Silvery or discoloured leaves with small black droppings.',
    cause: 'Tiny insects (about 1.3 mm, with fringed wings) that pierce the leaf surface and suck out the cell contents. Warm weather speeds them up, with egg to adult in about two weeks and up to about 8 generations a year.',
    actions: ['Use a mix of crop hygiene, natural enemies and the least toxic spray that works, rather than spraying alone.'],
    treatments: [
      { group: 'Avermectins', ingredients: 'abamectin, emamectin benzoate' },
      { group: 'Benzoylphenyl ureas', ingredients: 'lufenuron' },
      { group: 'Botanical', ingredients: 'neem oil' },
      { group: 'Thioureas', ingredients: 'diafenthiuron' },
      { group: 'Neonicotinoids', ingredients: 'imidacloprid, acetamiprid, thiamethoxam' },
      { group: 'Spinosyns', ingredients: 'spinosad, spinetoram' },
    ],
  },
  {
    id: 'tuta-absoluta',
    name: 'Tuta absoluta (tomato leafminer)',
    kind: 'Pest',
    crops: ['Tomato'],
    signs: 'Blotch-shaped mines in the leaves, and tunnels in the fruit.',
    cause: 'Moth larvae (Lepidoptera: Gelechiidae) that mine the leaves and bore into fruit, in the open field and in greenhouses. It multiplies quickly and can become resistant to sprays. Damaged fruit lets fungi in and rots before or after harvest.',
    actions: ['Hang pheromone lures from flowering to monitor and mass-trap male moths.', 'Rotate between spray groups, because resistance builds up.'],
    treatments: [
      { group: 'Diamides', ingredients: 'chlorantraniliprole, flubendiamide' },
      { group: 'Avermectins', ingredients: 'abamectin, emamectin benzoate' },
      { group: 'Oxadiazines', ingredients: 'indoxacarb' },
      { group: 'Benzoylphenyl ureas', ingredients: 'lufenuron' },
      { group: 'Spinosyns', ingredients: 'spinosad, spinetoram' },
    ],
  },
  {
    id: 'tomato-spotted-wilt-virus',
    name: 'Tomato spotted wilt virus',
    kind: 'Virus',
    crops: ['Tomato', 'Pepper', 'Onion'],
    signs: 'Young leaves turn bronze, then show dead spots. Leaves cup downwards and shoot tips die back. Ripe fruit has pale blotches with rings.',
    cause: 'Spread by thrips (western flower, onion and chilli thrips). A young thrips that feeds on an infected plant can pass the virus on for the rest of its life. It does not pass through the eggs. Many weeds and ornamentals carry it.',
    actions: [
      'Plant resistant varieties where they are sold.',
      'Start with virus-free and thrips-free seedlings.',
      'Do not plant next to infected crops.',
      'Pull out infected plants as soon as symptoms appear.',
      'Control weeds, and clear old crops after harvest.',
      'Control the thrips.',
    ],
    detail: 'There is no cure once a plant is infected, so prevention and thrips control are the only defence.',
    treatments: [],
  },
  {
    id: 'bacterial-spot',
    name: 'Bacterial spot',
    kind: 'Disease',
    crops: ['Tomato'],
    signs: 'Water-soaked patches that turn dark brown or black, up to about 7.5 mm across. On fruit, the spots start sunken with a wet-looking halo, then turn brown and scabby. Seedlings can lose most of their leaves.',
    cause: 'Bacterium (Xanthomonas campestris pv. vesicatoria). It affects seedlings and mature plants.',
    actions: [
      'Do not work among plants when the leaves are wet.',
      'Disinfect pruning tools with bleach or 70% alcohol.',
      'Use drip or furrow irrigation, not overhead sprinklers.',
      'Plant certified seed, and hot-water treat seed that may be infected.',
    ],
    detail: 'There is no cure once it is established, so copper is used before disease appears.',
    treatments: [
      { group: 'Copper (preventive)', ingredients: 'copper oxychloride, copper hydroxide, copper sulphate pentahydrate' },
      { group: 'Tank-mix partner', ingredients: 'mancozeb (the source notes copper resistance)' },
    ],
    caution: 'Do not use sulphur at flowering. It makes the flowers drop.',
  },
  {
    id: 'bacterial-speck',
    name: 'Bacterial speck',
    kind: 'Disease',
    crops: ['Tomato'],
    signs: 'Small black spots on leaves (about 3 to 6 mm), often easier to see underneath, with a yellow halo as they age. Fruit gets pinpoint spots that are raised, flat or sunken, brown to black.',
    cause: 'Bacterium (Pseudomonas syringae pv. tomato). Warm, wet and humid weather favours it. It spreads on pickers’ hands and clothes and on pruning and cultivation tools.',
    actions: [
      'Do not work among plants when the leaves are wet.',
      'Disinfect pruning tools with bleach or 70% alcohol.',
      'Use drip or furrow irrigation, not overhead sprinklers.',
      'Plant certified seed, and hot-water treat seed that may be infected.',
    ],
    detail: 'There is no cure once it is established.',
    treatments: [
      { group: 'Copper (preventive)', ingredients: 'copper oxychloride, copper hydroxide, copper sulphate pentahydrate' },
      { group: 'Tank-mix partner', ingredients: 'mancozeb (the source notes copper resistance)' },
      { group: 'Sulphur', ingredients: 'sulphur' },
    ],
    caution: 'Do not use sulphur at flowering. It makes the flowers drop.',
  },
  {
    id: 'septoria-leaf-spot',
    name: 'Septoria leaf spot',
    kind: 'Disease',
    crops: ['Tomato'],
    signs: 'Round spots of 1.5 to 3 mm with grey to tan centres, dark brown edges and tiny dark dots in the middle. It starts on the older, lower leaves and stems as the plant sets fruit. Leaves yellow, shrivel and drop, and the loss moves up the plant, which can leave fruit sunburnt.',
    cause: 'Fungus (Septoria lycopersici).',
    actions: [
      'Do not work among plants when the leaves are wet.',
      'Disinfect pruning tools with bleach or 70% alcohol.',
      'Use drip or furrow irrigation, not overhead sprinklers.',
    ],
    treatments: [
      { group: 'Triazoles', ingredients: 'difenoconazole, tebuconazole' },
      { group: 'Strobilurins', ingredients: 'azoxystrobin' },
      { group: 'Pyridinyl-ethyl-benzamides', ingredients: 'fluopyram' },
    ],
  },
]

export const kinds: Kind[] = ['Pest', 'Disease', 'Virus']

/** Every crop named in the table, in alphabetical order. */
export const crops = [...new Set(problems.flatMap((p) => p.crops).filter((c) => c !== ANY_CROP))].sort()

export function matches(p: Problem, query: string, kind: Kind | null, crop: string | null) {
  if (kind && p.kind !== kind) return false
  if (crop && !p.crops.includes(crop) && !p.crops.includes(ANY_CROP)) return false
  const q = query.trim().toLowerCase()
  if (!q) return true
  const text = [p.name, p.kind, p.crops.join(' '), p.signs, p.cause, p.detail ?? '', p.treatments.map((x) => x.ingredients).join(' ')]
    .join(' ')
    .toLowerCase()
  return q.split(/\s+/).every((word) => text.includes(word))
}
