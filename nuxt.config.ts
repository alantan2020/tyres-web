// https://nuxt.com/docs/api/configuration/nuxt-config
const backendUrl = process.env.BACKEND_URL ?? 'https://api.sgcarpass.com'

export default defineNuxtConfig({
  compatibilityDate: '2025-05-30',
  devtools: { enabled: true },
  devServer: { host: '0.0.0.0' },

  modules: ['@nuxtjs/tailwindcss', '@nuxt/image'],

  css: ['~/assets/css/tokens.css'],

  // Cloudflare Pages — only applied during build, not dev
  // "build" script now runs `nuxt generate` (full static prerender) so Google/AI
  // crawlers get real HTML instead of an empty <div id="__nuxt">. crawlLinks walks
  // every internal <NuxtLink> from "/" so all car-model/product/brand pages get caught
  // without listing 180+ routes by hand.
  ...(process.env.NODE_ENV === 'production' && {
    nitro: {
      preset: 'cloudflare-pages',
      prerender: {
        crawlLinks: true,
        routes: ['/'],
        ignore: ['/api/**'],
      },
    },
  }),

  // TypeScript strict mode
  typescript: {
    strict: true,
  },

  // Backend API proxy — /api/** → Spring Boot
  // Dev: set BACKEND_URL=http://localhost:8080 in .env.local
  // Prod (Cloudflare): defaults to 47.82.1.87:8080
  routeRules: {
    '/api/**': { proxy: `${backendUrl}/**` },
  },

  // App-level head defaults (per-page SEO set via useSeoMeta / useHead)
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'geo.region', content: 'SG' },
        { name: 'geo.placename', content: 'Singapore' },
      ],
      // Google Analytics 4 — property "tyres.sgcarpass.com", set up 2026-07-07
      // as part of 顾问报告-全站体检-20260706.md follow-up (no traffic/conversion
      // visibility existed before this). Loaded site-wide via app.head so every
      // prerendered page gets it, not just ones that call useHead individually.
      script: [
        { async: true, src: 'https://www.googletagmanager.com/gtag/js?id=G-H59ED3KG1T' },
        {
          children: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-H59ED3KG1T');`,
        },
      ],
    },
  },
})
