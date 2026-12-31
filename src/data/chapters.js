/**
 * Editorial chapters — one per landscape category in spotsData.
 * `category` must match a value in SPOT_CATEGORIES.
 */
export const CHAPTERS = [
  {
    id: 'chapter-hills',
    number: '01',
    numberBn: '০১',
    category: 'Hills',
    title: 'Hills',
    kicker: 'Clouds, ridges & waterfalls',
    intro:
      'From the cloud kingdom of Sajek to the jade canyons of Amiakhum, the eastern highlands rise into a quieter, cooler Bangladesh.',
    epigraphBn: 'মেঘের উপত্যকা',
    epigraphEn: 'Where clouds rest on emerald ridges',
    epigraphParts: ['Where ', 'clouds', ' rest on emerald ridges'],
    accent: '#2D5A3D',
    accentLight: '#4C8C64',
    dotClass: 'bg-[#2D5A3D] dark:bg-[#4C8C64]',
  },
  {
    id: 'chapter-sea',
    number: '02',
    numberBn: '০২',
    category: 'Sea',
    title: 'Sea',
    kicker: 'Coastlines & coral islands',
    intro:
      'An unbroken golden shoreline, a coral island at the edge of the bay, and a rare beach where sunrise and sunset share the same horizon.',
    epigraphBn: 'বঙ্গোপসাগরের তীরে',
    epigraphEn: 'Unbroken horizons of the southern tide',
    epigraphParts: ['Unbroken ', 'horizons', ' of the southern tide'],
    accent: '#1D5B6E',
    accentLight: '#4A98B0',
    dotClass: 'bg-[#1D5B6E] dark:bg-[#4A98B0]',
  },
  {
    id: 'chapter-forest',
    number: '03',
    numberBn: '০৩',
    category: 'Forest',
    title: 'Forest',
    kicker: 'Mangroves, wetlands & tea',
    intro:
      'Tidal mangroves, submerged swamp forests, monsoon wetlands, and the rolling emerald tea hills of the northeast.',
    epigraphBn: 'সবুজ অরণ্য',
    epigraphEn: 'The tidal labyrinth of rivers and roots',
    epigraphParts: ['The tidal ', 'labyrinth', ' of rivers and roots'],
    accent: '#1E4D3B',
    accentLight: '#3F876B',
    dotClass: 'bg-[#1E4D3B] dark:bg-[#3F876B]',
  },
  {
    id: 'chapter-heritage',
    number: '04',
    numberBn: '০৪',
    category: 'Heritage',
    title: 'Heritage',
    kicker: 'Citadels, palaces & monasteries',
    intro:
      'Twenty-three centuries of history — from Pundranagara and Pala monasteries to Mughal forts and Zamindar palaces.',
    epigraphBn: 'প্রাচীন জনপদ',
    epigraphEn: 'Terracotta echoes of ancient Bengal',
    epigraphParts: ['Terracotta ', 'echoes', ' of ancient Bengal'],
    accent: '#A84B31',
    accentLight: '#D47256',
    dotClass: 'bg-[#A84B31] dark:bg-[#D47256]',
  },
];
