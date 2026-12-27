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
  DEFAULT_ACTIVITIES,
  DEFAULT_ACTIVITY_FALLBACK_MAP,
  DEFAULT_SITE_CONFIG,
  isOwnerAdminEmail,
  MAX_ACTIVITY_SLIDES,
  PortalLinkConfig,
  SITE_FIELD_LIMITS,
  SiteConfig,
  SiteMetricConfig,
} from '../types/site';
import { hashEmailKey, isValidEmailAddress, normalizeEmail } from '../utils/emailKey';
import { isMediaRef, safeExternalUrl } from '../utils/safeUrl';

const SITE_CONFIG_COLLECTION = 'siteConfig';
const SITE_CONFIG_DOC_ID = 'landing';
const SITE_ACTIVITIES_COLLECTION = 'siteActivities';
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
    announcementText: clampString(
      raw.announcementText,
      SITE_FIELD_LIMITS.announcementText,
      DEFAULT_SITE_CONFIG.announcementText
    ),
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
    announcementText: clampString(config.announcementText, SITE_FIELD_LIMITS.announcementText, ''),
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
    fallbackAsset: DEFAULT_ACTIVITY_FALLBACK_MAP[id],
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
      fallbackAsset: DEFAULT_ACTIVITY_FALLBACK_MAP[cleanId],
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
