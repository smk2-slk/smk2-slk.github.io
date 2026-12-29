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
}

export interface SiteNewsItem {
  id: string;
  title: string;
  category: string;
  dateLabel: string;
  summary: string;
  content: string;
  imageUrl: string;
  externalUrl: string;
  order: number;
  active: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
  updatedBy?: string;
}

export interface SiteAchievementItem {
  id: string;
  title: string;
  year: string;
  issuer: string;
  category: string;
  description: string;
  imageUrl: string;
  order: number;
  active: boolean;
  createdAt?: Date | null;
  updatedAt?: Date | null;
  updatedBy?: string;
}

export interface OrgchartMembers {
  pjbu: string;
  pjk2: string;
  adhoc: string;
  auditor: string;
  teknisi: string;
  analis: string;
  darurat: string;
  admin: string;
}

export type OrgchartRoleKey = keyof OrgchartMembers;

export const ORGCHART_ROLES: ReadonlyArray<{
  key: OrgchartRoleKey;
  label: string;
  accentClass: string;
}> = [
  { key: 'pjbu', label: 'PJBU', accentClass: 'bg-[#0B1426] text-white border-b-2 border-[#EAB308]' },
  { key: 'pjk2', label: 'PJK2', accentClass: 'bg-[#1E40AF] text-white' },
  { key: 'adhoc', label: 'AD-HOC', accentClass: 'bg-emerald-700 text-white' },
  { key: 'auditor', label: 'AUDITOR SMK2', accentClass: 'bg-amber-700 text-white' },
  { key: 'teknisi', label: 'TEKNISI PENGAWAS K2', accentClass: 'bg-teal-700 text-white' },
  { key: 'analis', label: 'ANALIS K2', accentClass: 'bg-indigo-700 text-white' },
  { key: 'darurat', label: 'TIM TANGGAP DARURAT K2', accentClass: 'bg-[#B91C1C] text-white' },
  { key: 'admin', label: 'ADMINISTRATOR K2', accentClass: 'bg-slate-700 text-white' },
];

export const DEFAULT_ORGCHART_MEMBERS: OrgchartMembers = {
  pjbu: 'IKHLAS MAPPATUNRU\nSUBHAN HASISI',
  pjk2: 'ANTON HIDAYAT\nKARIYANTO DP',
  adhoc: 'MAULANA MUHAMMAD\nNAPOLIN SIREGAR',
  auditor: 'IRHAM F. RAMADHAN\nNANANG KASIM',
  teknisi: 'M. IQBAL SACHJAYA\nDODI PURBA\nNURHUDA SETA KURNIAWAN\nIRFAN ALI',
  analis: 'BAGUS ADI PUTRA\nPUMA MANGGALA VIRGA A.\nLUQMAN HAKIM\nARIE MIFTHAUL RAKMAT\nMACHFUD PRIYO',
  darurat: 'I WAYAN MARIO P. NURYAWAN\nIQBAL NOVIANSYAH\nRIZALDY GUNAWAN\nMATIUS NATA PAKPAHAN\nBAGUS DRAJAT TRIMULYO',
  admin: 'AGAM YUDHI ARIANDA\nFATHUL RIZAL ARIYANTO',
};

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
  activitiesSectionKicker: string;
  activitiesSectionTitle: string;
  activitiesSectionSubtitle: string;
  visionKicker: string;
  visionTitle: string;
  visionSubtitle: string;
  orgchartKicker: string;
  achievementsSectionKicker: string;
  achievementsSectionTitle: string;
  achievementsSectionSubtitle: string;
  newsSectionKicker: string;
  newsSectionTitle: string;
  newsSectionSubtitle: string;
  appsSectionKicker: string;
  appsSectionTitle: string;
  appsSectionSubtitle: string;
  announcementText: string;
  announcementEnabled: boolean;
  announcementLabel: string;
  announcementUrl: string;
  announcementLinkLabel: string;
  orgchartPeriod: string;
  orgchartTitle: string;
  orgchartDescription: string;
  orgchartImageUrl: string;
  orgchartNote: string;
  orgchartMembers: OrgchartMembers;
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

export const MAX_SITE_NEWS = 12;

export const MAX_SITE_ACHIEVEMENTS = 12;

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
  },
];

export const DEFAULT_ACHIEVEMENTS: SiteAchievementItem[] = [
  {
    id: 'ach-subroto-award',
    title: 'Subroto Award',
    year: '',
    issuer: 'Kementerian ESDM',
    category: 'Penghargaan Nasional',
    description:
      'Apresiasi tertinggi sektor Energi dan Sumber Daya Mineral atas komitmen penerapan keselamatan ketenagalistrikan dan keandalan operasi pembangkit.',
    imageUrl: '',
    order: 1,
    active: true,
  },
  {
    id: 'ach-kepatuhan-smk2',
    title: 'Pencapaian Kepatuhan SMK2',
    year: '',
    issuer: 'PT. SKS Listrik Kalimantan',
    category: 'Tata Kelola & Keselamatan',
    description:
      'Komitmen berkelanjutan unit IPP3 Kalteng–1 dalam menjaga standar keselamatan ketenagalistrikan, inspeksi rutin, dan evaluasi audit internal.',
    imageUrl: '',
    order: 2,
    active: true,
  },
];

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
  activitiesSectionKicker: 'Kegiatan Internal',
  activitiesSectionTitle: 'Dokumentasi Kegiatan Internal',
  activitiesSectionSubtitle:
    'Rangkaian kegiatan keselamatan ketenagalistrikan, inspeksi teknis, dan evaluasi kepatuhan yang telah dilaksanakan di unit IPP3 Kalteng–1.',
  visionKicker: 'Kebijakan Resmi',
  visionTitle: 'Visi, Misi & Sasaran MK3/K2LE',
  visionSubtitle:
    'Dokumen kebijakan terintegrasi resmi PT. SKS Listrik Kalimantan yang ditetapkan 01 Januari 2026 dan ditampilkan secara statis dalam mode hanya baca.',
  orgchartKicker: 'Struktur Organisasi',
  achievementsSectionKicker: 'Apresiasi & Penghargaan',
  achievementsSectionTitle: 'Pencapaian & Penghargaan',
  achievementsSectionSubtitle:
    'Rekam jejak penghargaan keselamatan ketenagalistrikan termasuk Subroto Award serta pencapaian lainnya.',
  newsSectionKicker: 'Publikasi & Sosial',
  newsSectionTitle: 'Berita & Publikasi Eksternal',
  newsSectionSubtitle:
    'Liputan media luar, rilis resmi, serta kegiatan sosial dan hubungan eksternal bersama masyarakat maupun instansi terkait.',
  appsSectionKicker: 'Aplikasi Internal',
  appsSectionTitle: 'Aplikasi & Alat Bantu Kerja Karyawan',
  appsSectionSubtitle:
    'Gunakan salah satu aplikasi di bawah untuk membantu operasional dan kepatuhan SMK2 sehari-hari.',
  announcementText: '',
  announcementEnabled: false,
  announcementLabel: 'Info Penting',
  announcementUrl: '',
  announcementLinkLabel: 'Lihat Detail',
  orgchartPeriod: 'Periode 2026–2027',
  orgchartTitle: 'Struktur Organisasi SMK2',
  orgchartDescription:
    'Susunan organisasi pengelola Sistem Manajemen Keselamatan Ketenagalistrikan (SMK2) di lingkungan IPP3 Kalteng–1 PT. SKS Listrik Kalimantan.',
  orgchartImageUrl: '',
  orgchartNote: 'PERMEN ESDM No. 10 Tahun 2021',
  orgchartMembers: { ...DEFAULT_ORGCHART_MEMBERS },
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
  activitiesSectionKicker: 60,
  activitiesSectionTitle: 100,
  activitiesSectionSubtitle: 240,
  visionKicker: 60,
  visionTitle: 120,
  visionSubtitle: 320,
  orgchartKicker: 60,
  achievementsSectionKicker: 60,
  achievementsSectionTitle: 100,
  achievementsSectionSubtitle: 240,
  newsSectionKicker: 60,
  newsSectionTitle: 100,
  newsSectionSubtitle: 240,
  appsSectionKicker: 60,
  appsSectionTitle: 100,
  appsSectionSubtitle: 240,
  activityTitle: 120,
  activityDateLabel: 60,
  activityDescription: 320,
  announcementText: 240,
  announcementLabel: 40,
  announcementUrl: 600,
  announcementLinkLabel: 40,
  orgchartPeriod: 40,
  orgchartTitle: 120,
  orgchartDescription: 320,
  orgchartNote: 120,
  orgchartMemberField: 400,
  appCategory: 48,
  newsTitle: 140,
  newsCategory: 40,
  newsDateLabel: 40,
  newsSummary: 260,
  newsContent: 2000,
  achievementTitle: 140,
  achievementYear: 16,
  achievementIssuer: 120,
  achievementCategory: 60,
  achievementDescription: 400,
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
