---
title: 网站 SEO / 车型数据 / WhatsApp 转化 / 库存上线专项分析
date: 2026-08-17
author: Claude Code (shopee-cc-001)
status: 待 ChatGPT 审查
scope: 只读分析，不含任何业务代码修改
repo: alantan2020/tyres-web（本地路径 /home/alan/tys/0-tyres.sgcarpass.com）
live: https://tyres.sgcarpass.com/
---

> 本文档仅为分析报告，不包含任何 `pages/`、`components/`、`composables/`、`data/` 等业务代码的修改。所有结论均基于对仓库源码、本地已部署治理法典（`ry-warranty-git/docs/tyre/网站总纲/`）以及线上实测（curl）的交叉核实。

## 0. 一个关键前提：这不是一张白纸

在展开分析之前必须先纠正一个可能的预设：本次任务简报中"网站已经存在，不是从零开发"这句话，比字面听起来更重要。这个仓库不是一个空壳原型——它已经是一个**技术投入相当深**的成熟 Nuxt 3 站点：

- 140 个车型数据文件，覆盖 22 个品牌，每个车型细到"世代 × 配置 × 轮圈"的多尺寸结构
- 一套完整的车型落地页模板（`/tyres/{make}/{model}/`），带世代选择器、年份查尺寸工具、雷达图评分、实时库存组件、WhatsApp 深度预填
- 41 个轮胎产品页，价格数据来自真实后端 API 的构建时快照（非编造）
- 已上线的 Google Analytics 4、robots.txt、sitemap.xml、llms.txt / llms-full.txt
- 一套本地私有的、非常详尽的"网站总纲"治理法典（11 本法典 + 执行计划），定义了 URL 架构、Schema 规范、转化率规则等

同时，仓库内还留有仓库自己的治理文档提到的历史体检记录（`顾问报告-全站体检-20260706.md`，未随本仓库同步，只在本地私有目录）表明团队已经做过至少一轮 SEO 自检并修复过"client-only 数据在 SSG 下爬虫看不到"这类问题。

**这意味着本次分析的定位不是"从头设计"，而是"审计一个已经在半路上的系统，找出它还没达成治理法典自己设定的目标的地方，以及法典本身可能过头或不现实的地方"。** 下文所有建议都以此为前提：优先复用、优先小改、不重新设计。

---

## A. 仓库整体结构分析

### 技术栈

来源：`package.json`、`nuxt.config.ts`

```json
{
  "devDependencies": {
    "@nuxtjs/tailwindcss": "^6.13.2",
    "nuxt": "^3.17.4",
    "typescript": "^5.8.3",
    "vue": "^3.5.16",
    "vue-router": "^4.5.1"
  },
  "dependencies": { "@nuxt/image": "^2.0.0" }
}
```

- Nuxt 3.17（较新的 Nuxt 3 稳定版），Vue 3.5，TypeScript strict 模式（`nuxt.config.ts` 中 `typescript: { strict: true }`）
- Tailwind 通过 `@nuxtjs/tailwindcss` 模块引入，但实际页面几乎全部使用 `<style scoped>` 原生 CSS + `assets/css/tokens.css` 的 design tokens，Tailwind 更像是保留但未深度使用
- `@nuxt/image` 已装但目前首页 hero 图直接用原生 `<img>`（`pages/index.vue:108`），未见 `<NuxtImg>` 使用痕迹——这与治理法典 Phase 0 清单里"`<NuxtImg>` 配置，所有图片自动转 WebP"的目标有落差

### 渲染模式：SSG（`nuxt generate`），非 SSR、非 ISR

`package.json`：`"build": "nuxt generate"`。`nuxt.config.ts` 中生产环境专属配置：

```ts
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
```

代码旁注释写得很清楚（这是团队自己踩过坑后留下的记录）：

> "build" script now runs `nuxt generate`（全静态预渲染）so Google/AI crawlers get real HTML instead of an empty `<div id="__nuxt">`. crawlLinks walks every internal `<NuxtLink>` from "/" so all car-model/product/brand pages get caught without listing 180+ routes by hand.

**这是一个重要信号**：团队此前一定经历过"纯 CSR SPA 导致 Googlebot 看到空壳"的问题，并已经修复为 `crawlLinks: true` 的全量爬取式 SSG。我用 `curl -A "Googlebot/2.1"` 实测线上首页和 `/tyres/toyota/camry/`，确认返回的原始 HTML 里已经包含完整 `<title>`、`canonical`、三段 `application/ld+json`——**SSR/SSG 层面对 Googlebot 是可用的，这不是本次分析的 P0 问题**。

但 `crawlLinks: true` 依赖"从首页可达"这个假设——如果某个页面没有被任何已知页面链接到（孤儿页面），`nuxt generate` 在构建时根本不会生成它的静态 HTML，线上访问会拿到 404 而不是"未收录"。这与治理法典 07 号文件的"No Orphan Page Rule"直接相关，也是本报告 D、J 节的重点之一。

部署：Cloudflare Pages（`nitro.preset: 'cloudflare-pages'`），推测走 "push GitHub → 自动构建" 的流程（`CLAUDE.md` 底部写明"部署 Cloudflare Pages（push GitHub → 自动构建，几分钟生效）"，`nuxt.config.ts` 注释里也称"Prod (Cloudflare): defaults to 47.82.1.87:8080" 这个后端 IP）。

### `pages/` 路由结构

```
pages/
├── index.vue                          首页
├── privacy.vue                        隐私政策（noindex）
├── guide/[slug].vue                   指南文章（动态）
└── tyres/
    ├── index.vue                      全车型索引（手风琴列表）
    ├── [make]/
    │   ├── index.vue                  品牌车型 Hub（/tyres/{make}/）
    │   └── [model].vue                车型落地页（/tyres/{make}/{model}/）
    └── brands/
        ├── index.vue                  （文件存在，见下方说明）
        └── [brand]/
            ├── index.vue              轮胎品牌页（/tyres/brands/{brand}/）
            └── [product].vue          轮胎产品页（/tyres/brands/{brand}/{product}/）
```

只有 9 个路由文件，但通过 `[make]`、`[model]`、`[brand]`、`[product]`、`[slug]` 五个动态段覆盖了车型页×140、品牌页×9、产品页×41、指南×1 这些实例——**这正是治理法典要求的"one template, all models"模式，已经落地**，不是每加一个车型就复制一个 `.vue` 文件。

### `components/`（5 个）

```
ScrollReveal.vue      滚动动画包装
SiteHeader.vue        全站头部（Logo + 极简导航 + WhatsApp 按钮）
SiteFooter.vue        全站底部
TyreLiveInventory.vue 实时库存卡片（CSR，调用 useTyreInventory）
TyreRecommend.vue     按驾驶偏好推荐轮胎（CSR，调用 useTyreRecommend）
```

组件数量少，说明大量 UI 直接写在页面 `.vue` 文件内（如车型页 983 行、产品页 443 行），组件化程度不高，但**这不是紧急问题**——对于当前页面类型数量（4 类主模板）这个规模是可以接受的，过早抽组件反而增加维护成本。

### `composables/`（4 个）

```
useTyreSeo.ts            仅含 useCarModelSeo()，只覆盖车型页一种类型
useTyreInventory.ts       CSR 拉取 /tys/web/tyre/by-size
useTyreProductSizes.ts    CSR 拉取 /tys/web/tyre/product-sizes，过滤 totalStock>0
useTyreRecommend.ts       CSR 拉取 /tys/web/tyre/recommend（按湿地/舒适/耐磨等权重）
```

**重要落差**：治理法典 09 号执行计划 Phase 0 要求的是"`composables/useTyreSeo.ts`：Central SEO function for ALL page types"，但实际的 `useTyreSeo.ts` 只有一个 `useCarModelSeo()` 函数，只服务车型页。首页、品牌页、产品页、指南页、`/tyres/` 索引页的 SEO meta 全部是在各自页面文件里手写 `useSeoMeta()` + `useHead()`（例如 `pages/index.vue:18-71`、`pages/tyres/brands/[brand]/[product].vue:68-123`）。这不是错误——手写目前也做到了标题/描述/canonical/OG/Schema 齐全——但意味着**每加一类新页面，SEO 规范都要靠人/AI 记住格式手写一遍，而不是调用统一函数强制合规**，这是随着页面类型增多会累积的技术债（详见 J 节）。

### `data/`

```
data/
├── brandLogos.ts             车厂 logo 白名单（目前只有 honda、toyota 两个）
├── cars/                     140 个车型文件 + types.ts
├── guides/                   1 篇指南 + types.ts
├── rims.ts                   轮圈数据 —— 全仓搜索确认未被任何页面/组件引用（死代码）
└── tyres/
    ├── brands.ts              9 个轮胎品牌的静态资料
    ├── car-size-map.ts        "尺寸 → 兼容车型" 反向索引（4567 行，注释为 auto-generated）
    ├── homepage-stats.ts      首页统计数字（totalModels: 140，手动同步维护）
    └── products.ts            41 个轮胎产品，含真实价格快照
```

`data/cars/types.ts` 定义的 `CarData` 接口是全站车型数据的核心契约（详见 C 节）。

### `public/`

```
public/
├── brands/{honda,toyota}-logo.svg   品牌 logo（仅 2 个，SVG，来源见 brandLogos.ts 注释：Wikimedia Commons）
├── hero/*.webp,*.jpg                首页与产品配图
├── rims/*.jpg                       11 张轮圈图片 —— 对应 data/rims.ts，同样是死代码/孤儿资产
├── llms.txt / llms-full.txt         GEO 文件（详见 D、H 节，内容严重滞后于实际页面数）
├── robots.txt
└── sitemap.xml                     静态手写文件，204 条 URL（详见 D 节，重大发现）
```

### 未被 git 跟踪的本地目录（`.gitignore`）

```
CLAUDE.md
templates/
scripts/
.obsidian/
```

`templates/` 下有 `page-brand.vue`、`page-car-model.vue`、`page-tyre-product.vue` 三个骨架模板，`scripts/` 下有 `backfill-product-prices.mjs`、`backfill-review-counts.mjs`、`check-page.sh` 三个脚本——**这些都是真实存在于本地磁盘、且被 `pages/` 下当前代码的注释直接引用（例如 `data/tyres/products.ts:9-16` 明确提到"baked at build time via `scripts/backfill-product-prices.mjs`"）的开发工具，但没有推送到 GitHub 远程仓库**。这不算错误（`CLAUDE.md` 本身包含团队内部治理细节，不希望进入公开/半公开仓库是合理的），但需要提醒：**如果这台机器丢失或未来在别的环境 clone 这个仓库，`scripts/backfill-product-prices.mjs` 这类"保证价格数据不过期"的关键工具会一并消失**，这是运维层面的风险点，不属于本报告 A~K 的核心范围，但记录在 J 节。

### 历史遗留 / 废弃代码

发现并已核实以下项目属于历史遗留，**都已被 git 跟踪，占用仓库空间，但不参与实际路由**：

| 路径 | 说明 |
|---|---|
| `demo/demo-honda-civic-2018.html` | 独立静态 HTML 原型，标题里品牌名还是 **"TyrePal"**（当前品牌是 SGCarPass），显然是改名前的早期设计稿 |
| `demo/honda-civic-tyres-singapore.html` | 同上，另一版原型 |
| `tyre-compare-demo.html`（仓库根目录） | 独立静态对比页原型，无 Nuxt 路由引用 |
| `data/rims.ts` + `public/rims/*.jpg`（11 张图） | 轮圈升级数据/图片，全仓搜索确认无任何 `.vue` 文件引用，是被规划过但未落地（或已废弃）的"轮圈升级套餐"功能残留 |

以上四项不影响爬虫收录（不在 `pages/` 路由树内，Nuxt 不会为它们生成可访问路径），**优先级为 P2，可以在后续任意一次小清理中顺手删除，不阻塞上线**。

### 架构是否适合 SEO

**总体判断：适合，且已经比大多数同量级竞品做得更好。** 具体依据：
- 全静态预渲染，Googlebot 拿到的是完整 HTML，不依赖 JS 执行（已用 `curl -A Googlebot` 实测确认）
- URL 层级化（`/tyres/{make}/{model}/`），符合治理法典"层级 URL + Hub 页聚合权重"的设计
- Schema、canonical、OG 在车型页/产品页/指南页均已实现（细节见 D 节）
- 一套 `car-size-map.ts` 反向索引已经把"尺寸 → 车型"的关系结构化，为后续内链、尺寸页打下基础

**但也存在几个会实质性影响可发现性的具体漏洞**（详见 D、H 节），核心是：**手写的静态 `sitemap.xml` 已经与实际页面数量脱节，llms.txt 严重滞后，footer 内链单薄**——这些不是"架构问题"，是"内容运维流程还没跟上代码规模"的问题，属于典型的"地基是对的，最后一公里的维护脚本/流程没配齐"。

---

## B. 当前页面体系分析

逐类盘点，路由、数据来源、渲染方式、SEO 要素、是否进 sitemap、是否值得保留。

### B.1 首页 `/`

- 文件：`pages/index.vue`
- 数据来源：`data/tyres/products.ts`（TOP_PICKS 精选）+ `data/tyres/homepage-stats.ts`（手动维护的统计数字）
- 渲染：SSG，静态生成
- SEO：`useSeoMeta` 完整（title/description/OG/Twitter），`useHead` 含 canonical + `WebSite` Schema（带 `SearchAction`）+ `FAQPage` Schema（3 题）
- Structured data：✅ WebSite + FAQPage，**缺 Organization/LocalBusiness Schema**（对本地 SEO 有帮助，见 D 节 P1）
- Internal linking：链向 `/tyres/`、各 make hub、`/tyres/brands/`、精选产品页——链接密度足够
- WhatsApp CTA：3 处（hero、plate-bar、bottom-cta），文案各异但**均为通用文案，不带来源页面上下文**（见 F 节）
- Sitemap：✅ 在（priority 1.0）
- 是否值得保留：✅ 保留，是全站权重枢纽

### B.2 车型索引页 `/tyres/`

- 文件：`pages/tyres/index.vue`
- 数据来源：`import.meta.glob` 构建时读取全部 `data/cars/*.ts`，按 `MAKE_ORDER`（新加坡保有量顺序）分组
- 渲染：SSG
- SEO：`useSeoMeta` 有，**只有 canonical，没有任何 JSON-LD**（既无 BreadcrumbList 也无 ItemList/CollectionPage）——这是全站唯一一个完全没有 Schema 的"正式"列表页
- Internal linking：链向全部 140 个车型页 + 全部 make hub，是重要的枢纽页
- WhatsApp CTA：底部一处通用文案
- Sitemap：✅ 在（priority 0.85）
- 是否值得保留：✅ 保留，但**应补 Schema**（P1，见 D 节）

### B.3 品牌车型 Hub `/tyres/{make}/`

- 文件：`pages/tyres/[make]/index.vue`
- 数据来源：同上，`import.meta.glob` 按 makeSlug 过滤
- 渲染：SSG（动态路由，构建时通过 `crawlLinks` 从首页/`/tyres/`可达而被枚举）
- SEO：title/description 动态拼接车型列表和起价，`BreadcrumbList` + `ItemList` Schema 齐全
- Internal linking：链向该品牌下所有车型页
- WhatsApp CTA：2 处，文案含品牌名（"I drive a {makeName}..."），比首页更具体但仍无车型
- Sitemap：✅ **但有一个错误**——`sitemap.xml` 中同时列了 `/tyres/mercedes/` 和 `/tyres/mercedes-benz/`，而所有奔驰车型文件的 `makeSlug` 都是 `'mercedes'`（实测确认 `data/cars/mercedes-*.ts` 全部为 `makeSlug: 'mercedes'`），意味着 `/tyres/mercedes-benz/` 这个 sitemap 里的 URL 在线上会直接触发页面里的 `throw createError({ statusCode: 404 })`（`pages/tyres/[make]/index.vue:16-18`）。**这是一个会被 Search Console 报"提交的 URL 未找到（404）"的真实缺陷**（D 节列为 P1）
- 是否值得保留：✅ 保留，是 Hub-and-Spoke 结构的关键节点

### B.4 车型落地页 `/tyres/{make}/{model}/`（全站最重要页面类型）

- 文件：`pages/tyres/[make]/[model].vue`（983 行，全站信息密度最高的页面）
- 数据来源：`data/cars/{make}-{model}.ts`（单文件对单车型，构建时 `import.meta.glob` 全量加载后按 key 精确匹配）
- 渲染：SSG
- SEO：title/description/OG/Twitter 全部来自车型数据文件里的 `seo` 字段（手写，非模板生成），`useCarModelSeo()` 统一注入 canonical + `BreadcrumbList` + `FAQPage` + `ItemList`（含 `schemaProducts` 的真实 SGD 价格）
- 页面内容包含：多世代/多配置尺寸表、OEM 轮圈规格表、实时价格 Tab + `TyreRecommend` + `TyreLiveInventory`（CSR 组件）、"最受欢迎推荐产品"链接（用静态 `products.ts` 匹配，**特意不用 CSR 数据**以保证爬虫可见，见下方 C 节分析）、六维雷达图（数据来自 TyreReviews.com）、购买指南、FAQ（5 题）、"按注册年份查尺寸"工具、同品牌车型切换条
- Internal linking：链向 `/tyres/`、make hub、同品牌兄弟车型（`siblingCars`）、推荐产品页——内链密度高，符合治理法典 Hub-and-Spoke 要求
- WhatsApp CTA：**至少 6 处不同触点**（hero 通用、按年份查询、按尺寸查询、升级套餐、CTA block、Live Inventory 卡片），且**大部分都携带了 make/model/生成年份/尺寸的具体信息**——这是全站转化设计做得最扎实的页面类型（详见 F 节）
- Sitemap：✅ 在（priority 0.9），但如上文所述，静态 sitemap 只手写了其中一部分车型，并非全部 140 个都被列出（详见 D 节量化对比）
- 是否值得保留：✅✅ 核心资产，是治理法典钦定的"P0 最高优先级"页面类型，也是本报告 E 节的分析焦点

**需要单独指出的两处可信度风险**（详见 J 节）：
1. Why-us bar 里硬编码文案 `"2,400+ {{car.make}}s fitted in Singapore"`（`[model].vue:232`）——这是一个具体数字声明，但没有任何数据来源字段支撑，如果不是真实统计，直接违反治理法典自己在 11 号转化率法典里明文禁止的"虚构销售量"红线
2. `"✓ Updated Jun 2026"` 徽章（`[model].vue:188`）硬编码在模板字符串里，不随构建时间自动更新——如果 8 月构建的页面仍显示"Updated Jun 2026"，会被 11 号法典自己定义为"Hardcoded dates that won't auto-update"的禁止项击中

### B.5 轮胎品牌索引 `/tyres/brands/`

- 文件：`pages/tyres/brands/index.vue`（存在但本次未逐行读取内容，仅确认路由存在且被首页/产品页链接引用）
- Sitemap：包含在 51 条含 `/tyres/brands/` 字符串的 URL 中

### B.6 轮胎品牌页 `/tyres/brands/{brand}/`

- 文件：`pages/tyres/brands/[brand]/index.vue`
- 数据来源：`data/tyres/brands.ts`（9 个品牌的静态介绍文案）+ `data/tyres/products.ts`（按 brandSlug 过滤）
- 渲染：SSG
- SEO：title/description 动态拼接，`CollectionPage` Schema（**无 BreadcrumbList**，是个小缺口）
- Internal linking：链向该品牌全部产品页
- WhatsApp CTA：1 处，文案含品牌名
- 是否值得保留：✅ 保留

### B.7 轮胎产品页 `/tyres/brands/{brand}/{product}/`

- 文件：`pages/tyres/brands/[brand]/[product].vue`（443 行）
- 数据来源：`data/tyres/products.ts`（41 条），价格数据是 `scripts/backfill-product-prices.mjs` 从真实后端 API（`api.sgcarpass.com/tys/web/tyre/product-sizes`）拉取后**烘焙进源码的静态快照**（含 `asOf` 日期戳），叠加 `useTyreProductSizes()` 的 CSR 实时数据在客户端接管
- Internal linking：链向兼容车型（用 `car-size-map.ts` 反查）、同品牌其他产品、竞品对比
- SEO：title/description 含价格，`Product` Schema（含 `AggregateOffer` 和条件性的 `AggregateRating`）+ `FAQPage` Schema，**无 BreadcrumbList Schema**（页面 HTML 里有可视面包屑 `<nav class="breadcrumb">`，但没有对应的 JSON-LD，是个可以顺手补的小缺口）
- 是否值得保留：✅ 保留，且是 C 节所述"价格数据可信度"做得最好的页面类型（有真实 API 来源 + 日期戳）

### B.8 指南文章 `/guide/{slug}/`

- 文件：`pages/guide/[slug].vue`；目前**只有 1 篇**：`data/guides/how-to-read-tyre-size-singapore.ts`（1147 词，超过法典要求的 800 词下限）
- SEO：`Article` + `FAQPage` + `BreadcrumbList`（**代码注释里明确说明**目前是 2 层面包屑而非治理法典标准的 3 层，因为 `/guide/` 索引 Hub 页还没建，等 Hub 建好后再升级——**这是一个诚实记录未完成状态的好例子**，`[slug].vue:34-36` 注释）
- Sitemap：✅ 只有 1 条
- 是否值得保留：✅ 保留，但**数量远低于治理法典 Phase 1 要求的"首批 3 篇"**（详见 H 节）

### B.9 隐私政策 `/privacy`

- `robots: 'noindex, follow'`，正确处理
- **重要信息**：`pages/privacy.vue` 内容显示业务实体为 **"SG Lube Company Pte Ltd"**，明确提到"a WhatsApp-based tyre and battery service assistant"以及"Conversation context — a short AI-generated summary of your recent enquiries"——**说明公司在别的系统里已经有一个更成熟的 WhatsApp AI 助手在运行或规划中**，这与本次任务简报"第一阶段不做完整 AI 客服"的原则不冲突（那是本仓库/本阶段的边界，不代表公司整体没有更早期的 AI 客服实验），但值得在后续制定任务时留意，避免这次网站上线工作和公司已有的 WhatsApp AI 系统产生重复建设或数据口径不一致（详见 J 节）

### B.10 不存在但值得记录的页面类型

- **尺寸页**（`/{size}-tyres-singapore/`）：治理法典 07/08/09 号文件三处都明确规划了这类页面（如 `/205-55r16-tyres-singapore/`），**当前仓库完全没有实现**，`pages/` 目录下无对应路由
- **对比页**（`/compare/{a}-vs-{b}-singapore/`）：法典规划但未实现
- **服务页**（`/services/{slug}/`）：法典规划但未实现
- **合作安装店页**（`/tyre-shop/{slug}/`）：法典规划但未实现
- **`/guide/` 索引 Hub 页**：连接单篇指南和首页之间缺一层，上面 B.8 已提到

以上五类都是法典"应然"但仓库"未然"的部分，**这些缺口本身不是 bug，是尚未执行的计划**，是否现在做、按什么顺序做，是 K 节 Phase 划分要回答的问题。

---

## C. 车型数据现状

这是本次任务简报里业务原则第 4、5、6、7 条集中约束的领域，逐项对照仓库实际情况。

### 数据存在哪里、什么格式

- 车型数据：`data/cars/{make}-{model}.ts`，每个车型一个 TypeScript 文件，`export default` 一个符合 `CarData` 接口（`data/cars/types.ts`）的对象——**是静态 TS 模块，不是 JSON，也不是数据库/API**
- 反向索引：`data/tyres/car-size-map.ts`，尺寸 → 车型数组，注释标记"Auto-generated"（4567 行），说明这个文件本身是脚本从 `data/cars/*.ts` 生成的派生产物，不是手写的一手数据源

### 是否已有 make/model/year/size 关系

**有，而且结构相当细**。以 `data/cars/toyota-camry.ts` 为例（完整字段见下）：

```ts
interface CarData {
  make: string; model: string; makeSlug: string; modelSlug: string
  generations: Generation[]   // 每代车：years, variants[]
}
interface Generation {
  key: string; label: string; years: string
  variants: Variant[]         // 每个配置一组
}
interface Variant {
  name: string                // 如 "2.5 VVT-iE (sport)"
  sizes: SizeEntry[]          // 每个配置多个尺寸
}
interface SizeEntry {
  tag: 'OE' | 'Alt'            // 原厂 or 可替换
  size: string
  note?: string                // 如"18" 运动升级"
}
```

Camry 一个车型文件里就有 4 个世代 × 每代 2-3 个配置 × 每配置 1-3 个尺寸——**这正是任务简报第 7 条要求的"同一车型不同版本可能对应不同尺寸"的数据结构，已经天然支持，而且页面（`[model].vue:290-327`）用 `v-show` 而非 `v-if` 把所有世代都保留在 DOM 里，注释明确写"so Google indexes full data"，即故意让爬虫看到全部尺寸组合，不只是当前选中的那一代**。这是一个很值得称赞的设计决策，说明这个仓库在"不要假装某车型只有一个尺寸"这件事上已经做对了。

### 是否 hardcode / 是否存在 AI 猜测或无法追溯的数据

这里必须区分几层，不能一概而论：

**第一层：轮胎产品的价格数据——有真实来源，可信。**
`data/tyres/products.ts` 里每个产品的 `priceSnapshot` 字段明确标注：
```ts
priceSnapshot: { minPrice: 170, maxPrice: 606, asOf: '2026-07-06', sizes: [...] }
```
`asOf` 日期戳 + 字段注释（`products.ts:9-16`）说明这是 `scripts/backfill-product-prices.mjs` 从真实后端 `api.sgcarpass.com/tys/web/tyre/product-sizes` 拉取后烘焙进代码的**真实库存/价格快照**，不是编造。`reviewCount` 字段注释同样写明"Real review count sourced from this product's TyreReviews.com page (verified 2026-07-06 via WebFetch)"。**这部分数据的可追溯性其实相当好——只是这份"来源可信"的说明目前只存在于代码注释里，不是结构化的、可查询的字段（下文会具体建议怎么把这份可信度"升格"成正式的 source/license/verification 字段）。**

**第二层：轮胎性能评分（六维雷达图数值）——来源标注了，但标注方式不统一、不够结构化。**
车型页的雷达图数据（`radarSource` 字段，如 Camry 文件里"Kumho (22 reviews) · Bridgestone (28 reviews) · Michelin (35 reviews). Source: TyreReviews.com. Fuel Efficiency estimated from EU tyre label."）**是一段自由文本**，混合了"这是第三方评测数据"和"这一项是估算值"两种性质完全不同的信息，且**只在车型页出现，产品页的 `scores` 字段没有类似的逐产品来源说明**（产品页只在页面底部统一写"Source: TyreReviews.com"）。换句话说：这些评分数据**有出处**，但出处的记录方式是自然语言注释，不是可编程校验的字段——这正是任务简报第 10 条"后台必须严格记录数据来源、license、verification status"目前**没有**做到的地方。

**第三层：车型尺寸本身（OE/Alt size 数据）——这是最需要澄清的一层，也是本报告最重要的发现之一。**

`CarData` / `Generation` / `Variant` / `SizeEntry` 这几个 TypeScript interface（`data/cars/types.ts`）**完全没有 `source`、`license`、`verifiedAt`、`verificationStatus` 这类字段**。140 个车型文件里的尺寸数据（如"Gen 8 XV70 FL · 2.5 / 2.5 HEV：OE 235/45R18；部分配置 OE 215/55R17"这种细粒度到"部分配置"的描述），从数据结构本身**无法区分**：
- 这是从官方资料（车主手册、LTA 注册规格）逐一核实的
- 还是团队凭行业经验/常见认知手写的
- 还是由 AI（治理执行计划本身写明"Deepseek/OpenCode 内容产出"）生成后人工审核通过的
- 还是由 AI 生成后**未经**人工核实就直接进了代码

车型页面上确实有一句免责/背书性质的文案——"Sizes verified against LTA-registered specs. Last updated Jun 2026."（`[model].vue:329`）——**但这句话本身也是无法验证的**：数据结构里没有任何字段记录"这次核实是谁在什么时候做的、核对的是哪份 LTA 记录"。如果这句话不是真的（即实际上没有逐一比对过 LTA 注册规格），那么它本身就构成任务简报明确禁止的"不允许假设任何未验证的车型 tyre size 是事实"这条红线在前台层面被违反的情况——**不是数据错了，而是"数据可信度的表达"和"数据可信度的实际状态"可能不一致，这本身就是风险**。

**结论**：这不是说这 140 个车型文件的数据是错的（大概率是团队真实做过研究、参考过实际车主分享和官方资料整理出来的，从数据的精细程度看不像是随手拍脑袋），而是说**目前的数据结构没有能力证明它是对的**，也没有能力标注"这条数据的可信等级"。这正是 cardata.wiki 这类经过许可确认的开放数据源未来能够填补的空白——不是替换现有数据，而是**给现有数据补上可验证的来源层**。

### 车型页如何读取数据

`pages/tyres/[make]/[model].vue:10-11`：

```ts
const allCars = import.meta.glob<{ default: CarData }>('/data/cars/*.ts', { eager: true })
const car = allCars[`/data/cars/${makeSlug}-${modelSlug}.ts`]?.default
```

构建时（`nuxt generate`）把全部 140 个车型文件当作模块一次性加载进内存，按 URL 参数拼出文件路径做字典查找，找不到就 `throw createError({ statusCode: 404 })`。**这是纯构建时行为，没有任何运行时数据库或 API 依赖**——这意味着"车型数据"这一层目前是完全静态的、版本受控的（每次改动都是一次 git commit），这对"数据来源可追溯"其实是有利的基础设施，只是接口设计（TS interface）没有把"来源"这个维度纳入进来。

### 未来接入 cardata 数据，最自然的数据层应该在哪

基于上述现状，建议的落点非常明确，**且不需要动摇现有页面代码**：

1. **在 `CarData` / `Generation` / `Variant` / `SizeEntry` 这几个接口里新增可选字段**（`source`、`sourceUrl`、`license`、`verificationStatus: 'unverified' | 'ai-suggested' | 'human-verified' | 'cardata-confirmed'`、`verifiedAt`），默认值向后兼容（现有 140 个文件不用立刻全部补齐，可选字段允许逐步迁移）
2. **`car-size-map.ts` 这类派生索引不动**——它是从 `data/cars/*.ts` 生成的产物，只要生成脚本读到新字段，会自动带出去，不需要重新设计
3. **cardata 数据不直接覆盖/替换现有 140 个文件**，而是作为"新增校验来源"：对已有车型，cardata 的数据用来标记 `verificationStatus` 从 unverified 提升到 cardata-confirmed；对没有覆盖的新车型，才用 cardata 数据新建文件
4. **页面模板（`[model].vue`）只需要极小改动**：在"Sizes verified against LTA-registered specs"这句话旁边，根据 `verificationStatus` 字段动态显示不同措辞（如"数据来源：cardata.wiki 开放数据库"或"待人工核实"），这是任务简报第 9 条"前台表达要自然，不要机械甩免责声明"的具体落地方式——**用一句随数据状态变化的小字说明，而不是一整块法律免责声明**

### 是否适合先用静态 JSON/CSV 预处理，什么时候才需要数据库/API

**现阶段（140 个车型、单地区、更新频率是"偶尔新增车型/修正尺寸"）完全不需要数据库。** 现有的"TS 模块 + `import.meta.glob` 构建时加载"方案本身就是一种类型安全、版本受控、零运行时依赖的"数据库"，比引入 Postgres/MongoDB 更适合当前规模。

需要升级到数据库/API 的触发条件（供未来判断，不代表现在要做）：
- 车型数量超过大约 1000-2000 个，`import.meta.glob({ eager: true })` 把全部文件在构建时读入内存、且车型页之间互相扫描兄弟车型（`siblingCars`）的做法开始显著拖慢构建时间
- 需要非工程人员（客服/运营）通过界面而非 git commit 来更新/核实车型数据
- 车型数据需要在多个消费端共享（网站 + WhatsApp AI 后端 + 内部工具），而不只是这一个 Nuxt 仓库读取

在触发条件出现之前，**建议的中间态是"cardata 数据先落地成一批新的 CSV/JSON 预处理文件，跑一次性脚本合并进 `data/cars/*.ts`"**，而不是给网站引入运行时数据库依赖——这与 `scripts/backfill-product-prices.mjs` 现有的"构建时脚本回填静态数据"模式完全一致，是对现有架构的自然延伸，不是新范式。

### 数据模型至少需要哪些字段（cardata 接入前的最小 schema 建议）

在现有 `SizeEntry` / `Generation` 基础上追加（均为可选字段，向后兼容）：

```ts
interface DataProvenance {
  source: 'cardata.wiki' | 'lta-registration' | 'manufacturer-spec' | 'team-research' | 'ai-suggested'
  sourceUrl?: string
  license?: string              // cardata.wiki 具体许可证类型，接入前需再核验
  verificationStatus: 'unverified' | 'ai-suggested' | 'human-verified' | 'cardata-confirmed'
  verifiedAt?: string           // ISO date
  verifiedBy?: string           // 人工核实时记录是谁
}
```

这个字段组可以先加在 `SizeEntry` 级别（因为"同一车型不同尺寸的可信度可能不同"），也可以先粗粒度地加在 `CarData` 顶层（整份文件一个可信度状态），**建议先做后者**——粒度越细，改造成本越高，而当前最紧迫的不是"精确到每个尺寸标注来源"，是"至少能分清楚哪些车型文件核实过、哪些还没有"。

### license / 覆盖率的核验边界（重申任务简报限制）

本报告**不对 cardata.wiki 的具体许可证条款、字段覆盖、新加坡车型覆盖率做任何断言**——这些都需要在正式接入前由人工/法务核实一次。上文的建议只回答"数据层该长什么样、放在哪里"，不预设"cardata 已经能覆盖多少车型"这个事实性问题。

---

## D. SEO 技术现状

逐项核查，P0 = 阻塞 Google 正常抓取/收录，P1 = 上线后应立即修，P2 = 后续优化。

| 项目 | 现状 | 证据 | 优先级 |
|---|---|---|---|
| SSR/SSG | ✅ 全站 `nuxt generate` 静态预渲染，`crawlLinks: true` | `nuxt.config.ts`；线上 `curl -A Googlebot` 实测确认完整 HTML | — |
| Title | ✅ 全部页面类型都有，多数含 Singapore + 品牌名压尾 | 各页面 `useSeoMeta` | — |
| Meta description | ✅ 含价格锚点 + CTA 动词，符合法典公式 | 同上 | — |
| Canonical | ✅ 全部已核查页面类型均有，且实测线上值正确 | 线上 `curl` 确认 `/tyres/toyota/camry/` canonical 正确 | — |
| robots.txt | ✅ 结构清晰，Googlebot 未被拦截；Google-Extended 明确 Allow；其他 AI 训练爬虫（GPTBot/ClaudeBot 等）明确 Disallow，且注释说明了业务理由 | `public/robots.txt`，线上一致 | — |
| **sitemap.xml** | ⚠️ **静态手写文件，与实际页面数脱节** | 见下方详细分析 | **P1** |
| OpenGraph | ✅ 主要页面类型都有 `ogTitle/ogDescription/ogUrl/ogType`，**但缺少统一 `og:image`**（产品页/车型页均未设置专属 OG 图，社交分享会显示什么图不确定） | 各页面 `useSeoMeta` 里未见 `ogImage` 字段 | P1 |
| Twitter metadata | ✅ 首页、车型页、指南页有 `twitterCard: summary_large_image` | 同上 | — |
| JSON-LD / Schema | ✅ 大部分页面类型覆盖（见 B 节逐页盘点），**`/tyres/` 索引页完全缺失，品牌页/产品页缺 BreadcrumbList** | B 节 | P1 |
| Breadcrumb（可视 UI） | ✅ 车型页/品牌页/产品页/指南页均有可视面包屑 | 各页面模板 | — |
| Internal linking | ✅ 车型页/品牌 Hub 内链密度高，⚠️ **Footer 内链单薄**（只链 2 个车型 + 1 篇指南，没有链向任何 make hub 或 `/tyres/brands/`） | `SiteFooter.vue:9-14` | P1 |
| Pagination | 不适用（当前无分页内容） | — | — |
| Duplicate content | 未发现明显重复内容问题；车型页之间内容结构相似但数据点不同，不构成 Google 定义的重复内容 | — | — |
| Thin content | 未发现明显薄内容问题；车型页/产品页/指南页字数均远超 300-600 字门槛 | — | — |
| **动态路由可抓取性** | ⚠️ **依赖 `crawlLinks: true` 从首页出发的可达性**——任何未被链接到的车型/产品页在 `nuxt generate` 阶段根本不会生成静态 HTML | `nuxt.config.ts` 注释自述该机制 | P1（需要一次性核查是否有孤儿页） |
| 404 | ✅ 未知路径正确返回 HTTP 404（实测 `/tyres/nonexistent-make/nonexistent-model/` 返回 404） | 线上 curl 实测 | — |
| **404（sitemap 内的死链）** | ❌ **`sitemap.xml` 里的 `/tyres/mercedes-benz/` 实际会 404**（真实 makeSlug 是 `mercedes`，不是 `mercedes-benz`） | 线上 sitemap 实测 + `data/cars/mercedes-*.ts` 全部核实为 `makeSlug: 'mercedes'` | **P1** |
| Redirects | 未发现 301/302 重定向配置（`nuxt.config.ts` 无 `routeRules` 重定向条目），目前也没有需要重定向的历史 URL——符合治理法典"URL 一开始就定死，不需要重定向"的策略 | — | — |
| Trailing slash | ✅ 全站路由结尾统一带 `/`，与治理法典要求一致 | 各页面 canonical | — |
| URL 命名 | ✅ 全小写、连字符分隔、无 query string、无 ID 化 URL，符合法典 | 各路由 | — |
| Image alt | ⚠️ 部分核实（首页 hero 图有 alt，其余图片未逐一核查） | `pages/index.vue:108` | P2（需要全量核查） |
| Performance / Core Web Vitals | 本次未做 PageSpeed Insights 实测（超出本报告只读代码分析的边界，且需要联网工具），但从"全静态 HTML + 无客户端框架级大型依赖"的架构判断，风险较低；**径向图表用纯 SVG 手写而非图片/图表库，属于对性能友好的选择** | `[model].vue:445-451` 内联 SVG 雷达图 | P2（建议上线前用真实 PageSpeed 工具跑一次，而非纸面判断） |
| Mobile | 响应式布局齐全（各页面均有 `@media` 断点），移动端悬浮 WhatsApp 按钮已实现 | `layouts/default.vue` | — |
| Googlebot 完整 HTML 获取 | ✅ 已用 Googlebot UA 实测确认 | 线上 curl | — |

### sitemap.xml 深度核查（本节最重要的发现）

`public/sitemap.xml` 文件头部注释即为纯手写 XML（非 `nuxt-simple-sitemap` 等模块动态生成），共 204 条 `<url>`。用真实抓取比对：

- 140 个车型数据文件 vs sitemap 里"3 层车型页 URL" 149 条 —— **数量对不上**，说明手写清单要么漏掉了部分较新车型，要么把品牌 slug 拼错导致条目本身无效（如上文 mercedes-benz 案例）
- 22 个实际车型 make（`homepage-stats.ts` 里 `totalMakes: 22`）vs sitemap 里 make hub 类 URL 24 条（含 `/tyres/brands/` 自身和上述 `mercedes` / `mercedes-benz` 重复）——基本对齐但有一条死链
- `lastmod` 全部固定写着 `2026-07-06`（本次分析当天是 2026-08-17，相差超过 40 天），**不会随内容实际更新而变化**，这与治理法典 09 号"Phase 0 Infrastructure"里"nuxt.config.ts sitemap setup：nuxt-simple-sitemap 配置动态生成路由"的目标存在明确落差——**当前实现是团队在早期手工维护的过渡方案，还没有升级成动态生成**

**这不是"sitemap 缺失"（sitemap.xml 确实存在、可访问、格式合法），而是"sitemap 内容的维护流程还是人工的，会随着车型数据文件增多而持续走偏"**。每次 `data/cars/` 新增一个车型文件，如果没有人记得去手动编辑 `sitemap.xml`，这个新车型页面即使已经被 `crawlLinks` 正常预渲染、可以被首页内链访问到，也不会出现在提交给 Search Console 的 sitemap 里——**不会阻断收录（Googlebot 仍可能通过内链自然发现），但会拖慢收录速度、且让 Search Console 的"已提交/已索引"报表数字失真，影响后续用 GSC 数据判断 SEO 效果的准确性（呼应任务简报第 14 条）**。

### llms.txt / llms-full.txt 深度核查

`public/llms.txt` 目前**只列出 2 个车型**（Honda Civic、Honda Accord）里的 fitment 摘要，`public/llms-full.txt`（196 行）同样只展开了 Honda Civic 一个车型的完整表格。而实际车型页有 140 个。这两个文件是在治理法典 09 号 Phase 0 "day_5" 任务里作为最早期基础设施上线的（"public/llms.txt：curl 可访问即算完成"），**当时的验收标准只要求"文件存在且格式正确"，没有要求"覆盖全部车型"，所以这不算是没有按计划执行，而是计划本身分了阶段——只是现在已经到了应该把 llms.txt/llms-full.txt 的�covered 车型数追上实际车型页数量的时候**（详见 K 节 Phase 划分）。

---

## E. 车型 SEO 页面设计分析：最小改造方案

### 结论：不需要新架构，现有 `/tyres/{make}/{model}/` + `[model].vue` 已经覆盖任务简报要求的绝大部分要素

逐项比对任务简报"页面第一版建议至少包含"的清单：

| 要求 | 现状 | 差距 |
|---|---|---|
| Make / Model | ✅ 完整 | 无 |
| Common / possible tyre sizes | ✅ 完整，且按世代×配置细分 | 无 |
| 不同版本可能不同尺寸的自然说明 | ✅ 用 OE/Alt 标签 + note 字段实现，措辞自然（"18" 运动升级"这类中文小字说明） | 无 |
| "不知道尺寸？拍轮胎侧壁给我们" | ❌ **完全没有** | **这是唯一实质性缺口**，见下方详述 |
| WhatsApp CTA | ✅✅ 全站最强，6+ 触点 | 无 |
| 真实可销售库存 | ✅ 部分——`TyreLiveInventory.vue` 已接入真实 API，但只在"价格 Tab"区域出现，不是贯穿全页 | 轻微 |
| FAQ | ✅ 5 题，含 Schema | 无 |
| Related models | ✅ 同品牌兄弟车型切换条 | 无 |
| Related tyre sizes | ⚠️ 有推荐产品链接，但没有直接链向"该尺寸专属页面"（因为尺寸页本身还不存在，见 B.10） | 依赖尺寸页先建成 |
| Internal links | ✅ 密度足够 | 无 |
| Structured data | ✅ BreadcrumbList + FAQPage + ItemList | 无 |

### 唯一实质性缺口："拍照识别真实尺寸"引导

这是任务简报业务原则第 8 条转化路径的关键一环——"WhatsApp CTA → 客户拍当前轮胎侧壁照片 → 人工/后续 AI 确认真实 tyre size"——**但当前车型页的所有 WhatsApp 预填文案，都是让客户"确认车型/年份/尺寸"，没有一处引导客户直接拍照发送侧壁**。例如：

```ts
// [model].vue:39
`Hi SGCarPass, I have a ${g.years} ${car.make} ${car.model} (${g.label}) and need a tyre quote.`
```

这类文案假设客服/AI 拿到"车型 + 年份"就能确定尺寸，但页面自己的数据结构已经证明"同一世代同一年份可能有多个配置对应不同尺寸"（如 Camry Gen 8 XV70 FL 同时有 215/55R17 和 235/45R18 两种 OE 尺寸，取决于具体配置版本），**如果客服单靠车型年份报价，存在报错尺寸的风险**，这恰好是任务简报第 4 条"车型轮胎尺寸数据不能由 AI 猜"想要避免的情况在人工客服环节的翻版。

**最小改造建议**（不需要新页面、不需要新组件，只改文案 + 加一段引导文字）：
1. 在"OEM Tyre Sizes"卡片（`#sizes` section，`[model].vue:261-330`）现有内容下方，加一句自然的过渡文案，例如："不确定自己的车是哪个配置？拍一张轮胎侧壁照片发给我们，秒级确认准确尺寸。"，配一个专属的 WhatsApp 预填文案（如 `Hi SGCarPass, here's a photo of my tyre sidewall for my ${car.make} ${car.model} — please confirm the exact size.`，客户点击后手动附上照片）
2. 这个引导可以复用现有的 `.wa-btn` 样式类，不需要新组件、新路由、新数据字段——是纯文案 + 一个新的 computed WA link，改动量在 20 行代码以内

### 关于路由方案本身

`/tyres/{make}/{model}/` 已经是治理法典 07 号文件"决策于上线前做出，无历史 URL 需要重定向"所钦定的最终形态，与任务简报建议的 `/tyres/{make}/{model}/` 完全一致，**不存在需要在两个方案之间选择的问题——现有方案就是目标方案，已经实现**。

---

## F. WhatsApp 转化现状

### 电话号码配置方式

**硬编码，出现在几乎每一个组件和页面文件里**，形式统一为常量 `const WA = '6581525875'`（或在部分文件里直接内联到模板字符串）。全仓搜索确认这个号码在以下文件中重复出现：`layouts/default.vue`、`components/SiteHeader.vue`、`components/SiteFooter.vue`、`components/TyreLiveInventory.vue`、`pages/index.vue`、`pages/tyres/index.vue`、`pages/tyres/[make]/index.vue`、`pages/tyres/[make]/[model].vue`、`pages/tyres/brands/[brand]/index.vue`、`pages/tyres/brands/[brand]/[product].vue`、`pages/guide/[slug].vue`——**至少 10 处重复硬编码同一个号码**。

这不是当前的紧迫问题（号码本身稳定，短期不会变），但**是一个真实的技术债**：如果号码需要更换（换客服团队/换号码/多号码分流），需要在 10+ 个文件里逐一查找替换，容易漏改。**最小修复是把这个号码提到一个共享常量/composable（如 `composables/useWhatsApp.ts` 或 `data/site-config.ts`）里，各处 import**——这个改动风险极低、收益明确，可以安排在 Phase 1 或 Phase 2 顺手做，不需要单独立项。

### 是否已有 WhatsApp CTA

✅ 全站已有，且实现质量是本次分析里**最值得肯定的部分**。移动端悬浮按钮（`layouts/default.vue`，`display:none` 于桌面端）+ 各页面内嵌多个上下文相关按钮，完全符合治理法典 11 号"手机首屏必须可见 WhatsApp 按钮"的红线要求。

### 点击是否带页面上下文

**部分带，但只体现在预填文本里，不是结构化参数。** 逐类盘点：

| 页面类型 | WA 预填文案是否含上下文 | 携带的具体信息 |
|---|---|---|
| 首页 hero | ❌ 通用文案 | 无 |
| 首页 plate-bar | ⚠️ 半通用 | 提示客户自己打车型，但文案本身不含任何页面上下文 |
| 首页 bottom-cta | ❌ 通用文案 | 无 |
| Make hub 页 | ✅ | make 名称 |
| 车型落地页 | ✅✅ 全站最好 | make + model + 世代年份 + 具体尺寸（多个不同触点分别精确到不同粒度） |
| 品牌页 | ✅ | 品牌名称 |
| 产品页 | ✅ | 品牌 + 产品名 + 具体尺寸（尺寸 chip 点击时） |
| 指南页 | ✅ | 文章主题（`guide.ctaTopic`） |
| 全局悬浮按钮 | ❌ 通用文案 | 无 |

**核心结论：车型页、产品页这两个"高价值、高转化意图"的页面类型，WhatsApp 上下文做得很扎实；首页和全局悬浮按钮这两个"低意图、入口型"触点则完全没有上下文——这个落差是合理的（用户在首页确实还没表明具体需求），不需要强行修复，但可以在 plate-bar 这类"用户主动填写车型"的场景里优化。**

### 能否做到 source_page + make + model + possible_size + product/brand 的结构化归因

**目前不能——这是本节最重要的发现。** 所有 WhatsApp 链接都是 `https://wa.me/{号码}?text={人类可读文案}` 的形式，例如：

```ts
`https://wa.me/${WA}?text=${encodeURIComponent(`Hi SGCarPass, ${car.make} ${car.model} ${g.years} (${g.label}) ${size} tyre quote please.`)}`
```

这里的"上下文"是**塞进对话文本里给人看的**，不是结构化的、可被分析工具解析的参数。这意味着：
1. 客服（人工）打开 WhatsApp 看到这条消息，**确实能立刻读懂**客户来自哪个车型/尺寸——**任务简报第一阶段的核心目标（"人类能立刻知道客户来自什么页面、在看什么车型/尺寸"）已经达成**，不需要额外开发
2. 但网站分析工具（GA4）**无法自动统计**"多少次 WhatsApp 点击来自车型页 vs 产品页 vs 首页"、"哪个车型页贡献了最多询盘"——因为点击 WA 链接是一次跳出站外的导航行为，GA4 默认不会记录这类 outbound click 事件，除非专门埋点

**核心发现**：任务简报要求的"人类客服立刻知道客户在看什么"这一层**已经用最朴素、最不需要额外系统的方式实现了**（把信息写进聊天文本），**但"网站侧统计哪个页面/车型/尺寸带来了多少次询盘"这一层——也就是任务简报第 14 条"通过 WhatsApp 点击判断 SEO 是否有效"所需要的数据——目前完全空白**，因为 GA4 虽然已经安装（`nuxt.config.ts` 里的 `gtag`），但没有找到任何针对 `.wa-btn` 类元素的点击事件追踪代码。

### UTM / campaign / landing page attribution 的最小实现建议

不需要重构 WhatsApp CTA 体系，只需要**加一层 GA4 事件追踪**：给所有 `<a href="https://wa.me/...">` 元素加一个统一的点击事件监听（可以在 `layouts/default.vue` 里用一次全局事件委托实现，不需要逐个页面改），上报到 GA4 时带上 `page_path`、`page_type`（car-model / product / brand / guide / home）、`car_make`、`car_model`（如果当前页有）这几个自定义参数——**这是本报告 H/K 节里建议列入 Phase 1 MVP 收尾的一项低成本高价值改动**，因为它是"用 GA4/WhatsApp 点击判断 SEO 是否有效"这条主线能不能落地的前提。

---

## G. 库存现状与最小接入方案

### 当前网站库存数据从哪里来

**两条并行的路径，都已经存在，不需要新建：**

1. **构建时静态快照**：`scripts/backfill-product-prices.mjs` 拉取 `api.sgcarpass.com/tys/web/tyre/product-sizes`，把结果烘焙进 `data/tyres/products.ts` 的 `priceSnapshot` 字段，随 git commit 走版本控制，`asOf` 字段记录抓取日期。这个脚本目前**手动运行**（脚本头注释"Re-run this script periodically (prices/stock drift) and re-commit the diff"），本质上就是任务简报第 11 条描述的"人类每天手工运行脚本得到当天准确库存"的雏形——**只是目前只覆盖 41 个轮胎产品，没有覆盖车型页的库存展示**
2. **运行时 CSR 拉取**：`useTyreInventory.ts`、`useTyreProductSizes.ts` 在浏览器端直接请求同一个后端 API，取最新数据覆盖静态快照——这是"让页面在快照过期前也能显示更新库存"的兜底机制

### 是否是静态 data，是否有 stock/price 字段

`TyreProductData`（`products.ts`）有完整字段：`priceSnapshot.sizes[].price`、`priceSnapshot.asOf`；实时接口 `ProductSizeItem` 有 `minPrice`、`totalStock`。**字段设计已经具备"只有 stock > 0 才展示"的能力**——`useTyreProductSizes.ts:27` 明确写着 `.filter(s => s.totalStock > 0)`，这正是任务简报第 12 条"不在库存快照中的商品不得猜有货"的字面实现，**已经做到，不需要额外开发**。

### 每日人工 Python 脚本产出的快照，最简单安全的接入方式

任务简报描述的场景是"人类每天手工跑 Python 脚本得到当天准确库存"——这与仓库现有的 `scripts/backfill-product-prices.mjs`（Node.js 脚本，而非 Python）**在架构层面是同一件事**：一个可以人工触发的脚本，从权威数据源拉取当日快照，写入一个会被网站构建时消费的文件。

**最自然的接入方式，按现有代码习惯排序：**

1. **如果 Python 脚本已经在写一份 CSV/JSON**（哪怕是给内部 Excel/群里用的），最小改造是新增一个"转换 + 写入"步骤，把这份日常快照转成 `data/tyres/products.ts` 里 `priceSnapshot` 同款结构的 JSON，落地到 `data/tyres/inventory-snapshot.json`（新文件，不动现有 `products.ts` 结构），然后在构建时（或下一次 `nuxt generate`）读取这个 JSON 合并进产品数据——**这是"build-time import"路径**，和现有 `backfill-product-prices.mjs` 的模式完全一致，是改动量最小的选项
2. **如果希望库存能在两次构建之间也保持新鲜**（比如库存脚本每天跑，但网站不是每天重新构建），则可以把这份快照放进 `public/inventory-snapshot.json`（静态文件，不参与 Nuxt 构建打包，随时被替换即可生效，不需要重新 `nuxt generate`），页面用轻量 `$fetch('/inventory-snapshot.json')` 在客户端读取——**这是"static JSON via public/"路径**，好处是更新快照不需要重新构建部署，缺点是首屏 SSR HTML 里不会带上最新库存（退化到和现有 `useTyreProductSizes` CSR 拉取一样的行为）
3. **不建议现阶段引入 server route / 独立 API**——这需要维护一个运行中的服务进程，与任务简报"现阶段不做完整库存系统"的边界冲突，而且现有 `api.sgcarpass.com` 后端已经承担了这个角色（`useTyreInventory` 等 composable 已经在用它），没有必要再造一个

**结论：优先选方案 1（build-time JSON 合并），因为它与仓库现有的 `backfill-product-prices.mjs` 工作流一致，团队已经熟悉这套模式，学习成本和引入新故障点的风险都最低。**

### 如何记录 inventory_snapshot_at

`products.ts` 里已经有先例：`priceSnapshot.asOf: '2026-07-06'`。新的库存快照文件应沿用同一命名习惯（`asOf` 或更明确的 `snapshotAt`），**格式统一为 ISO 日期字符串**，页面侧读取后可以直接展示"库存数据更新于 {asOf}"，这也直接满足任务简报第 14 条"价格新鲜度信号"以及治理法典 11 号"Price Freshness Signals"的要求（目前车型页的"✓ Updated Jun 2026"硬编码徽章，恰恰应该被这样一个真实的、随快照更新的日期字段替换掉——这是 B.4 节提到的可信度风险的直接解法）。

### 快照过期时前台如何降级

现有代码已经提供了两层现成的降级路径，**不需要新写降级逻辑，只需要在新接入库存快照时复用同样的模式**：
1. `TyreLiveInventory.vue:37-44`：当 `summary.length === 0`（无匹配库存）时，展示"No live stock for {size} right now."+ 一个通用 WhatsApp 询价按钮，文案是"Check current availability"式的兜底——**这正是任务简报要求的"降级为 Check current availability"的现成实现，产品页/车型页库存组件已经在这样做**
2. 产品页 `[product].vue:209`：`sizes.length` 为空时展示"WhatsApp us for current availability → Chat now"

**建议**：新的库存快照如果因为脚本没跑、文件没更新而"过期"（可以定义为 `snapshotAt` 超过 N 天），前台应该触发同样的降级 UI，而不是继续展示旧数据当作"当前库存"——这是任务简报第 11、12 条的核心诉求，且改造成本很低（一个日期比较 + 复用现有 empty-state 组件）。

### 不要让网站因库存系统未完成而无法上线

**当前状态已经天然符合这条原则**：车型页的核心内容（尺寸、规格、FAQ、购买指南）完全不依赖实时库存数据存在与否——`TyreLiveInventory` 组件是叠加在页面中段的一个区块，不是页面存在的前提条件，`v-else-if="summary.length === 0"` 分支保证了"没有库存数据"时页面依然完整可用、依然有 WhatsApp CTA。**这个原则在当前代码里已经被实现，不需要额外开发就能满足。**

---

## H. Google 上线准备情况 Checklist

| 项目 | 状态 | 说明 |
|---|---|---|
| Domain / HTTPS | ✅ 已具备 | `tyres.sgcarpass.com` 已上线，`curl` 实测 HTTPS 正常返回 200 |
| Canonical | ✅ 已具备 | 各页面类型均有，线上实测正确 |
| robots.txt | ✅ 已具备 | 结构清晰，Googlebot 未被拦截 |
| sitemap.xml | ⚠️ 部分具备 | 存在且可访问，但静态维护、与实际页面数脱节、含至少 1 条死链（见 D 节） |
| Search Console | ❓ 无法从代码判断 | 需人工确认是否已注册验证、是否已提交 sitemap——**这是本报告无法通过读代码回答的问题，需要业务方确认** |
| GA4 | ✅ 已具备 | `nuxt.config.ts` 已配置 `gtag`，属性 ID `G-H59ED3KG1T`，代码注释注明"2026-07-07 as part of 顾问报告-全站体检-20260706.md follow-up" |
| Indexability | ✅ 已具备 | 无 noindex 误用（`privacy.vue` 正确使用 `noindex, follow`，其余页面未见误加 noindex） |
| Server response | ✅ 已具备 | 首页/车型页实测 HTTP 200，未知路径实测 HTTP 404 |
| Redirects | ✅ 无需处理 | 无历史 URL 债务，当前 URL 策略本身即为最终态 |
| 404 处理 | ✅ 已具备 | `throw createError({ statusCode: 404 })` 逻辑正确，但**因 sitemap 死链，会产生"本不该 404 的 404"，需要先修 sitemap** |
| HTTPS | ✅ 已具备 | 同上 |
| Structured data | ⚠️ 部分具备 | 车型页/产品页/首页/指南页齐全，`/tyres/` 索引页、品牌页缺部分 Schema（见 D 节） |
| Favicon | ❓ 未在 `public/` 或 `nuxt.config.ts` 中找到明确的 favicon 配置痕迹 | **需要人工确认**，本次未逐一核对所有 `public/` 静态资源 |
| OG | ⚠️ 部分具备 | 缺统一 `og:image`（见 D 节） |
| Mobile | ✅ 已具备 | 响应式 + 移动端悬浮 WhatsApp |
| Performance | ❓ 未实测 | 需要真实 PageSpeed Insights / Lighthouse 跑分，本报告仅能从架构判断风险较低，不能替代实测 |
| 首批 landing pages | ✅ 已具备且远超"首批"规模 | 140 车型页 + 41 产品页已经上线，**不是"还没有首批页面"的状态，是"已经有远超首批规模的页面，需要验证效果"的状态**（详见 K 节，这直接影响 Phase 划分的起点判断） |

**这份 Checklist 最重要的结论**：本报告清单里"未具备"或"部分具备"的项目，**没有一项是需要从零开发的大功能**，全部是"已有能力但需要补全/修正/接上分析工具"级别的收尾工作。真正意义上的"技术空白"只有两项：GA4 层面的 WhatsApp 点击埋点（F 节），以及 sitemap 动态化（D 节）。

---

## I. 第一批 SEO 页面建议：判断方法而非页面清单

任务简报明确要求"不要凭感觉批量生成，给出方法"，同时要求给出优先级公式：

```
SEO Opportunity × Singapore relevance × Data confidence × Inventory relevance × Commercial intent
```

**但必须先指出一个前提事实**：140 个车型页面**已经存在并且已经上线**（不是"计划中的第一批"），所以"第一批 20-50 个页面该怎么选"这个问题，在当前仓库语境下，**实际问题不是"选哪些页面先做"，而是"这 140 个已上线页面里，哪 20-50 个应该被列为第一批重点观察对象（重点补齐 Schema、重点核实数据可信度、重点在 GSC 里追踪排名）"**——是一个**筛选已有资产做精细化运营**的问题，不是一个**从零生产内容**的问题。这个区分很重要，直接决定了 K 节 Phase 2 的实际工作内容。

以下是把公式套进这个仓库实际数据结构后的具体打分方法：

### SEO Opportunity（搜索机会）

代理指标：该车型在新加坡的保有量排名。仓库里已有现成数据——`data/tyres/homepage-stats.ts` 的 `TOP_MAKE_TILES` 明确按"新加坡保有量"排序了品牌（Toyota 21 款、Honda 13 款、Mazda 10 款、Nissan 10 款……），`pages/tyres/index.vue` 里的 `MAKE_ORDER` 常量也是同一套排序逻辑的复用。**这个排序本身就是现成的 SEO Opportunity 代理指标，不需要额外调研**——每个品牌下的具体车型（如 Toyota 里的 Vios/Corolla Altis/Camry/Yaris）再叠加"新加坡组屋区常见家用车"这类常识性判断即可。

### Singapore relevance（本地相关性）

对车型页而言几乎恒为满分——140 个车型本身就是按"新加坡在售/常见车型"筛选出来的（没有出现明显的欧美/中国大陆专属冷门车型）。这一项在车型页场景里区分度不高，**真正拉开差距的是下面两项**。

### Data confidence（数据可信度）

这一项目前**没有结构化字段可以直接读取**（呼应 C 节发现），但可以用两个现成的代理信号粗略估算：
1. `radarSource` 字段是否引用了具体评测来源（有引用的车型，数据可信度天然更高）
2. `priceSnapshot` / `reviewCount` 是否非空——products.ts 里部分产品 `reviewCount: null`（如某些冷门型号），这类产品关联的车型页，"推荐产品"区块会缺一角可信度支撑

**建议**：把 C 节建议的 `verificationStatus` 字段落地之后，这一项就能直接按字段筛选，而不是靠代理信号猜。在字段落地之前，第一批可以优先选择**雷达图来源写得最完整、优先车型页对应的产品在 `products.ts` 里 `reviewCount` 非空**的那些车型。

### Inventory relevance（库存相关性）

直接可查：车型页"推荐产品"区块（`recommendedProducts`，`[model].vue:30-32`）是否非空，取决于 `tyreProducts` 里是否有产品的 `sizes` 数组包含该车型的 OE 尺寸。**如果某车型页的 OE 尺寸在当前 41 个产品里完全没有对应产品，这个车型页目前"有尺寸信息但没有可推荐商品"，商业转化力弱于有匹配产品的车型页**——这是一个可以直接用现有两份数据文件（`data/cars/*.ts` 的 OE size + `data/tyres/products.ts` 的 sizes 数组）做交叉比对、程序化算出来的指标，不需要新数据。

### Commercial intent（商业意图）

代理指标：该车型的 `seo.priceFrom` 是否处于"轮胎更换高频区间"——新车（如 2024+ 车型）车主换胎意图低，5-8 年车龄的车型（如 2018-2021 批次的 Camry/Civic）正处于第一轮轮胎更换高峰,商业意图最强。这一项可以用车型文件里 `generations[].years` 字段程序化算出"哪个世代现在处于换胎高峰期"，再优先选择该世代覆盖车主基数大的车型。

### 综合方法总结

**不需要新建任何数据或工具**，把上述四个维度全部映射到仓库现有字段（`homepage-stats.ts` 保有量排序 + `radarSource`/`reviewCount` 可信度代理 + 车型 OE 尺寸与 `products.ts` 交叉比对的库存相关性 + `generations.years` 车龄推算的商业意图），跑一次性脚本对 140 个车型打分排序，**产出的不是"要不要做这个页面"的清单（页面已经都在了），而是"接下来两三周应该优先核实数据可信度、优先补 Schema、优先在 GSC 盯排名"的优先级清单**——这与"不要把页面数量当 SEO 成功"的原则完全一致：衡量标准从"做了多少页"变成了"这些页里哪些该先投入精细化运营资源"。

---

## J. 风险与技术债

### 会阻塞上线的

**结论：没有发现会真正阻塞上线的技术问题。** 网站已经在线上正常运行（HTTPS 200、SSR/SSG 正常、robots/sitemap 存在、GA4 已装），"上线"这个动作本身已经完成。以下问题都属于"已上线但存在质量缺陷"，不属于"无法上线"。

### 可以上线后再修的（P1，建议尽快但不阻断）

1. `sitemap.xml` 手写维护脱节 + `/tyres/mercedes-benz/` 死链（D 节）
2. `/tyres/` 索引页、品牌页缺部分 Schema（D、B 节）
3. Footer 内链单薄，只链 2 个车型（B、D 节）
4. OG image 未统一配置（D 节）
5. WhatsApp 号码 10+ 处硬编码，未收敛到共享常量（F 节）
6. GA4 未埋点 WhatsApp 点击事件（F 节）
7. `[model].vue` 里"2,400+ 车主使用"、"Updated Jun 2026" 两处硬编码可信度声明，若非真实数据/未随构建更新，构成对治理法典自身红线的违反（B.4、G 节）

### 不应该现在做的

1. **不应该批量生成新的车型页**——140 个已经足够多，任务简报第 13 条的边界在这个仓库里的正确解读是"不要再扩到几千个",而不是"现在还没到 20-50 个所以要赶紧生成"（详见 I 节的重新定位）
2. **不应该急于把 cardata 数据整批导入替换现有 140 个文件**——现有数据结构没有可信度字段之前，批量导入只会让"混合可信度"的问题更隐蔽，应该先加字段、再逐步迁移（C 节）
3. **不应该现在引入数据库或独立库存服务**——现有构建时静态数据 + 现有后端 API 组合已经够用（C、G 节）
4. **不应该现在做尺寸页/对比页/服务页/合作店页**——治理法典虽然规划了这些页面类型，但任务简报的"先验证一小批高价值页面"原则应该优先应用在"验证已有 140 个车型页的真实 SEO 效果"，而不是急着扩展到新的页面类型（详见 K 节）

### 可能导致重复开发的

- `pages/privacy.vue` 揭示公司在别处已有一套更成熟的 WhatsApp AI 助手（"Conversation context — AI-generated summary"），如果本仓库后续独立开发车型页专属的 WhatsApp AI 逻辑，需要先确认是否与那套系统重叠、能否复用同一套会话记忆/客户识别机制，避免两条线各自维护一套 WhatsApp 处理逻辑
- `data/rims.ts` + `public/rims/*.jpg` 是一次未完成的"轮圈升级"功能规划残留——如果未来重新捡起轮圈升级功能，需要先确认这批数据是否还准确，而不是直接复用可能已过时的数据

### 可能导致 SEO 规模化低质量内容的

- 治理法典本身对"车型页最少字数、Schema 完整性、FAQ 数量"有明确红线（600 字/3-6 题 FAQ/Schema 齐全），**当前已上线的 140 个车型页整体质量与法典标准相符**，规模化低质量内容的风险主要在于"未来继续用同一套模板批量生成车型页时，是否每一页都会认真核实数据"——这是流程风险，不是当前代码风险

### 数据许可/来源风险

见 C 节详述。核心风险点：车型尺寸数据缺乏结构化的 source/license/verification 字段，"Sizes verified against LTA-registered specs"这句前台文案目前无法从数据结构层面验证其真实性。

### 路由和数据模型风险

- `import.meta.glob({ eager: true })` 全量加载模式在车型数量增长到千级时会显著拖慢构建（C 节已述，非当前紧迫问题）
- `car-size-map.ts` 是自动生成的派生数据，如果生成脚本本身不在仓库内（本次搜索确认 `scripts/` 目录下现有三个脚本里没有生成 `car-size-map.ts` 的脚本），意味着**这份 4567 行的文件目前可能是"手工跑过一次脚本、脚本本身没留下"的状态**，后续车型数据变更后如何重新生成这份反向索引，存在流程不清晰的风险,建议后续核实并补上生成脚本

### 库存陈旧风险

见 G 节。当前静态快照的新鲜度完全依赖人工记得手动重跑 `backfill-product-prices.mjs` 并重新构建部署，**没有任何自动化提醒或过期兜底 UI**（"Updated Jun 2026" 硬编码徽章即是这个风险的具体体现）。

### WhatsApp attribution 丢失风险

见 F 节。当前所有归因信息只存在于人类可读的聊天文本里，网站分析工具无法自动统计"哪个页面/车型带来多少询盘"，这直接限制了任务简报第 14 条"用 WhatsApp 点击判断 SEO 是否有效"这条判断链路的可执行性——**是当前唯一一个会直接影响"能不能用数据验证 SEO 效果"这一核心目标的技术空白，建议列为除 sitemap 之外的第二优先级修复项**。

---

## K. 最终建议：执行顺序

### 重新定位：这不是"从 Phase 0 开始造轮子"，而是"从 Phase 1.5 开始收尾"

对照治理法典自己的 Phase 划分（Phase 0 基础设施 → Phase 1 MVP 内容上线 → Phase 2 内容冲量 → Phase 3 权威建设），**当前仓库的实际进度大约处于 Phase 0 已完成、Phase 1 已大幅超额完成（140 车型页 远超"首批 10 个"、41 产品页远超品牌页要求）、但 Phase 1 的验收标准（GSC 索引数据、Core Web Vitals 实测、内链/Schema 100% 合规）还没有被系统性验证过**。因此下面的 Phase 划分不是从零开始，而是"补验收 → 修缺口 → 观察数据 → 再决定要不要扩规模"。

### Phase 0 — 必须先修的 blocker（预计 1-3 天工作量）

**目标**：让现有资产的"账"对得上——sitemap 反映真实页面、Schema 覆盖完整、WhatsApp 点击可被统计。

- 改哪些部分：
  - `public/sitemap.xml` 改为动态生成（引入 `nuxt-simple-sitemap` 或等价的构建时脚本，从 `data/cars/*.ts` + `data/tyres/products.ts` + `data/tyres/brands.ts` 自动枚举全部真实路由,顺带修掉 `mercedes-benz` 死链）
  - `pages/tyres/index.vue`、`pages/tyres/brands/[brand]/index.vue`、`pages/tyres/brands/[brand]/[product].vue` 补齐缺失的 Schema（BreadcrumbList / ItemList）
  - `layouts/default.vue` 加一段全局 WhatsApp 点击事件委托，上报 GA4 自定义事件（page_path/page_type/car_make/car_model）
  - `[model].vue` 里的"2,400+ 车主"、"Updated Jun 2026" 两处硬编码，要么找到真实数据来源改成动态值，要么直接删除（治理法典自己禁止虚构数据/硬编码日期，这是修复自身红线违反，不是新增功能）
- 不改哪些部分：车型数据结构本身（`CarData` interface）、现有页面布局、现有 WhatsApp 号码硬编码（留到 Phase 1 一并收敛）
- 验收条件：`sitemap.xml` 条目数与实际路由数一致（可用一次性脚本核对）；GSC 里手动核对若干车型页 URL 均可正常访问；GA4 Realtime 里能看到 WhatsApp 点击事件；核实/删除两处可疑硬编码数据声明

### Phase 1 — 网站正式 Google 上线验收 MVP（预计 1-2 周）

**目标**：不是"让网站上线"（已经上线），而是"证明这次上线在 SEO/技术层面是合格的"，为后续用数据判断效果打好地基。

- 改哪些部分：
  - 实测一次真实 PageSpeed Insights / Lighthouse（移动端），核实是否达到治理法典要求的 ≥85 分,不达标则针对性优化（大概率是图片/字体加载相关）
  - `data/brandLogos.ts` 目前只有 2 个品牌 logo，若要在更多 make hub 页展示品牌 logo,需要补充（P2 级别的视觉完善，非阻塞）
  - `SiteFooter.vue` 内链扩展到全部 make hub + `/tyres/brands/` + 若干高优先级车型页,不需要全部 140 个,选 Top 10-15
  - WhatsApp 号码收敛到共享常量文件
  - Search Console 确认已注册验证并提交新的动态 sitemap（**需人工确认现状，本报告无法从代码判断**）
- 不改哪些部分：车型数据规模（不新增车型）、页面模板结构、后端 API
- 验收条件：PageSpeed 移动端 ≥85（或有明确优化计划）；GSC 显示 sitemap 已成功提交且无 4xx 错误；Footer 内链覆盖主要 Hub 页

### Phase 2 — cardata 数据接入 + 数据可信度分层（预计 2-4 周，取决于 cardata 覆盖率核验结果）

**目标**：不是"生产第一批车型页"（140 个已存在），而是"给已有车型页的数据补上可验证的来源层，并用这套新能力去核实/标注现有数据"。

- 改哪些部分：
  - `data/cars/types.ts` 的 `CarData`/`SizeEntry` 接口新增可选 `source`/`license`/`verificationStatus`/`verifiedAt` 字段（C 节方案）
  - 用 I 节的打分方法选出 20-50 个优先级最高的已上线车型页，逐一核实/标注可信度状态
  - cardata.wiki 数据源本身的许可证条款、字段结构、新加坡车型覆盖率，在这个阶段正式核验一次（本报告不预设结论）
  - `[model].vue` 里"Sizes verified against..."这句话根据新增的 `verificationStatus` 字段动态调整措辞
  - 补上 E 节提到的"拍轮胎侧壁"引导文案
- 不改哪些部分：不批量替换现有 140 个车型文件的既有数据；不对未经核实的 cardata 覆盖率做任何营销/前台声明
- 验收条件：数据模型改动向后兼容,现有 140 个文件无需改动即可正常构建；至少完成 20-50 个高优先级车型页的可信度标注；`verificationStatus` 字段在前台有对应的自然语言展示

### Phase 3 — Search Console 数据观察（持续 1-3 个月，与 Phase 2 部分重叠）

**目标**：这是任务简报反复强调的核心——用真实数据判断，而不是自我感觉。

- 改哪些部分：不改代码,建立每周/双周的 GSC + GA4 复盘节奏（哪些车型页开始有展现/点击、哪些完全没有、WhatsApp 点击事件的页面分布)
- 不改哪些部分：不因为"还没看到效果"就急着扩大车型页规模或改版页面结构
- 验收条件：能够定期产出"哪些车型页有自然搜索流量、哪些页面贡献了 WhatsApp 点击"的数据报表——这是后续所有决策（该扩哪类页面、该往哪个方向投入）的依据来源

### Phase 4 — 扩大成功页面

**目标**：基于 Phase 3 的真实数据,把资源集中投向"已被验证有效"的页面类型/车型,而不是均匀撒网。

- 改哪些部分：视 Phase 3 数据而定,可能是"某几个车型页表现好,同品牌其他车型页值得同等投入细化内容"，也可能是"该开始建尺寸页/对比页了"——**具体做什么不应该在本报告里预设,应该由 Phase 3 的数据决定**
- 不改哪些部分：在数据支撑之前,不预先假设尺寸页/对比页/服务页/合作店页哪个优先级更高

### Phase 5 — AI WhatsApp / 完整库存系统 / 其他自动化

**目标**：在前面几个 Phase 验证了"人工处理 WhatsApp + 每日快照库存"这套轻量流程确实能带来询盘和成交之后,再考虑要不要把其中重复性高的部分自动化。

- 改哪些部分：视业务量而定,可能是把车型页/产品页的 WhatsApp 首轮问答用 AI 辅助（注意与 `privacy.vue` 揭示的公司已有 WhatsApp AI 助手系统对齐,避免重复开发）;库存快照流程从"人工跑脚本"升级为"定时任务";若车型数据规模突破千级,再评估是否需要数据库
- 不改哪些部分：不在业务量验证之前投入这一层
- 验收条件：由 Phase 3/4 的真实业务数据(询盘量、转化率、人工处理耗时)决定是否值得投入,本报告不预设时间表

---

## 附：本次分析方法说明

本报告完全基于以下三类信息交叉核实得出,未做任何未经验证的假设：
1. 仓库源码逐文件阅读（`pages/`、`components/`、`composables/`、`data/`、`public/`、`scripts/`、`nuxt.config.ts`、`package.json`、`.gitignore`、`CLAUDE.md` 等)
2. 本地私有治理文档（`ry-warranty-git/docs/tyre/网站总纲/00~12 号法典` + `09-执行计划.md`)作为"应然"参照系
3. 线上实测（`curl -A "Googlebot/2.1"` 模拟 Googlebot 请求首页/车型页/robots.txt/sitemap.xml,核实源码分析与真实部署状态一致)

未做、也不应该在本阶段做的事：PageSpeed Insights/Lighthouse 真实跑分(需要联网工具,建议 Phase 1 由人工执行一次)、Search Console 后台实际状态核实(需要账号权限,本报告无法访问)、cardata.wiki 许可证条款/覆盖率的实际核验(按任务简报要求,留到正式接入前进行)。
