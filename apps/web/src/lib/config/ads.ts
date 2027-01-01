/**
 * 广告开关中心客户端（多站点共用一份配置，craftisle-configs/configs/ads-config.json）
 *
 * 兜底策略 fail-closed：任何一层取不到配置 → 广告全关（绝不因为拉不到而被动开启）。
 * 这里不写任何站点专用硬编码开关；改开关 = 改中心配置，不改代码、不重新部署。
 *
 * 导出 getAdConfig() 保持与旧调用方兼容，但字段语义改为：
 *   enabled       = 广告位是否上屏（adsense）
 *   monetag       = Monetag 插页是否开启（默认 false）
 *   adsense       = AdSense 广告位是否上屏
 *   adsenseLoader = 是否加载 AdSense SDK（审核期 true + adsense false）
 *   clientId      = 解析出的 AdSense 发布商 ID
 */

export const ADSENSE_CLIENT_ID = 'ca-pub-7190208279679974';
export const MONETAG_ZONE_ID = '11117037';

const CENTER_REPO = 'yysam123456-source/craftisle-configs';
const CONFIG_PATHS = ['configs/ads-config.json'];
const CONFIG_ENDPOINTS = [
  ...CONFIG_PATHS.map((p) => `https://raw.githubusercontent.com/${CENTER_REPO}/main/${p}`),
  ...CONFIG_PATHS.map((p) => `https://cdn.jsdelivr.net/gh/${CENTER_REPO}@main/${p}`),
];

const FETCH_TIMEOUT_MS = 1800;
const CACHE_TTL = 120_000;

export interface AdsSiteConfig {
  monetag?: boolean;
  adsense?: boolean;
  adsenseLoader?: boolean;
  adsenseClientId?: string;
}

export interface AdsCenterConfig {
  version?: number;
  killSwitch?: boolean;
  defaults?: AdsSiteConfig;
  sites?: Record<string, AdsSiteConfig>;
  /** v1 兼容字段 */
  enabled?: boolean;
  monetag?: boolean;
  adsense?: boolean;
}

export interface AdConfig {
  enabled: boolean;
  monetag: boolean;
  adsense: boolean;
  adsenseLoader: boolean;
  clientId: string;
  source: string;
}

const FAILSAFE: AdConfig = {
  enabled: false,
  monetag: false,
  adsense: false,
  adsenseLoader: false,
  clientId: ADSENSE_CLIENT_ID,
  source: 'failsafe',
};

function matchSite(sites: Record<string, AdsSiteConfig> | undefined, host: string) {
  if (!sites) return null;
  const lower = host.toLowerCase();
  const bare = lower.replace(/^www\./, '');
  if (sites[lower]) return sites[lower];
  if (sites[bare]) return sites[bare];
  const parts = bare.split('.');
  for (let i = 1; i < parts.length; i++) {
    const wildcard = `*.${parts.slice(i).join('.')}`;
    if (sites[wildcard]) return sites[wildcard];
  }
  return null;
}

function resolve(cfg: AdsCenterConfig, host: string, source: string): AdConfig {
  const isV2 = typeof cfg.version === 'number' && cfg.version >= 2;
  const killed = cfg.killSwitch === true || (!isV2 && cfg.enabled === false);
  const defaults: AdsSiteConfig = isV2 ? cfg.defaults ?? {} : { monetag: cfg.monetag, adsense: cfg.adsense };
  const site = matchSite(cfg.sites, host) ?? {};
  const pick = (k: keyof AdsSiteConfig) => (site[k] !== undefined ? site[k] : defaults[k]);
  const clientRaw = pick('adsenseClientId');
  const clientId = typeof clientRaw === 'string' && clientRaw && !/X{4,}/.test(clientRaw) ? clientRaw : ADSENSE_CLIENT_ID;
  const adsense = killed ? false : Boolean(pick('adsense'));
  const loaderRaw = pick('adsenseLoader');
  return {
    enabled: adsense,
    monetag: killed ? false : Boolean(pick('monetag')),
    adsense,
    adsenseLoader: killed ? false : loaderRaw === undefined ? false : Boolean(loaderRaw),
    clientId,
    source,
  };
}

let cached: { value: AdConfig; at: number } | null = null;
let inFlight: Promise<AdConfig> | null = null;

async function fetchWithTimeout(url: string) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { cache: 'no-cache', signal: ctrl.signal });
    if (!res.ok) return null;
    return (await res.json()) as AdsCenterConfig;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

export async function getAdConfig(): Promise<AdConfig> {
  if (typeof window === 'undefined') return FAILSAFE;

  if (cached && Date.now() - cached.at < CACHE_TTL) return cached.value;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    const host = window.location.hostname;
    for (const url of CONFIG_ENDPOINTS) {
      const cfg = await fetchWithTimeout(url);
      if (cfg) {
        const value = resolve(cfg, host, url.includes('jsdelivr') ? 'center-cdn' : 'center-raw');
        cached = { value, at: Date.now() };
        return value;
      }
    }
    cached = { value: { ...FAILSAFE, source: 'failsafe' }, at: Date.now() };
    return cached.value;
  })();

  try {
    const value = await inFlight;
    // 本地调试覆盖：localStorage['ads_override'] = 'true' | 'false'
    const override = localStorage.getItem('ads_override');
    if (override === 'true' || override === 'false') {
      const v = override === 'true';
      return { ...value, monetag: v, adsense: v, enabled: v, source: 'override' };
    }
    return value;
  } finally {
    inFlight = null;
  }
}
