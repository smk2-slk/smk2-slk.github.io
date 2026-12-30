import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ActivitySlide,
  AdminUserEntry,
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_ACTIVITIES,
  DEFAULT_ORGCHART_MEMBERS,
  DEFAULT_PUBLICATIONS,
  DEFAULT_SITE_CONFIG,
  isOwnerAdminEmail,
  MAX_ACTIVITY_SLIDES,
  MAX_SITE_ACHIEVEMENTS,
  MAX_SITE_APPS,
  MAX_SITE_NEWS,
  MAX_SITE_PUBLICATIONS,
  OrgchartMembers,
  PortalLinkConfig,
  SITE_FIELD_LIMITS,
  SiteAchievementItem,
  SiteAppItem,
  SiteConfig,
  SiteMetricConfig,
  SiteNewsItem,
  SitePublicationItem,
} from '../types/site';
import { hashEmailKey, isValidEmailAddress, normalizeEmail } from '../utils/emailKey';
import { isMediaRef, safeExternalUrl } from '../utils/safeUrl';

const SITE_CONFIG_COLLECTION = 'siteConfig';
const SITE_CONFIG_DOC_ID = 'landing';
const SITE_ACTIVITIES_COLLECTION = 'siteActivities';
const SITE_APPS_COLLECTION = 'siteApps';
const SITE_NEWS_COLLECTION = 'siteNews';
const SITE_ACHIEVEMENTS_COLLECTION = 'siteAchievements';
const SITE_PUBLICATIONS_COLLECTION = 'sitePublications';
const ADMIN_USERS_COLLECTION = 'adminUsers';

function clampString(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLen);
}

function toDateOrNull(val: unknown): Date | null {
  if (val instanceof Timestamp) return val.toDate();
  if (val instanceof Date) return val;
  return null;
}

function sanitizeImageRef(raw: unknown, fallback = ''): string {
  const val = typeof raw === 'string' ? raw.trim().slice(0, SITE_FIELD_LIMITS.imageUrl) : fallback;
  if (!val) return '';
  if (isMediaRef(val)) return val;
  return safeExternalUrl(val) || '';
}

function sanitizePortalLink(raw: unknown, fallback: PortalLinkConfig): PortalLinkConfig {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const rawUrl = typeof obj.url === 'string' ? obj.url.trim().slice(0, SITE_FIELD_LIMITS.portalUrl) : fallback.url;
  const validatedUrl = rawUrl ? safeExternalUrl(rawUrl) || '' : '';
  return {
    title: clampString(obj.title, SITE_FIELD_LIMITS.portalTitle, fallback.title) || fallback.title,
    description: clampString(obj.description, SITE_FIELD_LIMITS.portalDescription, fallback.description),
    url: validatedUrl,
    buttonLabel:
      clampString(obj.buttonLabel, SITE_FIELD_LIMITS.portalButtonLabel, fallback.buttonLabel) ||
      fallback.buttonLabel,
    openInNewTab: typeof obj.openInNewTab === 'boolean' ? obj.openInNewTab : fallback.openInNewTab,
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
  };
}

function sanitizeMetrics(raw: unknown, fallback: SiteMetricConfig[]): SiteMetricConfig[] {
  if (!Array.isArray(raw)) return fallback.map((m) => ({ ...m }));
  const cleaned = raw
    .slice(0, 4)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      value: clampString(item.value, SITE_FIELD_LIMITS.metricValue, ''),
      label: clampString(item.label, SITE_FIELD_LIMITS.metricLabel, ''),
    }))
    .filter((item) => item.value.length > 0 || item.label.length > 0);
  return cleaned.length > 0 ? cleaned : fallback.map((m) => ({ ...m }));
}

function sanitizeOrgchartMembers(raw: unknown): OrgchartMembers {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cleanRole = (key: keyof OrgchartMembers): string => {
    const val = src[key];
    if (typeof val !== 'string') return DEFAULT_ORGCHART_MEMBERS[key];
    return val
      .replace(/\r\n/g, '\n')
      .slice(0, SITE_FIELD_LIMITS.orgchartMemberField);
  };
  return {
    pjbu: cleanRole('pjbu'),
    pjk2: cleanRole('pjk2'),
    adhoc: cleanRole('adhoc'),
    auditor: cleanRole('auditor'),
    teknisi: cleanRole('teknisi'),
    analis: cleanRole('analis'),
    darurat: cleanRole('darurat'),
    admin: cleanRole('admin'),
  };
}

export function normalizeSiteConfig(raw: Record<string, unknown> | undefined): SiteConfig {
  if (!raw) return { ...DEFAULT_SITE_CONFIG };
  return {
    brandTitle:
      clampString(raw.brandTitle, SITE_FIELD_LIMITS.brandTitle, DEFAULT_SITE_CONFIG.brandTitle) ||
      DEFAULT_SITE_CONFIG.brandTitle,
    companyName:
      clampString(raw.companyName, SITE_FIELD_LIMITS.companyName, DEFAULT_SITE_CONFIG.companyName) ||
      DEFAULT_SITE_CONFIG.companyName,
    facilityLabel: clampString(
      raw.facilityLabel,
      SITE_FIELD_LIMITS.facilityLabel,
      DEFAULT_SITE_CONFIG.facilityLabel
    ),
    heroKicker: clampString(raw.heroKicker, SITE_FIELD_LIMITS.heroKicker, DEFAULT_SITE_CONFIG.heroKicker),
    heroTitle:
      clampString(raw.heroTitle, SITE_FIELD_LIMITS.heroTitle, DEFAULT_SITE_CONFIG.heroTitle) ||
      DEFAULT_SITE_CONFIG.heroTitle,
    heroSubtitle: clampString(
      raw.heroSubtitle,
      SITE_FIELD_LIMITS.heroSubtitle,
      DEFAULT_SITE_CONFIG.heroSubtitle
    ),
    heroCtaLabel:
      clampString(raw.heroCtaLabel, SITE_FIELD_LIMITS.heroCtaLabel, DEFAULT_SITE_CONFIG.heroCtaLabel) ||
      DEFAULT_SITE_CONFIG.heroCtaLabel,
    heroCaption: clampString(raw.heroCaption, SITE_FIELD_LIMITS.heroCaption, DEFAULT_SITE_CONFIG.heroCaption),
    heroImageUrl: sanitizeImageRef(raw.heroImageUrl, ''),
    approvalImageUrl: sanitizeImageRef(raw.approvalImageUrl, ''),
    auditImageUrl: sanitizeImageRef(raw.auditImageUrl, ''),
    activitiesSectionKicker: clampString(
      raw.activitiesSectionKicker,
      SITE_FIELD_LIMITS.activitiesSectionKicker,
      DEFAULT_SITE_CONFIG.activitiesSectionKicker
    ),
    activitiesSectionTitle: clampString(
      raw.activitiesSectionTitle,
      SITE_FIELD_LIMITS.activitiesSectionTitle,
      DEFAULT_SITE_CONFIG.activitiesSectionTitle
    ),
    activitiesSectionSubtitle: clampString(
      raw.activitiesSectionSubtitle,
      SITE_FIELD_LIMITS.activitiesSectionSubtitle,
      DEFAULT_SITE_CONFIG.activitiesSectionSubtitle
    ),
    visionKicker: clampString(
      raw.visionKicker,
      SITE_FIELD_LIMITS.visionKicker,
      DEFAULT_SITE_CONFIG.visionKicker
    ),
    visionTitle: clampString(
      raw.visionTitle,
      SITE_FIELD_LIMITS.visionTitle,
      DEFAULT_SITE_CONFIG.visionTitle
    ),
    visionSubtitle: clampString(
      raw.visionSubtitle,
      SITE_FIELD_LIMITS.visionSubtitle,
      DEFAULT_SITE_CONFIG.visionSubtitle
    ),
    orgchartKicker: clampString(
      raw.orgchartKicker,
      SITE_FIELD_LIMITS.orgchartKicker,
      DEFAULT_SITE_CONFIG.orgchartKicker
    ),
    achievementsSectionKicker: clampString(
      raw.achievementsSectionKicker,
      SITE_FIELD_LIMITS.achievementsSectionKicker,
      DEFAULT_SITE_CONFIG.achievementsSectionKicker
    ),
    achievementsSectionTitle: clampString(
      raw.achievementsSectionTitle,
      SITE_FIELD_LIMITS.achievementsSectionTitle,
      DEFAULT_SITE_CONFIG.achievementsSectionTitle
    ),
    achievementsSectionSubtitle: clampString(
      raw.achievementsSectionSubtitle,
      SITE_FIELD_LIMITS.achievementsSectionSubtitle,
      DEFAULT_SITE_CONFIG.achievementsSectionSubtitle
    ),
    newsSectionKicker: clampString(
      raw.newsSectionKicker,
      SITE_FIELD_LIMITS.newsSectionKicker,
      DEFAULT_SITE_CONFIG.newsSectionKicker
    ),
    newsSectionTitle: clampString(
      raw.newsSectionTitle,
      SITE_FIELD_LIMITS.newsSectionTitle,
      DEFAULT_SITE_CONFIG.newsSectionTitle
    ),
    newsSectionSubtitle: clampString(
      raw.newsSectionSubtitle,
      SITE_FIELD_LIMITS.newsSectionSubtitle,
      DEFAULT_SITE_CONFIG.newsSectionSubtitle
    ),
    appsSectionKicker: clampString(
      raw.appsSectionKicker,
      SITE_FIELD_LIMITS.appsSectionKicker,
      DEFAULT_SITE_CONFIG.appsSectionKicker
    ),
    appsSectionTitle: clampString(
      raw.appsSectionTitle,
      SITE_FIELD_LIMITS.appsSectionTitle,
      DEFAULT_SITE_CONFIG.appsSectionTitle
    ),
    appsSectionSubtitle: clampString(
      raw.appsSectionSubtitle,
      SITE_FIELD_LIMITS.appsSectionSubtitle,
      DEFAULT_SITE_CONFIG.appsSectionSubtitle
    ),
    publicationsSectionKicker: clampString(
      raw.publicationsSectionKicker,
      SITE_FIELD_LIMITS.publicationsSectionKicker,
      DEFAULT_SITE_CONFIG.publicationsSectionKicker
    ),
    publicationsSectionTitle: clampString(
      raw.publicationsSectionTitle,
      SITE_FIELD_LIMITS.publicationsSectionTitle,
      DEFAULT_SITE_CONFIG.publicationsSectionTitle
    ),
    publicationsSectionSubtitle: clampString(
      raw.publicationsSectionSubtitle,
      SITE_FIELD_LIMITS.publicationsSectionSubtitle,
      DEFAULT_SITE_CONFIG.publicationsSectionSubtitle
    ),
    announcementText: clampString(
      raw.announcementText,
      SITE_FIELD_LIMITS.announcementText,
      DEFAULT_SITE_CONFIG.announcementText
    ),
    announcementEnabled:
      typeof raw.announcementEnabled === 'boolean'
        ? raw.announcementEnabled
        : clampString(raw.announcementText, SITE_FIELD_LIMITS.announcementText, '').length > 0,
    announcementLabel: clampString(
      raw.announcementLabel,
      SITE_FIELD_LIMITS.announcementLabel,
      DEFAULT_SITE_CONFIG.announcementLabel
    ),
    announcementUrl: (() => {
      const rawUrl = clampString(raw.announcementUrl, SITE_FIELD_LIMITS.announcementUrl, '');
      return rawUrl ? safeExternalUrl(rawUrl) || '' : '';
    })(),
    announcementLinkLabel: clampString(
      raw.announcementLinkLabel,
      SITE_FIELD_LIMITS.announcementLinkLabel,
      DEFAULT_SITE_CONFIG.announcementLinkLabel
    ),
    orgchartPeriod: clampString(
      raw.orgchartPeriod,
      SITE_FIELD_LIMITS.orgchartPeriod,
      DEFAULT_SITE_CONFIG.orgchartPeriod
    ),
    orgchartTitle: clampString(
      raw.orgchartTitle,
      SITE_FIELD_LIMITS.orgchartTitle,
      DEFAULT_SITE_CONFIG.orgchartTitle
    ),
    orgchartDescription: clampString(
      raw.orgchartDescription,
      SITE_FIELD_LIMITS.orgchartDescription,
      DEFAULT_SITE_CONFIG.orgchartDescription
    ),
    orgchartImageUrl: sanitizeImageRef(raw.orgchartImageUrl, ''),
    orgchartNote: clampString(
      raw.orgchartNote,
      SITE_FIELD_LIMITS.orgchartNote,
      DEFAULT_SITE_CONFIG.orgchartNote
    ),
    orgchartMembers: sanitizeOrgchartMembers(raw.orgchartMembers),
    approvalPortal: sanitizePortalLink(raw.approvalPortal, DEFAULT_SITE_CONFIG.approvalPortal),
    auditPortal: sanitizePortalLink(raw.auditPortal, DEFAULT_SITE_CONFIG.auditPortal),
    metrics: sanitizeMetrics(raw.metrics, DEFAULT_SITE_CONFIG.metrics),
    governanceTitle: clampString(
      raw.governanceTitle,
      SITE_FIELD_LIMITS.governanceTitle,
      DEFAULT_SITE_CONFIG.governanceTitle
    ),
    governanceBody: clampString(
      raw.governanceBody,
      SITE_FIELD_LIMITS.governanceBody,
      DEFAULT_SITE_CONFIG.governanceBody
    ),
    contactEmail: clampString(
      raw.contactEmail,
      SITE_FIELD_LIMITS.contactEmail,
      DEFAULT_SITE_CONFIG.contactEmail
    ),
    contactAddress: clampString(
      raw.contactAddress,
      SITE_FIELD_LIMITS.contactAddress,
      DEFAULT_SITE_CONFIG.contactAddress
    ),
    footerNote: clampString(raw.footerNote, SITE_FIELD_LIMITS.footerNote, DEFAULT_SITE_CONFIG.footerNote),
    updatedAt: toDateOrNull(raw.updatedAt),
    updatedBy: clampString(raw.updatedBy, 160, DEFAULT_SITE_CONFIG.updatedBy || 'Admin'),
  };
}

export async function fetchSiteConfig(): Promise<{ config: SiteConfig; fromServer: boolean }> {
  try {
    const snap = await getDoc(doc(db, SITE_CONFIG_COLLECTION, SITE_CONFIG_DOC_ID));
    if (!snap.exists()) {
      return { config: { ...DEFAULT_SITE_CONFIG }, fromServer: false };
    }
    return {
      config: normalizeSiteConfig(snap.data() as Record<string, unknown>),
      fromServer: true,
    };
  } catch (error) {
    console.warn('Unable to load landing config from Firestore, using defaults:', error);
    return { config: { ...DEFAULT_SITE_CONFIG }, fromServer: false };
  }
}

export function validatePortalUrlInput(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.length > SITE_FIELD_LIMITS.portalUrl) {
    return `Tautan maksimal ${SITE_FIELD_LIMITS.portalUrl} karakter.`;
  }
  if (!/^https?:\/\/[^\s]+$/i.test(trimmed)) {
    return 'Tautan harus diawali https:// atau http:// tanpa spasi.';
  }
  if (!safeExternalUrl(trimmed)) {
    return 'Format tautan tidak valid.';
  }
  return null;
}

export function validateImageRefInput(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.length > SITE_FIELD_LIMITS.imageUrl) {
    return `URL foto maksimal ${SITE_FIELD_LIMITS.imageUrl} karakter.`;
  }
  if (isMediaRef(trimmed)) return null;
  if (!/^https?:\/\/[^\s]+$/i.test(trimmed) || !safeExternalUrl(trimmed)) {
    return 'Gunakan URL diawali https:// atau http://, atau unggah foto langsung.';
  }
  return null;
}

export async function saveSiteConfig(config: SiteConfig): Promise<SiteConfig> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google admin terlebih dahulu.');
  }

  const approvalUrlErr = validatePortalUrlInput(config.approvalPortal.url);
  if (approvalUrlErr) throw new Error(`Approval Portal: ${approvalUrlErr}`);
  const auditUrlErr = validatePortalUrlInput(config.auditPortal.url);
  if (auditUrlErr) throw new Error(`Audit: ${auditUrlErr}`);

  const heroImgErr = validateImageRefInput(config.heroImageUrl);
  if (heroImgErr) throw new Error(`Foto Utama: ${heroImgErr}`);
  const approvalImgErr = validateImageRefInput(config.approvalImageUrl);
  if (approvalImgErr) throw new Error(`Foto Approval Portal: ${approvalImgErr}`);
  const auditImgErr = validateImageRefInput(config.auditImageUrl);
  if (auditImgErr) throw new Error(`Foto Audit: ${auditImgErr}`);

  const announcementUrlErr = validatePortalUrlInput(config.announcementUrl);
  if (announcementUrlErr) throw new Error(`Tautan Pengumuman: ${announcementUrlErr}`);
  const orgchartImgErr = validateImageRefInput(config.orgchartImageUrl);
  if (orgchartImgErr) throw new Error(`Bagan Orgchart: ${orgchartImgErr}`);

  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const payload = {
    brandTitle: clampString(config.brandTitle, SITE_FIELD_LIMITS.brandTitle, DEFAULT_SITE_CONFIG.brandTitle) || DEFAULT_SITE_CONFIG.brandTitle,
    companyName: clampString(config.companyName, SITE_FIELD_LIMITS.companyName, DEFAULT_SITE_CONFIG.companyName) || DEFAULT_SITE_CONFIG.companyName,
    facilityLabel: clampString(config.facilityLabel, SITE_FIELD_LIMITS.facilityLabel, ''),
    heroKicker: clampString(config.heroKicker, SITE_FIELD_LIMITS.heroKicker, ''),
    heroTitle: clampString(config.heroTitle, SITE_FIELD_LIMITS.heroTitle, DEFAULT_SITE_CONFIG.heroTitle) || DEFAULT_SITE_CONFIG.heroTitle,
    heroSubtitle: clampString(config.heroSubtitle, SITE_FIELD_LIMITS.heroSubtitle, ''),
    heroCtaLabel: clampString(config.heroCtaLabel, SITE_FIELD_LIMITS.heroCtaLabel, DEFAULT_SITE_CONFIG.heroCtaLabel) || DEFAULT_SITE_CONFIG.heroCtaLabel,
    heroCaption: clampString(config.heroCaption, SITE_FIELD_LIMITS.heroCaption, ''),
    heroImageUrl: config.heroImageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
    approvalImageUrl: config.approvalImageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
    auditImageUrl: config.auditImageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
    activitiesSectionKicker: clampString(
      config.activitiesSectionKicker,
      SITE_FIELD_LIMITS.activitiesSectionKicker,
      ''
    ),
    activitiesSectionTitle: clampString(
      config.activitiesSectionTitle,
      SITE_FIELD_LIMITS.activitiesSectionTitle,
      DEFAULT_SITE_CONFIG.activitiesSectionTitle
    ),
    activitiesSectionSubtitle: clampString(
      config.activitiesSectionSubtitle,
      SITE_FIELD_LIMITS.activitiesSectionSubtitle,
      ''
    ),
    visionKicker: clampString(config.visionKicker, SITE_FIELD_LIMITS.visionKicker, ''),
    visionTitle: clampString(
      config.visionTitle,
      SITE_FIELD_LIMITS.visionTitle,
      DEFAULT_SITE_CONFIG.visionTitle
    ),
    visionSubtitle: clampString(config.visionSubtitle, SITE_FIELD_LIMITS.visionSubtitle, ''),
    orgchartKicker: clampString(config.orgchartKicker, SITE_FIELD_LIMITS.orgchartKicker, ''),
    achievementsSectionKicker: clampString(
      config.achievementsSectionKicker,
      SITE_FIELD_LIMITS.achievementsSectionKicker,
      ''
    ),
    achievementsSectionTitle: clampString(
      config.achievementsSectionTitle,
      SITE_FIELD_LIMITS.achievementsSectionTitle,
      DEFAULT_SITE_CONFIG.achievementsSectionTitle
    ),
    achievementsSectionSubtitle: clampString(
      config.achievementsSectionSubtitle,
      SITE_FIELD_LIMITS.achievementsSectionSubtitle,
      ''
    ),
    newsSectionKicker: clampString(
      config.newsSectionKicker,
      SITE_FIELD_LIMITS.newsSectionKicker,
      ''
    ),
    newsSectionTitle: clampString(
      config.newsSectionTitle,
      SITE_FIELD_LIMITS.newsSectionTitle,
      DEFAULT_SITE_CONFIG.newsSectionTitle
    ),
    newsSectionSubtitle: clampString(
      config.newsSectionSubtitle,
      SITE_FIELD_LIMITS.newsSectionSubtitle,
      ''
    ),
    appsSectionKicker: clampString(
      config.appsSectionKicker,
      SITE_FIELD_LIMITS.appsSectionKicker,
      ''
    ),
    appsSectionTitle: clampString(
      config.appsSectionTitle,
      SITE_FIELD_LIMITS.appsSectionTitle,
      DEFAULT_SITE_CONFIG.appsSectionTitle
    ),
    appsSectionSubtitle: clampString(
      config.appsSectionSubtitle,
      SITE_FIELD_LIMITS.appsSectionSubtitle,
      ''
    ),
    publicationsSectionKicker: clampString(
      config.publicationsSectionKicker,
      SITE_FIELD_LIMITS.publicationsSectionKicker,
      ''
    ),
    publicationsSectionTitle: clampString(
      config.publicationsSectionTitle,
      SITE_FIELD_LIMITS.publicationsSectionTitle,
      DEFAULT_SITE_CONFIG.publicationsSectionTitle
    ),
    publicationsSectionSubtitle: clampString(
      config.publicationsSectionSubtitle,
      SITE_FIELD_LIMITS.publicationsSectionSubtitle,
      ''
    ),
    announcementText: clampString(config.announcementText, SITE_FIELD_LIMITS.announcementText, ''),
    announcementEnabled: Boolean(config.announcementEnabled),
    announcementLabel: clampString(config.announcementLabel, SITE_FIELD_LIMITS.announcementLabel, ''),
    announcementUrl: config.announcementUrl.trim().slice(0, SITE_FIELD_LIMITS.announcementUrl),
    announcementLinkLabel: clampString(
      config.announcementLinkLabel,
      SITE_FIELD_LIMITS.announcementLinkLabel,
      ''
    ),
    orgchartPeriod: clampString(config.orgchartPeriod, SITE_FIELD_LIMITS.orgchartPeriod, ''),
    orgchartTitle: clampString(
      config.orgchartTitle,
      SITE_FIELD_LIMITS.orgchartTitle,
      DEFAULT_SITE_CONFIG.orgchartTitle
    ),
    orgchartDescription: clampString(
      config.orgchartDescription,
      SITE_FIELD_LIMITS.orgchartDescription,
      ''
    ),
    orgchartImageUrl: config.orgchartImageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
    orgchartNote: clampString(config.orgchartNote, SITE_FIELD_LIMITS.orgchartNote, ''),
    orgchartMembers: sanitizeOrgchartMembers(config.orgchartMembers),
    approvalPortal: {
      title: clampString(config.approvalPortal.title, SITE_FIELD_LIMITS.portalTitle, 'Approval Portal') || 'Approval Portal',
      description: clampString(config.approvalPortal.description, SITE_FIELD_LIMITS.portalDescription, ''),
      url: config.approvalPortal.url.trim().slice(0, SITE_FIELD_LIMITS.portalUrl),
      buttonLabel: clampString(config.approvalPortal.buttonLabel, SITE_FIELD_LIMITS.portalButtonLabel, 'Buka Approval Portal') || 'Buka Approval Portal',
      openInNewTab: Boolean(config.approvalPortal.openInNewTab),
      enabled: Boolean(config.approvalPortal.enabled),
    },
    auditPortal: {
      title: clampString(config.auditPortal.title, SITE_FIELD_LIMITS.portalTitle, 'Audit') || 'Audit',
      description: clampString(config.auditPortal.description, SITE_FIELD_LIMITS.portalDescription, ''),
      url: config.auditPortal.url.trim().slice(0, SITE_FIELD_LIMITS.portalUrl),
      buttonLabel: clampString(config.auditPortal.buttonLabel, SITE_FIELD_LIMITS.portalButtonLabel, 'Buka Portal Audit') || 'Buka Portal Audit',
      openInNewTab: Boolean(config.auditPortal.openInNewTab),
      enabled: Boolean(config.auditPortal.enabled),
    },
    metrics: config.metrics.slice(0, 4).map((m) => ({
      value: clampString(m.value, SITE_FIELD_LIMITS.metricValue, ''),
      label: clampString(m.label, SITE_FIELD_LIMITS.metricLabel, ''),
    })),
    governanceTitle: clampString(config.governanceTitle, SITE_FIELD_LIMITS.governanceTitle, ''),
    governanceBody: clampString(config.governanceBody, SITE_FIELD_LIMITS.governanceBody, ''),
    contactEmail: clampString(config.contactEmail, SITE_FIELD_LIMITS.contactEmail, ''),
    contactAddress: clampString(config.contactAddress, SITE_FIELD_LIMITS.contactAddress, ''),
    footerNote: clampString(config.footerNote, SITE_FIELD_LIMITS.footerNote, ''),
    updatedAt: serverTimestamp(),
    updatedBy,
  };

  const path = `${SITE_CONFIG_COLLECTION}/${SITE_CONFIG_DOC_ID}`;
  try {
    await setDoc(doc(db, SITE_CONFIG_COLLECTION, SITE_CONFIG_DOC_ID), payload);
    return {
      ...payload,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export type SiteConfigSection = 'orgchart' | 'media' | 'content';

export async function saveSiteConfigSection(
  section: SiteConfigSection,
  draft: SiteConfig,
  baseConfig: SiteConfig
): Promise<SiteConfig> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google admin terlebih dahulu.');
  }

  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const path = `${SITE_CONFIG_COLLECTION}/${SITE_CONFIG_DOC_ID}`;
  const docRef = doc(db, SITE_CONFIG_COLLECTION, SITE_CONFIG_DOC_ID);

  let localPatch: Partial<SiteConfig>;

  if (section === 'orgchart') {
    const orgchartImgErr = validateImageRefInput(draft.orgchartImageUrl);
    if (orgchartImgErr) throw new Error(`Bagan Orgchart: ${orgchartImgErr}`);
    localPatch = {
      orgchartPeriod: clampString(draft.orgchartPeriod, SITE_FIELD_LIMITS.orgchartPeriod, ''),
      orgchartTitle:
        clampString(
          draft.orgchartTitle,
          SITE_FIELD_LIMITS.orgchartTitle,
          DEFAULT_SITE_CONFIG.orgchartTitle
        ) || DEFAULT_SITE_CONFIG.orgchartTitle,
      orgchartDescription: clampString(
        draft.orgchartDescription,
        SITE_FIELD_LIMITS.orgchartDescription,
        ''
      ),
      orgchartImageUrl: draft.orgchartImageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
      orgchartNote: clampString(draft.orgchartNote, SITE_FIELD_LIMITS.orgchartNote, ''),
      orgchartMembers: sanitizeOrgchartMembers(draft.orgchartMembers),
    };
  } else if (section === 'media') {
    const heroImgErr = validateImageRefInput(draft.heroImageUrl);
    if (heroImgErr) throw new Error(`Foto Utama: ${heroImgErr}`);
    localPatch = {
      heroImageUrl: draft.heroImageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
    };
  } else {
    const announcementUrlErr = validatePortalUrlInput(draft.announcementUrl);
    if (announcementUrlErr) throw new Error(`Tautan Pengumuman: ${announcementUrlErr}`);
    if (!draft.brandTitle.trim() || !draft.heroTitle.trim()) {
      throw new Error('Nama Brand dan Judul Utama wajib diisi.');
    }
    localPatch = {
      brandTitle:
        clampString(draft.brandTitle, SITE_FIELD_LIMITS.brandTitle, DEFAULT_SITE_CONFIG.brandTitle) ||
        DEFAULT_SITE_CONFIG.brandTitle,
      companyName:
        clampString(
          draft.companyName,
          SITE_FIELD_LIMITS.companyName,
          DEFAULT_SITE_CONFIG.companyName
        ) || DEFAULT_SITE_CONFIG.companyName,
      facilityLabel: clampString(draft.facilityLabel, SITE_FIELD_LIMITS.facilityLabel, ''),
      heroKicker: clampString(draft.heroKicker, SITE_FIELD_LIMITS.heroKicker, ''),
      heroTitle:
        clampString(draft.heroTitle, SITE_FIELD_LIMITS.heroTitle, DEFAULT_SITE_CONFIG.heroTitle) ||
        DEFAULT_SITE_CONFIG.heroTitle,
      heroSubtitle: clampString(draft.heroSubtitle, SITE_FIELD_LIMITS.heroSubtitle, ''),
      heroCtaLabel:
        clampString(
          draft.heroCtaLabel,
          SITE_FIELD_LIMITS.heroCtaLabel,
          DEFAULT_SITE_CONFIG.heroCtaLabel
        ) || DEFAULT_SITE_CONFIG.heroCtaLabel,
      heroCaption: clampString(draft.heroCaption, SITE_FIELD_LIMITS.heroCaption, ''),
      activitiesSectionKicker: clampString(
        draft.activitiesSectionKicker,
        SITE_FIELD_LIMITS.activitiesSectionKicker,
        ''
      ),
      activitiesSectionTitle: clampString(
        draft.activitiesSectionTitle,
        SITE_FIELD_LIMITS.activitiesSectionTitle,
        DEFAULT_SITE_CONFIG.activitiesSectionTitle
      ),
      activitiesSectionSubtitle: clampString(
        draft.activitiesSectionSubtitle,
        SITE_FIELD_LIMITS.activitiesSectionSubtitle,
        ''
      ),
      visionKicker: clampString(draft.visionKicker, SITE_FIELD_LIMITS.visionKicker, ''),
      visionTitle: clampString(
        draft.visionTitle,
        SITE_FIELD_LIMITS.visionTitle,
        DEFAULT_SITE_CONFIG.visionTitle
      ),
      visionSubtitle: clampString(draft.visionSubtitle, SITE_FIELD_LIMITS.visionSubtitle, ''),
      orgchartKicker: clampString(draft.orgchartKicker, SITE_FIELD_LIMITS.orgchartKicker, ''),
      achievementsSectionKicker: clampString(
        draft.achievementsSectionKicker,
        SITE_FIELD_LIMITS.achievementsSectionKicker,
        ''
      ),
      achievementsSectionTitle: clampString(
        draft.achievementsSectionTitle,
        SITE_FIELD_LIMITS.achievementsSectionTitle,
        DEFAULT_SITE_CONFIG.achievementsSectionTitle
      ),
      achievementsSectionSubtitle: clampString(
        draft.achievementsSectionSubtitle,
        SITE_FIELD_LIMITS.achievementsSectionSubtitle,
        ''
      ),
      newsSectionKicker: clampString(
        draft.newsSectionKicker,
        SITE_FIELD_LIMITS.newsSectionKicker,
        ''
      ),
      newsSectionTitle: clampString(
        draft.newsSectionTitle,
        SITE_FIELD_LIMITS.newsSectionTitle,
        DEFAULT_SITE_CONFIG.newsSectionTitle
      ),
      newsSectionSubtitle: clampString(
        draft.newsSectionSubtitle,
        SITE_FIELD_LIMITS.newsSectionSubtitle,
        ''
      ),
      appsSectionKicker: clampString(
        draft.appsSectionKicker,
        SITE_FIELD_LIMITS.appsSectionKicker,
        ''
      ),
      appsSectionTitle: clampString(
        draft.appsSectionTitle,
        SITE_FIELD_LIMITS.appsSectionTitle,
        DEFAULT_SITE_CONFIG.appsSectionTitle
      ),
      appsSectionSubtitle: clampString(
        draft.appsSectionSubtitle,
        SITE_FIELD_LIMITS.appsSectionSubtitle,
        ''
      ),
      publicationsSectionKicker: clampString(
        draft.publicationsSectionKicker,
        SITE_FIELD_LIMITS.publicationsSectionKicker,
        ''
      ),
      publicationsSectionTitle: clampString(
        draft.publicationsSectionTitle,
        SITE_FIELD_LIMITS.publicationsSectionTitle,
        DEFAULT_SITE_CONFIG.publicationsSectionTitle
      ),
      publicationsSectionSubtitle: clampString(
        draft.publicationsSectionSubtitle,
        SITE_FIELD_LIMITS.publicationsSectionSubtitle,
        ''
      ),
      announcementText: clampString(draft.announcementText, SITE_FIELD_LIMITS.announcementText, ''),
      announcementEnabled: Boolean(draft.announcementEnabled),
      announcementLabel: clampString(draft.announcementLabel, SITE_FIELD_LIMITS.announcementLabel, ''),
      announcementUrl: draft.announcementUrl.trim().slice(0, SITE_FIELD_LIMITS.announcementUrl),
      announcementLinkLabel: clampString(
        draft.announcementLinkLabel,
        SITE_FIELD_LIMITS.announcementLinkLabel,
        ''
      ),
      metrics: draft.metrics.slice(0, 4).map((m) => ({
        value: clampString(m.value, SITE_FIELD_LIMITS.metricValue, ''),
        label: clampString(m.label, SITE_FIELD_LIMITS.metricLabel, ''),
      })),
      governanceTitle: clampString(draft.governanceTitle, SITE_FIELD_LIMITS.governanceTitle, ''),
      governanceBody: clampString(draft.governanceBody, SITE_FIELD_LIMITS.governanceBody, ''),
      contactEmail: clampString(draft.contactEmail, SITE_FIELD_LIMITS.contactEmail, ''),
      contactAddress: clampString(draft.contactAddress, SITE_FIELD_LIMITS.contactAddress, ''),
      footerNote: clampString(draft.footerNote, SITE_FIELD_LIMITS.footerNote, ''),
    };
  }

  try {
    await updateDoc(docRef, {
      ...localPatch,
      updatedAt: serverTimestamp(),
      updatedBy,
    });
    return {
      ...baseConfig,
      ...localPatch,
      updatedAt: new Date(),
      updatedBy,
    };
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === 'not-found') {
      return saveSiteConfig({ ...baseConfig, ...localPatch });
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ------------------------------------------------------------------
// Activity Gallery Slides (/siteActivities/{activityId})
// ------------------------------------------------------------------
function mapActivityDoc(id: string, data: Record<string, unknown>): ActivitySlide {
  return {
    id: clampString(data.id, 128, id) || id,
    title: clampString(data.title, SITE_FIELD_LIMITS.activityTitle, 'Kegiatan'),
    dateLabel: clampString(data.dateLabel, SITE_FIELD_LIMITS.activityDateLabel, ''),
    description: clampString(data.description, SITE_FIELD_LIMITS.activityDescription, ''),
    imageUrl: sanitizeImageRef(data.imageUrl, ''),
    order: typeof data.order === 'number' ? data.order : 0,
    active: data.active !== false,
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    updatedBy: clampString(data.updatedBy, 160, ''),
  };
}

export async function fetchPublicActivities(): Promise<{
  activities: ActivitySlide[];
  fromServer: boolean;
}> {
  try {
    const q = query(
      collection(db, SITE_ACTIVITIES_COLLECTION),
      where('active', '==', true),
      limit(MAX_ACTIVITY_SLIDES)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { activities: DEFAULT_ACTIVITIES.map((a) => ({ ...a })), fromServer: false };
    }
    const items = snap.docs
      .map((d) => mapActivityDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
      .slice(0, MAX_ACTIVITY_SLIDES);
    return { activities: items, fromServer: true };
  } catch (error) {
    console.warn('Unable to load activity slides, using default showcase:', error);
    return { activities: DEFAULT_ACTIVITIES.map((a) => ({ ...a })), fromServer: false };
  }
}

export async function fetchAllActivitiesForAdmin(): Promise<ActivitySlide[]> {
  try {
    const q = query(collection(db, SITE_ACTIVITIES_COLLECTION), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) {
      return [];
    }
    return snap.docs
      .map((d) => mapActivityDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SITE_ACTIVITIES_COLLECTION);
  }
}

export async function saveActivitySlide(
  slide: Omit<ActivitySlide, 'createdAt' | 'updatedAt' | 'updatedBy'> & { isNew?: boolean }
): Promise<ActivitySlide> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk sebagai admin terlebih dahulu.');

  const cleanTitle = clampString(slide.title, SITE_FIELD_LIMITS.activityTitle, '');
  if (!cleanTitle) throw new Error('Judul kegiatan wajib diisi.');

  const imgErr = validateImageRefInput(slide.imageUrl);
  if (imgErr) throw new Error(`Foto kegiatan: ${imgErr}`);

  const cleanId = slide.id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const order = Number.isFinite(slide.order) ? Math.min(1000, Math.max(0, Math.round(slide.order))) : 0;
  const path = `${SITE_ACTIVITIES_COLLECTION}/${cleanId}`;

  try {
    const docRef = doc(db, SITE_ACTIVITIES_COLLECTION, cleanId);
    const existing = slide.isNew ? null : await getDoc(docRef);

    if (existing && existing.exists()) {
      await updateDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        dateLabel: clampString(slide.dateLabel, SITE_FIELD_LIMITS.activityDateLabel, ''),
        description: clampString(slide.description, SITE_FIELD_LIMITS.activityDescription, ''),
        imageUrl: slide.imageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
        order,
        active: Boolean(slide.active),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    } else {
      const currentSnap = await getDocs(
        query(collection(db, SITE_ACTIVITIES_COLLECTION), limit(MAX_ACTIVITY_SLIDES + 1))
      );
      if (currentSnap.size >= MAX_ACTIVITY_SLIDES && !currentSnap.docs.some((d) => d.id === cleanId)) {
        throw new Error(`Maksimal ${MAX_ACTIVITY_SLIDES} foto kegiatan.`);
      }
      await setDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        dateLabel: clampString(slide.dateLabel, SITE_FIELD_LIMITS.activityDateLabel, ''),
        description: clampString(slide.description, SITE_FIELD_LIMITS.activityDescription, ''),
        imageUrl: slide.imageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
        order,
        active: Boolean(slide.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    }

    return {
      id: cleanId,
      title: cleanTitle,
      dateLabel: clampString(slide.dateLabel, SITE_FIELD_LIMITS.activityDateLabel, ''),
      description: clampString(slide.description, SITE_FIELD_LIMITS.activityDescription, ''),
      imageUrl: slide.imageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl),
      order,
      active: Boolean(slide.active),
      updatedAt: new Date(),
      updatedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteActivitySlide(id: string): Promise<void> {
  const path = `${SITE_ACTIVITIES_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, SITE_ACTIVITIES_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultActivitiesToFirestore(): Promise<ActivitySlide[]> {
  const saved: ActivitySlide[] = [];
  for (const item of DEFAULT_ACTIVITIES) {
    const res = await saveActivitySlide({
      id: item.id,
      title: item.title,
      dateLabel: item.dateLabel,
      description: item.description,
      imageUrl: item.imageUrl,
      order: item.order,
      active: item.active,
      isNew: true,
    });
    saved.push(res);
  }
  return saved;
}

// ------------------------------------------------------------------
// Dynamic Internal Applications (/siteApps/{appId})
// ------------------------------------------------------------------
export function buildDefaultAppsFromConfig(config: SiteConfig): SiteAppItem[] {
  return [
    {
      id: 'app-approval-portal',
      title: config.approvalPortal.title || 'Approval Portal',
      category: 'Persetujuan Dokumen',
      description: config.approvalPortal.description,
      url: config.approvalPortal.url,
      buttonLabel: config.approvalPortal.buttonLabel || 'Buka Approval Portal',
      imageUrl: config.approvalImageUrl || '',
      openInNewTab: config.approvalPortal.openInNewTab,
      order: 1,
      active: config.approvalPortal.enabled,
    },
    {
      id: 'app-audit',
      title: config.auditPortal.title || 'Audit',
      category: 'Audit & Kepatuhan',
      description: config.auditPortal.description,
      url: config.auditPortal.url,
      buttonLabel: config.auditPortal.buttonLabel || 'Buka Portal Audit',
      imageUrl: config.auditImageUrl || '',
      openInNewTab: config.auditPortal.openInNewTab,
      order: 2,
      active: config.auditPortal.enabled,
    },
  ];
}

function mapAppDoc(id: string, data: Record<string, unknown>): SiteAppItem {
  const rawUrl = clampString(data.url, SITE_FIELD_LIMITS.portalUrl, '');
  return {
    id: clampString(data.id, 128, id) || id,
    title: clampString(data.title, SITE_FIELD_LIMITS.portalTitle, 'Aplikasi') || 'Aplikasi',
    category: clampString(data.category, SITE_FIELD_LIMITS.appCategory, ''),
    description: clampString(data.description, SITE_FIELD_LIMITS.portalDescription, ''),
    url: rawUrl ? safeExternalUrl(rawUrl) || '' : '',
    buttonLabel: clampString(data.buttonLabel, SITE_FIELD_LIMITS.portalButtonLabel, 'Buka Aplikasi') || 'Buka Aplikasi',
    imageUrl: sanitizeImageRef(data.imageUrl, ''),
    openInNewTab: data.openInNewTab !== false,
    order: typeof data.order === 'number' ? data.order : 0,
    active: data.active !== false,
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    updatedBy: clampString(data.updatedBy, 160, ''),
  };
}

export async function fetchPublicApps(fallbackConfig: SiteConfig): Promise<{
  apps: SiteAppItem[];
  fromServer: boolean;
}> {
  try {
    const q = query(
      collection(db, SITE_APPS_COLLECTION),
      where('active', '==', true),
      limit(MAX_SITE_APPS)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      // Check if admin has explicitly seeded apps and turned them all off vs never seeded
      const fallback = buildDefaultAppsFromConfig(fallbackConfig).filter((item) => item.active);
      return { apps: fallback, fromServer: false };
    }
    const items = snap.docs
      .map((d) => mapAppDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
      .slice(0, MAX_SITE_APPS);
    return { apps: items, fromServer: true };
  } catch (error) {
    console.warn('Unable to load siteApps, using default config portals:', error);
    return {
      apps: buildDefaultAppsFromConfig(fallbackConfig).filter((item) => item.active),
      fromServer: false,
    };
  }
}

export async function fetchAllAppsForAdmin(): Promise<SiteAppItem[]> {
  try {
    const q = query(collection(db, SITE_APPS_COLLECTION), limit(MAX_SITE_APPS + 5));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs
      .map((d) => mapAppDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SITE_APPS_COLLECTION);
  }
}

export async function saveSiteApp(
  app: Omit<SiteAppItem, 'createdAt' | 'updatedAt' | 'updatedBy'> & { isNew?: boolean }
): Promise<SiteAppItem> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk sebagai admin terlebih dahulu.');

  const cleanTitle = clampString(app.title, SITE_FIELD_LIMITS.portalTitle, '');
  if (!cleanTitle) throw new Error('Nama aplikasi wajib diisi.');

  const urlErr = validatePortalUrlInput(app.url);
  if (urlErr) throw new Error(`Tautan aplikasi: ${urlErr}`);

  const imgErr = validateImageRefInput(app.imageUrl);
  if (imgErr) throw new Error(`Foto aplikasi: ${imgErr}`);

  const cleanId = app.id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const order = Number.isFinite(app.order) ? Math.min(1000, Math.max(0, Math.round(app.order))) : 0;
  const cleanCategory = clampString(app.category, SITE_FIELD_LIMITS.appCategory, '');
  const cleanDesc = clampString(app.description, SITE_FIELD_LIMITS.portalDescription, '');
  const cleanUrl = app.url.trim().slice(0, SITE_FIELD_LIMITS.portalUrl);
  const cleanButton = clampString(app.buttonLabel, SITE_FIELD_LIMITS.portalButtonLabel, 'Buka Aplikasi') || 'Buka Aplikasi';
  const cleanImage = app.imageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl);
  const path = `${SITE_APPS_COLLECTION}/${cleanId}`;

  try {
    const docRef = doc(db, SITE_APPS_COLLECTION, cleanId);
    const existing = app.isNew ? null : await getDoc(docRef);

    if (existing && existing.exists()) {
      await updateDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        category: cleanCategory,
        description: cleanDesc,
        url: cleanUrl,
        buttonLabel: cleanButton,
        imageUrl: cleanImage,
        openInNewTab: Boolean(app.openInNewTab),
        order,
        active: Boolean(app.active),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    } else {
      const currentSnap = await getDocs(
        query(collection(db, SITE_APPS_COLLECTION), limit(MAX_SITE_APPS + 1))
      );
      if (currentSnap.size >= MAX_SITE_APPS && !currentSnap.docs.some((d) => d.id === cleanId)) {
        throw new Error(`Maksimal ${MAX_SITE_APPS} aplikasi.`);
      }
      await setDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        category: cleanCategory,
        description: cleanDesc,
        url: cleanUrl,
        buttonLabel: cleanButton,
        imageUrl: cleanImage,
        openInNewTab: Boolean(app.openInNewTab),
        order,
        active: Boolean(app.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    }

    return {
      id: cleanId,
      title: cleanTitle,
      category: cleanCategory,
      description: cleanDesc,
      url: cleanUrl,
      buttonLabel: cleanButton,
      imageUrl: cleanImage,
      openInNewTab: Boolean(app.openInNewTab),
      order,
      active: Boolean(app.active),
      updatedAt: new Date(),
      updatedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSiteApp(id: string): Promise<void> {
  const path = `${SITE_APPS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, SITE_APPS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultAppsFromConfig(config: SiteConfig): Promise<SiteAppItem[]> {
  const defaults = buildDefaultAppsFromConfig(config);
  const saved: SiteAppItem[] = [];
  for (const item of defaults) {
    const res = await saveSiteApp({
      id: item.id,
      title: item.title,
      category: item.category,
      description: item.description,
      url: item.url,
      buttonLabel: item.buttonLabel,
      imageUrl: item.imageUrl,
      openInNewTab: item.openInNewTab,
      order: item.order,
      active: item.active,
      isNew: true,
    });
    saved.push(res);
  }
  return saved;
}

// ------------------------------------------------------------------
// Corporate News (/siteNews/{newsId})
// ------------------------------------------------------------------
function mapNewsDoc(id: string, data: Record<string, unknown>): SiteNewsItem {
  const rawExternal = clampString(data.externalUrl, SITE_FIELD_LIMITS.portalUrl, '');
  return {
    id: clampString(data.id, 128, id) || id,
    title: clampString(data.title, SITE_FIELD_LIMITS.newsTitle, 'Berita') || 'Berita',
    category: clampString(data.category, SITE_FIELD_LIMITS.newsCategory, ''),
    dateLabel: clampString(data.dateLabel, SITE_FIELD_LIMITS.newsDateLabel, ''),
    summary: clampString(data.summary, SITE_FIELD_LIMITS.newsSummary, ''),
    content: clampString(data.content, SITE_FIELD_LIMITS.newsContent, ''),
    imageUrl: sanitizeImageRef(data.imageUrl, ''),
    externalUrl: rawExternal ? safeExternalUrl(rawExternal) || '' : '',
    order: typeof data.order === 'number' ? data.order : 0,
    active: data.active !== false,
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    updatedBy: clampString(data.updatedBy, 160, ''),
  };
}

export async function fetchPublicNews(): Promise<{ news: SiteNewsItem[]; fromServer: boolean }> {
  try {
    const q = query(
      collection(db, SITE_NEWS_COLLECTION),
      where('active', '==', true),
      limit(MAX_SITE_NEWS)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { news: [], fromServer: true };
    }
    const items = snap.docs
      .map((d) => mapNewsDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
      .slice(0, MAX_SITE_NEWS);
    return { news: items, fromServer: true };
  } catch (error) {
    console.warn('Unable to load siteNews:', error);
    return { news: [], fromServer: false };
  }
}

export async function fetchAllNewsForAdmin(): Promise<SiteNewsItem[]> {
  try {
    const q = query(collection(db, SITE_NEWS_COLLECTION), limit(MAX_SITE_NEWS + 5));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs
      .map((d) => mapNewsDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SITE_NEWS_COLLECTION);
  }
}

export async function saveSiteNews(
  item: Omit<SiteNewsItem, 'createdAt' | 'updatedAt' | 'updatedBy'> & { isNew?: boolean }
): Promise<SiteNewsItem> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk sebagai admin terlebih dahulu.');

  const cleanTitle = clampString(item.title, SITE_FIELD_LIMITS.newsTitle, '');
  if (!cleanTitle) throw new Error('Judul berita wajib diisi.');

  const urlErr = validatePortalUrlInput(item.externalUrl);
  if (urlErr) throw new Error(`Tautan sumber berita: ${urlErr}`);

  const imgErr = validateImageRefInput(item.imageUrl);
  if (imgErr) throw new Error(`Foto berita: ${imgErr}`);

  const cleanId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const order = Number.isFinite(item.order) ? Math.min(1000, Math.max(0, Math.round(item.order))) : 0;
  const cleanCategory = clampString(item.category, SITE_FIELD_LIMITS.newsCategory, '');
  const cleanDate = clampString(item.dateLabel, SITE_FIELD_LIMITS.newsDateLabel, '');
  const cleanSummary = clampString(item.summary, SITE_FIELD_LIMITS.newsSummary, '');
  const cleanContent = clampString(item.content, SITE_FIELD_LIMITS.newsContent, '');
  const cleanImage = item.imageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl);
  const cleanExternal = item.externalUrl.trim().slice(0, SITE_FIELD_LIMITS.portalUrl);
  const path = `${SITE_NEWS_COLLECTION}/${cleanId}`;

  try {
    const docRef = doc(db, SITE_NEWS_COLLECTION, cleanId);
    const existing = item.isNew ? null : await getDoc(docRef);

    if (existing && existing.exists()) {
      await updateDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        category: cleanCategory,
        dateLabel: cleanDate,
        summary: cleanSummary,
        content: cleanContent,
        imageUrl: cleanImage,
        externalUrl: cleanExternal,
        order,
        active: Boolean(item.active),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    } else {
      const currentSnap = await getDocs(
        query(collection(db, SITE_NEWS_COLLECTION), limit(MAX_SITE_NEWS + 1))
      );
      if (currentSnap.size >= MAX_SITE_NEWS && !currentSnap.docs.some((d) => d.id === cleanId)) {
        throw new Error(`Maksimal ${MAX_SITE_NEWS} berita.`);
      }
      await setDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        category: cleanCategory,
        dateLabel: cleanDate,
        summary: cleanSummary,
        content: cleanContent,
        imageUrl: cleanImage,
        externalUrl: cleanExternal,
        order,
        active: Boolean(item.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    }

    return {
      id: cleanId,
      title: cleanTitle,
      category: cleanCategory,
      dateLabel: cleanDate,
      summary: cleanSummary,
      content: cleanContent,
      imageUrl: cleanImage,
      externalUrl: cleanExternal,
      order,
      active: Boolean(item.active),
      updatedAt: new Date(),
      updatedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSiteNews(id: string): Promise<void> {
  const path = `${SITE_NEWS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, SITE_NEWS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ------------------------------------------------------------------
// Awards & Achievements (/siteAchievements/{achievementId})
// ------------------------------------------------------------------
function mapAchievementDoc(id: string, data: Record<string, unknown>): SiteAchievementItem {
  return {
    id: clampString(data.id, 128, id) || id,
    title: clampString(data.title, SITE_FIELD_LIMITS.achievementTitle, 'Penghargaan') || 'Penghargaan',
    year: clampString(data.year, SITE_FIELD_LIMITS.achievementYear, ''),
    issuer: clampString(data.issuer, SITE_FIELD_LIMITS.achievementIssuer, ''),
    category: clampString(data.category, SITE_FIELD_LIMITS.achievementCategory, ''),
    description: clampString(data.description, SITE_FIELD_LIMITS.achievementDescription, ''),
    imageUrl: sanitizeImageRef(data.imageUrl, ''),
    order: typeof data.order === 'number' ? data.order : 0,
    active: data.active !== false,
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    updatedBy: clampString(data.updatedBy, 160, ''),
  };
}

export async function fetchPublicAchievements(): Promise<{
  achievements: SiteAchievementItem[];
  fromServer: boolean;
}> {
  try {
    const q = query(
      collection(db, SITE_ACHIEVEMENTS_COLLECTION),
      where('active', '==', true),
      limit(MAX_SITE_ACHIEVEMENTS)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return {
        achievements: DEFAULT_ACHIEVEMENTS.map((item) => ({ ...item })),
        fromServer: false,
      };
    }
    const items = snap.docs
      .map((d) => mapAchievementDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
      .slice(0, MAX_SITE_ACHIEVEMENTS);
    return { achievements: items, fromServer: true };
  } catch (error) {
    console.warn('Unable to load siteAchievements, using defaults:', error);
    return {
      achievements: DEFAULT_ACHIEVEMENTS.map((item) => ({ ...item })),
      fromServer: false,
    };
  }
}

export async function fetchAllAchievementsForAdmin(): Promise<SiteAchievementItem[]> {
  try {
    const q = query(collection(db, SITE_ACHIEVEMENTS_COLLECTION), limit(MAX_SITE_ACHIEVEMENTS + 5));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs
      .map((d) => mapAchievementDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SITE_ACHIEVEMENTS_COLLECTION);
  }
}

export async function saveSiteAchievement(
  item: Omit<SiteAchievementItem, 'createdAt' | 'updatedAt' | 'updatedBy'> & { isNew?: boolean }
): Promise<SiteAchievementItem> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk sebagai admin terlebih dahulu.');

  const cleanTitle = clampString(item.title, SITE_FIELD_LIMITS.achievementTitle, '');
  if (!cleanTitle) throw new Error('Nama penghargaan / pencapaian wajib diisi.');

  const imgErr = validateImageRefInput(item.imageUrl);
  if (imgErr) throw new Error(`Foto penghargaan: ${imgErr}`);

  const cleanId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const order = Number.isFinite(item.order) ? Math.min(1000, Math.max(0, Math.round(item.order))) : 0;
  const cleanYear = clampString(item.year, SITE_FIELD_LIMITS.achievementYear, '');
  const cleanIssuer = clampString(item.issuer, SITE_FIELD_LIMITS.achievementIssuer, '');
  const cleanCategory = clampString(item.category, SITE_FIELD_LIMITS.achievementCategory, '');
  const cleanDesc = clampString(item.description, SITE_FIELD_LIMITS.achievementDescription, '');
  const cleanImage = item.imageUrl.trim().slice(0, SITE_FIELD_LIMITS.imageUrl);
  const path = `${SITE_ACHIEVEMENTS_COLLECTION}/${cleanId}`;

  try {
    const docRef = doc(db, SITE_ACHIEVEMENTS_COLLECTION, cleanId);
    const existing = item.isNew ? null : await getDoc(docRef);

    if (existing && existing.exists()) {
      await updateDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        year: cleanYear,
        issuer: cleanIssuer,
        category: cleanCategory,
        description: cleanDesc,
        imageUrl: cleanImage,
        order,
        active: Boolean(item.active),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    } else {
      const currentSnap = await getDocs(
        query(collection(db, SITE_ACHIEVEMENTS_COLLECTION), limit(MAX_SITE_ACHIEVEMENTS + 1))
      );
      if (currentSnap.size >= MAX_SITE_ACHIEVEMENTS && !currentSnap.docs.some((d) => d.id === cleanId)) {
        throw new Error(`Maksimal ${MAX_SITE_ACHIEVEMENTS} pencapaian.`);
      }
      await setDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        year: cleanYear,
        issuer: cleanIssuer,
        category: cleanCategory,
        description: cleanDesc,
        imageUrl: cleanImage,
        order,
        active: Boolean(item.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    }

    return {
      id: cleanId,
      title: cleanTitle,
      year: cleanYear,
      issuer: cleanIssuer,
      category: cleanCategory,
      description: cleanDesc,
      imageUrl: cleanImage,
      order,
      active: Boolean(item.active),
      updatedAt: new Date(),
      updatedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSiteAchievement(id: string): Promise<void> {
  const path = `${SITE_ACHIEVEMENTS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, SITE_ACHIEVEMENTS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultAchievements(): Promise<SiteAchievementItem[]> {
  const saved: SiteAchievementItem[] = [];
  for (const item of DEFAULT_ACHIEVEMENTS) {
    const res = await saveSiteAchievement({
      id: item.id,
      title: item.title,
      year: item.year,
      issuer: item.issuer,
      category: item.category,
      description: item.description,
      imageUrl: item.imageUrl,
      order: item.order,
      active: item.active,
      isNew: true,
    });
    saved.push(res);
  }
  return saved;
}

// ------------------------------------------------------------------
// Research & Publications (/sitePublications/{publicationId})
// ------------------------------------------------------------------
function mapPublicationDoc(id: string, data: Record<string, unknown>): SitePublicationItem {
  const cleanId = clampString(data.id, 128, id) || id;
  const rawUrl = clampString(data.url, SITE_FIELD_LIMITS.portalUrl, '');
  const defaultMatch = DEFAULT_PUBLICATIONS.find((p) => p.id === cleanId);
  const year =
    typeof data.year === 'string'
      ? clampString(data.year, SITE_FIELD_LIMITS.publicationYear, '')
      : defaultMatch?.year ?? '';
  return {
    id: cleanId,
    title: clampString(data.title, SITE_FIELD_LIMITS.publicationTitle, 'Publikasi') || 'Publikasi',
    year,
    url: rawUrl ? safeExternalUrl(rawUrl) || '' : '',
    order: typeof data.order === 'number' ? data.order : 0,
    active: data.active !== false,
    createdAt: toDateOrNull(data.createdAt),
    updatedAt: toDateOrNull(data.updatedAt),
    updatedBy: clampString(data.updatedBy, 160, ''),
  };
}

export async function fetchPublicPublications(): Promise<{
  publications: SitePublicationItem[];
  fromServer: boolean;
}> {
  try {
    const q = query(
      collection(db, SITE_PUBLICATIONS_COLLECTION),
      where('active', '==', true),
      limit(MAX_SITE_PUBLICATIONS)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return {
        publications: DEFAULT_PUBLICATIONS.map((item) => ({ ...item })),
        fromServer: false,
      };
    }
    const items = snap.docs
      .map((d) => mapPublicationDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
      .slice(0, MAX_SITE_PUBLICATIONS);
    return { publications: items, fromServer: true };
  } catch (error) {
    console.warn('Unable to load sitePublications, using defaults:', error);
    return {
      publications: DEFAULT_PUBLICATIONS.map((item) => ({ ...item })),
      fromServer: false,
    };
  }
}

export async function fetchAllPublicationsForAdmin(): Promise<SitePublicationItem[]> {
  try {
    const q = query(collection(db, SITE_PUBLICATIONS_COLLECTION), limit(MAX_SITE_PUBLICATIONS + 5));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return snap.docs
      .map((d) => mapPublicationDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, SITE_PUBLICATIONS_COLLECTION);
  }
}

export async function saveSitePublication(
  item: Omit<SitePublicationItem, 'createdAt' | 'updatedAt' | 'updatedBy'> & { isNew?: boolean }
): Promise<SitePublicationItem> {
  const user = auth.currentUser;
  if (!user) throw new Error('Silakan masuk sebagai admin terlebih dahulu.');

  const cleanTitle = clampString(item.title, SITE_FIELD_LIMITS.publicationTitle, '');
  if (!cleanTitle) throw new Error('Judul paper wajib diisi.');

  const urlErr = validatePortalUrlInput(item.url);
  if (urlErr) throw new Error(`Tautan paper: ${urlErr}`);

  const cleanId = item.id.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  const updatedBy = (user.email || user.displayName || 'Admin').slice(0, 160);
  const order = Number.isFinite(item.order) ? Math.min(1000, Math.max(0, Math.round(item.order))) : 0;
  const cleanYear = clampString(item.year, SITE_FIELD_LIMITS.publicationYear, '');
  const cleanUrl = item.url.trim().slice(0, SITE_FIELD_LIMITS.portalUrl);
  const path = `${SITE_PUBLICATIONS_COLLECTION}/${cleanId}`;

  try {
    const docRef = doc(db, SITE_PUBLICATIONS_COLLECTION, cleanId);
    const existing = item.isNew ? null : await getDoc(docRef);

    if (existing && existing.exists()) {
      await updateDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        year: cleanYear,
        url: cleanUrl,
        order,
        active: Boolean(item.active),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    } else {
      const currentSnap = await getDocs(
        query(collection(db, SITE_PUBLICATIONS_COLLECTION), limit(MAX_SITE_PUBLICATIONS + 1))
      );
      if (currentSnap.size >= MAX_SITE_PUBLICATIONS && !currentSnap.docs.some((d) => d.id === cleanId)) {
        throw new Error(`Maksimal ${MAX_SITE_PUBLICATIONS} publikasi.`);
      }
      await setDoc(docRef, {
        id: cleanId,
        title: cleanTitle,
        year: cleanYear,
        url: cleanUrl,
        order,
        active: Boolean(item.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedBy,
      });
    }

    return {
      id: cleanId,
      title: cleanTitle,
      year: cleanYear,
      url: cleanUrl,
      order,
      active: Boolean(item.active),
      updatedAt: new Date(),
      updatedBy,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSitePublication(id: string): Promise<void> {
  const path = `${SITE_PUBLICATIONS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, SITE_PUBLICATIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultPublications(): Promise<SitePublicationItem[]> {
  const saved: SitePublicationItem[] = [];
  for (const item of DEFAULT_PUBLICATIONS) {
    const res = await saveSitePublication({
      id: item.id,
      title: item.title,
      year: item.year,
      url: item.url,
      order: item.order,
      active: item.active,
      isNew: true,
    });
    saved.push(res);
  }
  return saved;
}

// ------------------------------------------------------------------
// Admin Authorization & Allowlist (/adminUsers/{emailKey})
// ------------------------------------------------------------------
export async function checkIsAuthorizedAdmin(email?: string | null, emailVerified?: boolean): Promise<{
  isAdmin: boolean;
  isOwner: boolean;
}> {
  if (!email || !emailVerified) {
    return { isAdmin: false, isOwner: false };
  }
  const cleanEmail = normalizeEmail(email);
  if (isOwnerAdminEmail(cleanEmail)) {
    return { isAdmin: true, isOwner: true };
  }
  const key = await hashEmailKey(cleanEmail);
  const path = `${ADMIN_USERS_COLLECTION}/${key}`;
  try {
    const snap = await getDoc(doc(db, ADMIN_USERS_COLLECTION, key));
    if (snap.exists() && snap.data()?.active === true) {
      return { isAdmin: true, isOwner: false };
    }
    return { isAdmin: false, isOwner: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listAdminUsers(): Promise<AdminUserEntry[]> {
  try {
    const q = query(
      collection(db, ADMIN_USERS_COLLECTION),
      where('email', '>', ''),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          email: String(data.email || ''),
          name: String(data.name || ''),
          active: Boolean(data.active),
          addedByUid: String(data.addedByUid || ''),
          addedByName: String(data.addedByName || ''),
          createdAt: toDateOrNull(data.createdAt),
          updatedAt: toDateOrNull(data.updatedAt),
        } satisfies AdminUserEntry;
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ADMIN_USERS_COLLECTION);
  }
}

export async function addAdminUser(email: string, name: string): Promise<AdminUserEntry> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sesi admin tidak ditemukan.');

  const cleanEmail = normalizeEmail(email);
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error('Format email Google tidak valid.');
  }
  if (isOwnerAdminEmail(cleanEmail)) {
    throw new Error('Email tersebut sudah menjadi Admin Utama.');
  }

  const cleanName = name.trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('Nama admin wajib diisi.');
  }

  const id = await hashEmailKey(cleanEmail);
  const path = `${ADMIN_USERS_COLLECTION}/${id}`;
  const addedByName = (user.displayName || user.email || 'Owner Admin').slice(0, 120);

  try {
    await setDoc(doc(db, ADMIN_USERS_COLLECTION, id), {
      id,
      email: cleanEmail,
      name: cleanName,
      active: true,
      addedByUid: user.uid,
      addedByName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      email: cleanEmail,
      name: cleanName,
      active: true,
      addedByUid: user.uid,
      addedByName,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAdminUserStatus(
  entry: AdminUserEntry,
  active: boolean,
  name?: string
): Promise<void> {
  const path = `${ADMIN_USERS_COLLECTION}/${entry.id}`;
  const nextName = (name ?? entry.name).trim().slice(0, 120) || entry.name;
  try {
    await updateDoc(doc(db, ADMIN_USERS_COLLECTION, entry.id), {
      name: nextName,
      active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAdminUser(id: string): Promise<void> {
  const path = `${ADMIN_USERS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, ADMIN_USERS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
