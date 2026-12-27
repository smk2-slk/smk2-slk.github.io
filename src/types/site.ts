import briefingImg from '../assets/images/activity_safety_briefing_1798354597667.jpg';
import inspectionImg from '../assets/images/activity_panel_inspection_1798354597808.jpg';
import auditMeetingImg from '../assets/images/activity_audit_meeting_1798354596091.jpg';
import emergencyDrillImg from '../assets/images/activity_emergency_drill_1798354596221.jpg';

export interface PortalLinkConfig {
  title: string;
  description: string;
  url: string;
  buttonLabel: string;
  openInNewTab: boolean;
  enabled: boolean;
}

export interface SiteMetricConfig {
  value: string;
  label: string;
}

export interface ActivitySlide {
  id: string;
  title: string;
  dateLabel: string;
  description: string;
  imageUrl: string;
  order: number;
  active: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
  updatedBy?: string;
  /** Bundled fallback image used when imageUrl is empty on default slides */
  fallbackAsset?: string;
}

export interface SiteAppItem {
  id: string;
  title: string;
  category: string;
  description: string;
  url: string;
  buttonLabel: string;
  imageUrl: string;
  openInNewTab: boolean;
  order: number;
  active: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
  updatedBy?: string;
  /** Bundled fallback image used when imageUrl is empty on default apps */
  fallbackAsset?: string;
}

export interface SiteConfig {
  brandTitle: string;
  companyName: string;
  facilityLabel: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroCaption: string;
  heroImageUrl: string;
  approvalImageUrl: string;
  auditImageUrl: string;
  activitiesSectionTitle: string;
  activitiesSectionSubtitle: string;
  announcementText: string;
  announcementEnabled: boolean;
  announcementLabel: string;
  announcementUrl: string;
  announcementLinkLabel: string;
  approvalPortal: PortalLinkConfig;
  auditPortal: PortalLinkConfig;
  metrics: SiteMetricConfig[];
  governanceTitle: string;
  governanceBody: string;
  contactEmail: string;
  contactAddress: string;
  footerNote: string;
  updatedAt?: Date | null;
  updatedBy?: string;
}

export interface AdminUserEntry {
  id: string;
  email: string;
  name: string;
  active: boolean;
  addedByUid: string;
  addedByName: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success' | 'critical';
}

export const OWNER_ADMIN_EMAILS = ['smk2.slk@gmail.com', 'miqbalsyachjaya@gmail.com'] as const;

export const MAX_ACTIVITY_SLIDES = 10;

export const MAX_SITE_APPS = 12;

export function isOwnerAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return (OWNER_ADMIN_EMAILS as readonly string[]).includes(clean);
}

export const DEFAULT_ACTIVITIES: ActivitySlide[] = [
  {
    id: 'act-safety-briefing',
    title: 'Safety Briefing & Toolbox Meeting',
    dateLabel: 'Kegiatan Rutin',
    description:
      'Pengarahan keselamatan ketenagalistrikan harian sebelum pelaksanaan pekerjaan di area pembangkit untuk memastikan kesiapan seluruh personel dan kepatuhan APD.',
    imageUrl: '',
    order: 1,
    active: true,
    fallbackAsset: briefingImg,
  },
  {
    id: 'act-panel-inspection',
    title: 'Inspeksi Panel & Peralatan Listrik',
    dateLabel: 'Pemeliharaan Terjadwal',
    description:
      'Pemeriksaan kondisi switchgear, sistem proteksi, dan instrumen kendali di ruang listrik oleh tim teknik secara berkala sesuai standar SMK2.',
    imageUrl: '',
    order: 2,
    active: true,
    fallbackAsset: inspectionImg,
  },
  {
    id: 'act-audit-meeting',
    title: 'Rapat Tinjauan & Evaluasi Audit SMK2',
    dateLabel: 'Evaluasi Kepatuhan',
    description:
      'Pembahasan kelengkapan dokumen, verifikasi temuan, dan tindak lanjut pemenuhan elemen keselamatan bersama jajaran manajemen dan tim audit.',
    imageUrl: '',
    order: 3,
    active: true,
    fallbackAsset: auditMeetingImg,
  },
  {
    id: 'act-emergency-drill',
    title: 'Simulasi Tanggap Darurat Pembangkit',
    dateLabel: 'Kesiapsiagaan Unit',
    description:
      'Latihan koordinasi penanggulangan keadaan darurat dan evakuasi di lingkungan IPP3 Kalteng–1 guna menjaga respons cepat dan keamanan fasilitas.',
    imageUrl: '',
    order: 4,
    active: true,
    fallbackAsset: emergencyDrillImg,
  },
];

export const DEFAULT_ACTIVITY_FALLBACK_MAP: Record<string, string> = Object.fromEntries(
  DEFAULT_ACTIVITIES.map((a) => [a.id, a.fallbackAsset || briefingImg])
);

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandTitle: 'SMK2 Kalteng–1',
  companyName: 'PT. SKS Listrik Kalimantan',
  facilityLabel: 'IPP3 Kalteng-1 · 2 × 100 MW',
  heroKicker: 'Sistem Manajemen Keselamatan Ketenagalistrikan',
  heroTitle: 'Portal Resmi SMK2 PT. SKS Listrik Kalimantan',
  heroSubtitle:
    'Gerbang akses terpadu menuju aplikasi Approval Portal dan Audit sebagai alat bantu kerja karyawan untuk operasional IPP3 Kalteng–1 (2 × 100 MW) selaras standar Kementerian ESDM.',
  heroCtaLabel: 'Akses Aplikasi',
  heroCaption: 'Pembangkit Listrik IPP3 Kalteng–1 · 2 × 100 MW',
  heroImageUrl: '',
  approvalImageUrl: '',
  auditImageUrl: '',
  activitiesSectionTitle: 'Dokumentasi Kegiatan',
  activitiesSectionSubtitle:
    'Rangkaian kegiatan keselamatan ketenagalistrikan, inspeksi teknis, dan evaluasi kepatuhan yang telah dilaksanakan di unit IPP3 Kalteng–1.',
  announcementText: '',
  announcementEnabled: false,
  announcementLabel: 'Info Penting',
  announcementUrl: '',
  announcementLinkLabel: 'Lihat Detail',
  approvalPortal: {
    title: 'Approval Portal',
    description:
      'Aplikasi bantu untuk pengajuan, penelaahan dokumen, revisi bertahap, dan pengesahan persetujuan laporan SMK2 oleh pejabat berwenang.',
    url: '',
    buttonLabel: 'Buka Approval Portal',
    openInNewTab: true,
    enabled: true,
  },
  auditPortal: {
    title: 'Audit',
    description:
      'Akses informasi pelaksanaan audit, pemantauan kesiapan pemenuhan elemen, serta dokumentasi bukti kepatuhan SMK2.',
    url: '',
    buttonLabel: 'Buka Portal Audit',
    openInNewTab: true,
    enabled: true,
  },
  metrics: [
    { value: '2 × 100 MW', label: 'Kapasitas IPP3 Kalteng–1' },
    { value: '97', label: 'Elemen Standar SMK2' },
    { value: '5', label: 'Pilar Ketenagalistrikan' },
    { value: 'ESDM', label: 'Acuan Regulasi Nasional' },
  ],
  governanceTitle: 'Tata Kelola Keselamatan Ketenagalistrikan',
  governanceBody:
    'Portal ini menyatukan pintu masuk resmi ke aplikasi persetujuan dokumen dan platform audit internal PT. SKS Listrik Kalimantan agar seluruh proses pelaporan, evaluasi, dan verifikasi berjalan tertib, terukur, dan mudah diakses oleh pihak terkait.',
  contactEmail: 'smk2.slk@gmail.com',
  contactAddress: 'IPP3 Kalteng–1, Kalimantan Tengah, Indonesia',
  footerNote: '© 2026 PT. SKS Listrik Kalimantan. Seluruh hak cipta dilindungi.',
  updatedAt: null,
  updatedBy: 'Konfigurasi Awal',
};

export const SITE_FIELD_LIMITS = {
  brandTitle: 60,
  companyName: 120,
  facilityLabel: 100,
  heroKicker: 100,
  heroTitle: 140,
  heroSubtitle: 400,
  heroCtaLabel: 48,
  heroCaption: 160,
  imageUrl: 600,
  activitiesSectionTitle: 100,
  activitiesSectionSubtitle: 240,
  activityTitle: 120,
  activityDateLabel: 60,
  activityDescription: 320,
  announcementText: 240,
  announcementLabel: 40,
  announcementUrl: 600,
  announcementLinkLabel: 40,
  appCategory: 48,
  portalTitle: 80,
  portalDescription: 320,
  portalUrl: 600,
  portalButtonLabel: 48,
  metricValue: 24,
  metricLabel: 60,
  governanceTitle: 120,
  governanceBody: 500,
  contactEmail: 160,
  contactAddress: 240,
  footerNote: 200,
} as const;
