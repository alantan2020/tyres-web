import type { GuideData } from './types'

const data: GuideData = {
  slug: 'how-to-read-tyre-size-singapore',
  title: 'How to Read a Tyre Size in Singapore | SGCarPass',
  h1: 'How to Read a Tyre Size in Singapore (215/55R16 Explained)',
  metaDescription:
    '215/55R16 tyre size explained: width, aspect ratio, rim size, load index and speed rating. Learn to read any tyre size, then WhatsApp us for a Singapore price.',
  category: 'Tyre Basics',
  datePublished: '2026-07-07',
  dateModified: '2026-07-07',
  wordCountTarget: 900,

  intro: [
    "A tyre size such as 215/55R16 is really three numbers folded into one code: 215 is the width in millimetres, 55 is the aspect ratio — sidewall height as a percentage of that width — and 16 is the rim diameter in inches. Once you can read these three numbers, you can shop for the right tyres in Singapore without depending on a workshop to tell you what you need.",
  ],

  sections: [
    {
      heading: 'Breaking Down a Tyre Size, Number by Number',
      body: [
        'A full tyre code like 215/55R16 91H packs six pieces of information into one string. Read it left to right:',
      ],
      list: [
        "Width (215) — the tyre's section width in millimetres, measured sidewall to sidewall.",
        'Aspect ratio (55) — sidewall height as a percentage of the width; a 215/55 sidewall is roughly 118mm tall.',
        'Construction (R) — radial construction, standard on almost every tyre sold in Singapore today.',
        "Rim diameter (16) — in inches; must match your wheel's diameter exactly, no rounding.",
        'Load index (e.g. 91) — a code for the maximum weight the tyre can carry; higher numbers mean higher capacity.',
        'Speed rating (e.g. H) — a letter for the maximum speed the tyre is built to sustain.',
      ],
    },
    {
      heading: "Where to Find Your Car's Tyre Size",
      body: [
        "You don't need to guess. Three places always have the answer:",
      ],
      list: [
        "The sidewall of your current tyre — the size is embossed directly into the rubber.",
        'The sticker inside your driver\'s door frame — most cars print the OEM size next to the recommended tyre pressure.',
        'Your owner\'s manual, under the wheels and tyres section.',
      ],
      // no trailing paragraph — list-only per Featured Snippet "list_question" format
    },
    {
      heading: 'Common Tyre Sizes on Singapore Roads',
      body: [
        "A handful of sizes cover most cars we see in Singapore. The current-generation Honda Civic (Gen 11 FE, 2022–2026) runs 235/40R18 as standard, while the current Toyota Camry (Gen 9 XV80, 2024–present) also uses 235/45R18 on its higher trims. If your car isn't a Civic or Camry, the same three-number logic still applies — only the specific numbers change.",
        "Both sizes above are stocked by every major brand we carry, from budget options up to Michelin. Once you know your size, the brand and price you choose matters more than the size itself — a wider range of options usually means better pricing, not a compromise on safety.",
      ],
    },
    {
      heading: 'A Quick Checklist Before You Buy',
      body: [
        'Before you commit to a set of tyres, run through this:',
      ],
      list: [
        'Confirm all three core numbers — width, aspect ratio, rim diameter — match your car exactly.',
        'Match or exceed your original load index and speed rating; never go lower.',
        'If plus-sizing onto a larger rim, check the overall rolling diameter stays within about 3% of the original.',
        'Get the exact size confirmed by a professional if your car uses different sizes front and rear.',
      ],
    },
  ],

  sgSection: {
    heading: 'What This Means for Singapore Drivers',
    body: [
      "Singapore's Land Transport Authority requires a minimum tread depth of 1.6mm, and we recommend replacing before it drops below 3mm — tropical downpours punish worn tread far harder than dry weather ever would. Getting the size right matters just as much as replacing on time.",
      "Many Singapore drivers 'plus-size' when fitting aftermarket rims — moving from, say, a 16-inch wheel to an 18-inch wheel while shrinking the sidewall to compensate. Done correctly, the overall rolling diameter stays within about 3% of the original spec, so your speedometer stays accurate and the car handles the way it was designed to. Done carelessly, an oversized tyre can rub against the wheel arch on tight HDB carpark ramps, and an undersized one changes your braking distance without warning.",
      "If you're unsure whether a size swap is safe for your car, WhatsApp us the OEM size and the size you're considering — we'll tell you honestly if it's a safe fit before you commit to buying.",
    ],
  },

  relatedLinks: [
    { label: 'Honda Civic Tyre Sizes', to: '/tyres/honda/civic/', sub: '235/40R18 · Gen 11' },
    { label: 'Toyota Camry Tyre Sizes', to: '/tyres/toyota/camry/', sub: '235/45R18 · Gen 9' },
    { label: 'Michelin Tyres Singapore', to: '/tyres/brands/michelin/', sub: 'Popular sizes & prices' },
    { label: 'All Tyre Sizes & Prices', to: '/tyres/', sub: 'Browse by car model' },
  ],

  faq: [
    {
      q: 'What does 215/55R16 mean on a tyre?',
      a: "215 is the tyre's width in millimetres, 55 is the aspect ratio (sidewall height as a percentage of width), and 16 is the rim diameter in inches. All three numbers must match your car's wheels — that combination is what makes it 'your' size.",
    },
    {
      q: "Can I fit a different tyre size than my car's original spec in Singapore?",
      a: "Yes, within limits. 'Plus-sizing' — a wider tyre on a larger rim with a shorter sidewall — is common in Singapore as long as the overall rolling diameter stays close to the original, within about 3%. Going outside that range affects speedometer accuracy and handling, and can be flagged at your vehicle's periodic inspection. WhatsApp us your OEM size and the size you're considering, and we'll confirm if it's a safe swap before you buy.",
    },
    {
      q: "Where can I find my car's correct tyre size?",
      a: "Check the sticker inside your driver's door frame, the sidewall of your current tyres, or your owner's manual. If none are on hand, send us your car's make, model and year on WhatsApp and we'll look up the OEM size for you.",
    },
    {
      q: 'What do the numbers after the size mean, like 91H?',
      a: '91 is the load index — a code for the maximum weight the tyre can safely carry per tyre — and H is the speed rating, the maximum speed the tyre is built to sustain. Always match or exceed both figures versus your original spec; never go lower on either.',
    },
    {
      q: "Does the wrong tyre size affect my car's roadworthiness in Singapore?",
      a: 'It can. A significant deviation from the OEM-approved size range affects braking distance, handling, and speedometer accuracy, and can be flagged at your vehicle\'s periodic inspection. When switching sizes, stick to genuinely compatible options — if you\'re unsure, ask before you buy rather than after.',
    },
  ],

  ctaTopic: 'reading tyre sizes',
}

export default data
