<script setup lang="ts">
import type { GuideData } from '~/data/guides/types'

const route = useRoute()
const slug = route.params.slug as string

const allGuides = import.meta.glob<{ default: GuideData }>('/data/guides/*.ts', { eager: true })
const guide = allGuides[`/data/guides/${slug}.ts`]?.default

if (!guide) throw createError({ statusCode: 404, statusMessage: 'Guide not found' })

const BASE = 'https://tyres.sgcarpass.com'
const WA = '6581525875'
const canonicalUrl = `${BASE}/guide/${guide.slug}/`

const waHref = `https://wa.me/${WA}?text=${encodeURIComponent(`Hi SGCarPass, I read your guide on ${guide.ctaTopic}. Can I get a quote for my car?`)}`

useSeoMeta({
  title: guide.title,
  description: guide.metaDescription,
  ogTitle: guide.title,
  ogDescription: guide.metaDescription,
  ogUrl: canonicalUrl,
  ogType: 'article',
  twitterCard: 'summary_large_image',
  twitterTitle: guide.title,
  twitterDescription: guide.metaDescription,
})

useHead({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      // 2-layer breadcrumb: no /guide/ index page exists yet to justify a 3-layer
      // "Home > Guides > Article" path. Upgrade once that hub page is built (see
      // 07-URL架构法典 Schema note on hub-not-yet-built breadcrumbs).
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${BASE}/` },
          { '@type': 'ListItem', position: 2, name: guide.h1, item: canonicalUrl },
        ],
      }),
    },
    {
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: guide.h1,
        datePublished: guide.datePublished,
        dateModified: guide.dateModified,
        author: {
          '@type': 'Organization',
          name: 'SGCarPass Editorial Team',
          description: 'Singapore-based tyre and car care guides.',
        },
        publisher: {
          '@type': 'Organization',
          name: 'SGCarPass',
        },
        url: canonicalUrl,
      }),
    },
    {
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: guide.faq.map(f => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      }),
    },
  ],
})
</script>

<template>
  <div class="container guide-page">

    <!-- Breadcrumb (2-layer — see note above on schema) -->
    <nav class="breadcrumb">
      <NuxtLink to="/">Home</NuxtLink> /
      <span>{{ guide.h1 }}</span>
    </nav>

    <!-- HERO -->
    <section class="hero">
      <span class="hero-cat">{{ guide.category }}</span>
      <h1 class="hero-title">{{ guide.h1 }}</h1>

      <div class="trust-row">
        <span class="trust-item">🇸🇬 Singapore-based · Prices updated daily</span>
        <span class="trust-item">✓ Last reviewed {{ guide.dateModified }}</span>
      </div>

      <div class="intro">
        <p v-for="(p, i) in guide.intro" :key="i">{{ p }}</p>
      </div>

      <a :href="waHref" target="_blank" class="wa-btn wa-btn--hero">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
        Get a Quote — Takes 2 Minutes
      </a>
    </section>

    <!-- BODY SECTIONS -->
    <section v-for="(sec, i) in guide.sections" :key="i" class="section">
      <h2 class="section-title">{{ sec.heading }}</h2>
      <p v-for="(p, j) in sec.body" :key="j" class="body-text">{{ p }}</p>
      <ol v-if="sec.list" class="body-list">
        <li v-for="(item, k) in sec.list" :key="k">{{ item }}</li>
      </ol>
    </section>

    <!-- SINGAPORE-SPECIFIC SECTION (mandatory, distinct styling) -->
    <section class="section sg-section">
      <h2 class="section-title">{{ guide.sgSection.heading }}</h2>
      <p v-for="(p, j) in guide.sgSection.body" :key="j" class="body-text">{{ p }}</p>
    </section>

    <!-- RELATED LINKS -->
    <section class="section">
      <h2 class="section-title">Related</h2>
      <div class="related-grid">
        <NuxtLink
          v-for="link in guide.relatedLinks"
          :key="link.to"
          :to="link.to"
          class="related-chip"
        >
          <span class="related-label">{{ link.label }}</span>
          <span v-if="link.sub" class="related-sub">{{ link.sub }}</span>
        </NuxtLink>
      </div>
    </section>

    <!-- FAQ -->
    <section class="section faq-section">
      <h2 class="section-title">Frequently Asked Questions</h2>
      <div class="faq-list">
        <details v-for="faq in guide.faq" :key="faq.q" class="faq-item">
          <summary class="faq-q">{{ faq.q }}</summary>
          <p class="faq-a">{{ faq.a }}</p>
        </details>
      </div>
    </section>

    <!-- AUTHOR BYLINE -->
    <p class="byline">Written by the SGCarPass Editorial Team · Singapore-based tyre guides · Last reviewed {{ guide.dateModified }}</p>

    <!-- FOOTER CTA -->
    <section class="section footer-cta">
      <h2 class="footer-cta-title">Get today's exact tyre quote</h2>
      <p class="footer-cta-sub">WhatsApp us your car model — we'll confirm the exact size, check stock, and reply within minutes.</p>
      <a :href="waHref" target="_blank" class="wa-btn wa-btn--lg">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
        WhatsApp for a Quote
      </a>
    </section>

  </div>
</template>

<style scoped>
.guide-page { padding: 1.5rem 0 3rem; max-width: 720px; }
.breadcrumb { font-size: 0.82rem; color: var(--muted); margin-bottom: 1.5rem; }
.breadcrumb a { color: var(--red); text-decoration: none; }

/* Hero */
.hero { margin-bottom: 2.25rem; padding-bottom: 1.5rem; border-bottom: 2px solid var(--border); }
.hero-cat { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); }
.hero-title { font-size: 1.85rem; font-weight: 900; letter-spacing: -0.02em; margin: 0.3rem 0 0.9rem; line-height: 1.2; }

.trust-row { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; margin-bottom: 1.1rem; }
.trust-item { font-size: 0.8rem; color: var(--muted); font-weight: 600; }

.intro p { font-size: 1.02rem; line-height: 1.75; color: var(--ink); margin: 0 0 1.25rem; }

.wa-btn {
  display: inline-flex; align-items: center; gap: 0.5rem;
  background: #25D366; color: #fff; padding: 0.7rem 1.4rem;
  border-radius: 6px; font-weight: 700; font-size: 0.9rem;
  text-decoration: none; white-space: nowrap;
}
.wa-btn:hover { opacity: 0.88; }
.wa-btn--lg { padding: 0.85rem 1.6rem; font-size: 1rem; }

/* Sections */
.section { margin-bottom: 2.25rem; }
.section-title { font-size: 1.15rem; font-weight: 800; margin: 0 0 0.9rem; }
.body-text { font-size: 0.96rem; line-height: 1.75; color: var(--ink); margin: 0 0 1rem; }
.body-list { margin: 0 0 0.5rem; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.5rem; }
.body-list li { font-size: 0.95rem; line-height: 1.6; color: var(--ink); }

/* Singapore-specific callout */
.sg-section {
  background: #f9fafb; border-radius: 12px; padding: 1.25rem 1.5rem;
  border-left: 4px solid var(--red);
}

/* Related chips */
.related-grid { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.related-chip {
  display: flex; flex-direction: column; gap: 0.15rem;
  border: 1.5px solid var(--border); border-radius: 8px;
  padding: 0.6rem 0.9rem; text-decoration: none; color: var(--ink);
  transition: border-color .12s;
}
.related-chip:hover { border-color: var(--red); }
.related-label { font-size: 0.9rem; font-weight: 800; }
.related-sub { font-size: 0.72rem; color: var(--muted); }

/* FAQ */
.faq-list { display: flex; flex-direction: column; }
.faq-item { border-bottom: 1px solid var(--border); }
.faq-item:first-child { border-top: 1px solid var(--border); }
.faq-q {
  padding: 0.9rem 0; font-size: 0.95rem; font-weight: 700;
  cursor: pointer; list-style: none;
  display: flex; justify-content: space-between; align-items: center; gap: 1rem;
}
.faq-q::-webkit-details-marker { display: none; }
.faq-q::after { content: '+'; font-size: 1.1rem; font-weight: 400; color: var(--muted); flex-shrink: 0; }
details[open] .faq-q::after { content: '−'; }
.faq-a { margin: 0 0 1rem; font-size: 0.9rem; line-height: 1.7; color: var(--muted); }

/* Byline */
.byline { font-size: 0.8rem; color: var(--muted); margin: 0 0 2rem; font-style: italic; }

/* Footer CTA */
.footer-cta {
  background: var(--ink); color: #fff;
  border-radius: 14px; padding: 1.75rem;
  display: flex; flex-direction: column; gap: 0.75rem;
}
.footer-cta-title { font-size: 1.15rem; font-weight: 800; margin: 0; }
.footer-cta-sub { margin: 0; color: rgba(255,255,255,.6); font-size: 0.9rem; }
</style>
