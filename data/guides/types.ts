export interface GuideFaqItem {
  q: string
  a: string
}

export interface GuideSection {
  heading: string
  body: string[]      // paragraphs
  list?: string[]      // optional ordered/unordered list items rendered after body
}

export interface GuideLink {
  label: string
  to: string
  sub?: string
}

export interface GuideData {
  slug: string
  title: string              // <title> tag, must end " | SGCarPass", contain "Singapore", <=60 chars
  h1: string
  metaDescription: string    // 150-160 chars
  category: string           // shown under H1, e.g. "Tyre Basics"
  datePublished: string      // ISO date
  dateModified: string       // ISO date
  wordCountTarget: number    // documentation only, not rendered

  intro: string[]            // answer-first opening paragraphs (first block, before any H2)

  sections: GuideSection[]   // H2-divided body

  sgSection: GuideSection     // the mandatory Singapore-specific section (rendered with a distinct style)

  relatedLinks: GuideLink[]   // internal links: car model pages, brand page, hub page

  faq: GuideFaqItem[]

  ctaTopic: string           // short phrase used in WA prefill: "reading tyre sizes"
}
