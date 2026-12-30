import {
  ActivitySlide,
  DEFAULT_ORGCHART_MEMBERS,
  DEFAULT_PUBLICATIONS,
  DEFAULT_SITE_CONFIG,
  SiteAchievementItem,
  SiteAppItem,
  SiteConfig,
  SiteNewsItem,
  SitePublicationItem,
} from '../types/site';

const CACHE_KEY = 'smk2_public_snapshot_v1';

export interface PublicSiteSnapshot {
  config: SiteConfig;
  apps: SiteAppItem[];
  activities: ActivitySlide[];
  news: SiteNewsItem[];
  achievements: SiteAchievementItem[];
  publications: SitePublicationItem[];
  savedAt: number;
}

function reviveDate(value: unknown): Date | null {
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function serializeConfig(config: SiteConfig) {
  return {
    ...config,
    updatedAt: config.updatedAt instanceof Date ? config.updatedAt.toISOString() : null,
  };
}

function reviveConfig(raw: unknown): SiteConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  return {
    ...DEFAULT_SITE_CONFIG,
    ...(obj as Partial<SiteConfig>),
    orgchartMembers: {
      ...DEFAULT_ORGCHART_MEMBERS,
      ...(obj.orgchartMembers && typeof obj.orgchartMembers === 'object'
        ? (obj.orgchartMembers as Partial<SiteConfig['orgchartMembers']>)
        : {}),
    },
    updatedAt: reviveDate(obj.updatedAt),
  };
}

function serializeItemDates<T extends { createdAt?: Date | null; updatedAt?: Date | null }>(
  items: T[]
) {
  return items.map((item) => ({
    ...item,
    createdAt: item.createdAt instanceof Date ? item.createdAt.toISOString() : null,
    updatedAt: item.updatedAt instanceof Date ? item.updatedAt.toISOString() : null,
  }));
}

function reviveItemDates<T extends { createdAt?: Date | null; updatedAt?: Date | null }>(
  raw: unknown
): T[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      ...(item as T),
      createdAt: reviveDate(item.createdAt),
      updatedAt: reviveDate(item.updatedAt),
    }));
}

export function loadPublicSnapshot(): PublicSiteSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const config = reviveConfig(parsed.config);
    if (!config) return null;
    return {
      config,
      apps: reviveItemDates<SiteAppItem>(parsed.apps),
      activities: reviveItemDates<ActivitySlide>(parsed.activities),
      news: reviveItemDates<SiteNewsItem>(parsed.news),
      achievements: reviveItemDates<SiteAchievementItem>(parsed.achievements),
      publications: reviveItemDates<SitePublicationItem>(parsed.publications).map((pub) => {
        if (typeof pub.year === 'string') return pub;
        const match = DEFAULT_PUBLICATIONS.find((d) => d.id === pub.id);
        return { ...pub, year: match?.year ?? '' };
      }),
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function savePublicSnapshot(snapshot: Omit<PublicSiteSnapshot, 'savedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        config: serializeConfig(snapshot.config),
        apps: serializeItemDates(snapshot.apps),
        activities: serializeItemDates(snapshot.activities),
        news: serializeItemDates(snapshot.news),
        achievements: serializeItemDates(snapshot.achievements),
        publications: serializeItemDates(snapshot.publications),
        savedAt: Date.now(),
      })
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
