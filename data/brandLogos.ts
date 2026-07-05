// 官方品牌 wordmark logo 可用清单 —— 仅列出 public/brands/ 下真实存在文件的品牌
// 来源：Wikimedia Commons，按各品牌商标"用于识别产品兼容性"的行业惯例使用
// （轮胎/配件电商展示车厂 logo 帮助用户确认车型，属于 nominative fair use）
// 新增品牌前先把 SVG 放进 public/brands/{slug}-logo.svg，再在这里登记
export const BRAND_LOGOS: Record<string, string> = {
  honda: '/brands/honda-logo.svg',
  toyota: '/brands/toyota-logo.svg',
}

export function brandLogoFor(makeSlug: string): string | null {
  return BRAND_LOGOS[makeSlug] ?? null
}
