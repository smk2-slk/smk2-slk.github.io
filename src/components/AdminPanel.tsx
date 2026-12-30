import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  LogOut,
  Network,
  Newspaper,
  Pencil,
  Plus,
  Save,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  ActivitySlide,
  AdminUserEntry,
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_ACTIVITIES,
  DEFAULT_ORGCHART_MEMBERS,
  DEFAULT_PUBLICATIONS,
  MAX_ACTIVITY_SLIDES,
  MAX_SITE_ACHIEVEMENTS,
  MAX_SITE_APPS,
  MAX_SITE_NEWS,
  MAX_SITE_PUBLICATIONS,
  ORGCHART_ROLES,
  OrgchartRoleKey,
  OWNER_ADMIN_EMAILS,
  SITE_FIELD_LIMITS,
  SiteAchievementItem,
  SiteAppItem,
  SiteConfig,
  SiteNewsItem,
  SitePublicationItem,
} from '../types/site';
import {
  addAdminUser,
  buildDefaultAppsFromConfig,
  deleteActivitySlide,
  deleteSiteAchievement,
  deleteSiteApp,
  deleteSiteNews,
  deleteSitePublication,
  fetchAllAchievementsForAdmin,
  fetchAllActivitiesForAdmin,
  fetchAllAppsForAdmin,
  fetchAllNewsForAdmin,
  fetchAllPublicationsForAdmin,
  listAdminUsers,
  removeAdminUser,
  saveActivitySlide,
  saveSiteAchievement,
  saveSiteApp,
  saveSiteConfigSection,
  saveSiteNews,
  saveSitePublication,
  SiteConfigSection,
  seedDefaultAchievements,
  seedDefaultActivitiesToFirestore,
  seedDefaultAppsFromConfig,
  seedDefaultPublications,
  updateAdminUserStatus,
  validateImageRefInput,
  validatePortalUrlInput,
} from '../services/siteConfigService';
import { deleteSiteMedia, uploadSiteMedia } from '../services/mediaService';
import { safeExternalUrl } from '../utils/safeUrl';
import { ConfirmModal } from './ConfirmModal';
import { ResolvedImage } from './ResolvedImage';
import { OrgchartDiagram } from './OrgchartDiagram';

type AdminTab =
  | 'apps'
  | 'orgchart'
  | 'news'
  | 'achievements'
  | 'publications'
  | 'media'
  | 'content'
  | 'admins';

interface AdminPanelProps {
  currentUser: User;
  isOwner: boolean;
  config: SiteConfig;
  apps: SiteAppItem[];
  activities: ActivitySlide[];
  news: SiteNewsItem[];
  achievements: SiteAchievementItem[];
  publications: SitePublicationItem[];
  onConfigSaved: (next: SiteConfig) => void;
  onAppsChanged: (next: SiteAppItem[]) => void;
  onActivitiesChanged: (next: ActivitySlide[]) => void;
  onNewsChanged: (next: SiteNewsItem[]) => void;
  onAchievementsChanged: (next: SiteAchievementItem[]) => void;
  onPublicationsChanged: (next: SitePublicationItem[]) => void;
  onBackToSite: () => void;
  onSignOut: () => void;
  pushToast: (title: string, message: string, severity: 'info' | 'warning' | 'success' | 'critical') => void;
}

function cloneConfig(src: SiteConfig): SiteConfig {
  return {
    ...src,
    orgchartMembers: { ...DEFAULT_ORGCHART_MEMBERS, ...src.orgchartMembers },
    approvalPortal: { ...src.approvalPortal },
    auditPortal: { ...src.auditPortal },
    metrics: src.metrics.map((m) => ({ ...m })),
  };
}

function formatUpdatedDate(date?: Date | null): string {
  if (!date) return 'Belum pernah disimpan ke server';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

interface ImageSlotEditorProps {
  label: string;
  helperText: string;
  value: string;
  mediaSlotId: string;
  onChange: (nextRef: string) => void;
  pushToast: AdminPanelProps['pushToast'];
}

const ImageSlotEditor: React.FC<ImageSlotEditorProps> = ({
  label,
  helperText,
  value,
  mediaSlotId,
  onChange,
  pushToast,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const urlErr = useMemo(() => validateImageRefInput(value), [value]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const { ref } = await uploadSiteMedia(mediaSlotId, file);
      onChange(ref);
      pushToast(
        'Foto berhasil diunggah',
        'Klik Simpan Foto & Judul untuk menerapkan foto ke halaman depan.',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
      setError(msg);
      pushToast('Gagal mengunggah foto', msg, 'critical');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
      <div className="aspect-[16/9] w-full bg-slate-200 overflow-hidden relative">
        <ResolvedImage
          imageRef={value}
          alt={label}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <h3 className="text-sm font-bold text-[#0B1426]">{label}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{helperText}</p>
        </div>

        <input
          type="text"
          value={value}
          maxLength={SITE_FIELD_LIMITS.imageUrl}
          onChange={(e) => {
            setError(null);
            onChange(e.target.value);
          }}
          placeholder="https://... atau unggah foto"
          className={`w-full h-9 px-3 text-xs font-mono bg-white border rounded-lg ${
            urlErr ? 'border-red-400' : 'border-slate-300 focus:border-[#0B1426]'
          }`}
        />

        {(error || urlErr) && <p className="text-xs text-[#C8102E]">{error || urlErr}</p>}

        <div className="flex items-center gap-2 mt-auto pt-1">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{uploading ? 'Mengunggah...' : 'Unggah Foto'}</span>
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              Foto Bawaan
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const AdminPanel: React.FC<AdminPanelProps> = ({
  currentUser,
  isOwner,
  config,
  apps,
  activities,
  news,
  achievements,
  publications,
  onConfigSaved,
  onAppsChanged,
  onActivitiesChanged,
  onNewsChanged,
  onAchievementsChanged,
  onPublicationsChanged,
  onBackToSite,
  onSignOut,
  pushToast,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('apps');
  const [draft, setDraft] = useState<SiteConfig>(() => cloneConfig(config));
  const [savingSection, setSavingSection] = useState<SiteConfigSection | null>(null);
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<SiteConfigSection, string>>>({});
  const lastSavedSectionRef = useRef<SiteConfigSection | null>(null);

  // Dynamic applications admin state
  const [adminApps, setAdminApps] = useState<SiteAppItem[]>(apps);
  const [appsSeeded, setAppsSeeded] = useState(false);
  const [loadingApps, setLoadingApps] = useState(false);
  const [seedingApps, setSeedingApps] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);

  const [appFormOpen, setAppFormOpen] = useState(false);
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [appTitle, setAppTitle] = useState('');
  const [appCategory, setAppCategory] = useState('');
  const [appDesc, setAppDesc] = useState('');
  const [appUrl, setAppUrl] = useState('');
  const [appButtonLabel, setAppButtonLabel] = useState('Buka Aplikasi');
  const [appImageUrl, setAppImageUrl] = useState('');
  const [appOrder, setAppOrder] = useState(1);
  const [appOpenInNewTab, setAppOpenInNewTab] = useState(true);
  const [appActive, setAppActive] = useState(true);
  const [appSaving, setAppSaving] = useState(false);
  const [deleteAppTarget, setDeleteAppTarget] = useState<SiteAppItem | null>(null);
  const [deletingApp, setDeletingApp] = useState(false);

  // Activity gallery admin state
  const [adminActivities, setAdminActivities] = useState<ActivitySlide[]>(activities);
  const [activitiesSeeded, setActivitiesSeeded] = useState(false);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [seedingActivities, setSeedingActivities] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);

  const [activityFormOpen, setActivityFormOpen] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [actTitle, setActTitle] = useState('');
  const [actDateLabel, setActDateLabel] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actImageUrl, setActImageUrl] = useState('');
  const [actOrder, setActOrder] = useState(1);
  const [actActive, setActActive] = useState(true);
  const [actUploading, setActUploading] = useState(false);
  const [actSaving, setActSaving] = useState(false);
  const actFileInputRef = useRef<HTMLInputElement | null>(null);
  const [deleteActTarget, setDeleteActTarget] = useState<ActivitySlide | null>(null);
  const [deletingAct, setDeletingAct] = useState(false);

  // Corporate News admin state
  const [adminNews, setAdminNews] = useState<SiteNewsItem[]>(news);
  const [loadingNews, setLoadingNews] = useState(false);
  const [newsError, setNewsError] = useState<string | null>(null);
  const [newsFormOpen, setNewsFormOpen] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState('');
  const [newsDateLabel, setNewsDateLabel] = useState('');
  const [newsSummary, setNewsSummary] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsExternalUrl, setNewsExternalUrl] = useState('');
  const [newsImageUrl, setNewsImageUrl] = useState('');
  const [newsOrder, setNewsOrder] = useState(1);
  const [newsActive, setNewsActive] = useState(true);
  const [newsUploading, setNewsUploading] = useState(false);
  const [newsSaving, setNewsSaving] = useState(false);
  const newsFileInputRef = useRef<HTMLInputElement | null>(null);
  const [deleteNewsTarget, setDeleteNewsTarget] = useState<SiteNewsItem | null>(null);
  const [deletingNews, setDeletingNews] = useState(false);

  // Achievements admin state
  const [adminAchievements, setAdminAchievements] = useState<SiteAchievementItem[]>(achievements);
  const [achievementsSeeded, setAchievementsSeeded] = useState(false);
  const [loadingAchievements, setLoadingAchievements] = useState(false);
  const [seedingAchievements, setSeedingAchievements] = useState(false);
  const [achievementError, setAchievementError] = useState<string | null>(null);
  const [achFormOpen, setAchFormOpen] = useState(false);
  const [editingAchId, setEditingAchId] = useState<string | null>(null);
  const [achTitle, setAchTitle] = useState('');
  const [achYear, setAchYear] = useState('');
  const [achIssuer, setAchIssuer] = useState('');
  const [achCategory, setAchCategory] = useState('');
  const [achDesc, setAchDesc] = useState('');
  const [achImageUrl, setAchImageUrl] = useState('');
  const [achOrder, setAchOrder] = useState(1);
  const [achActive, setAchActive] = useState(true);
  const [achUploading, setAchUploading] = useState(false);
  const [achSaving, setAchSaving] = useState(false);
  const achFileInputRef = useRef<HTMLInputElement | null>(null);
  const [deleteAchTarget, setDeleteAchTarget] = useState<SiteAchievementItem | null>(null);
  const [deletingAch, setDeletingAch] = useState(false);

  // Research & Publications admin state
  const [adminPublications, setAdminPublications] = useState<SitePublicationItem[]>(publications);
  const [publicationsSeeded, setPublicationsSeeded] = useState(false);
  const [loadingPublications, setLoadingPublications] = useState(false);
  const [seedingPublications, setSeedingPublications] = useState(false);
  const [publicationError, setPublicationError] = useState<string | null>(null);
  const [pubFormOpen, setPubFormOpen] = useState(false);
  const [editingPubId, setEditingPubId] = useState<string | null>(null);
  const [pubTitle, setPubTitle] = useState('');
  const [pubYear, setPubYear] = useState('');
  const [pubUrl, setPubUrl] = useState('');
  const [pubOrder, setPubOrder] = useState(1);
  const [pubActive, setPubActive] = useState(true);
  const [pubSaving, setPubSaving] = useState(false);
  const [deletePubTarget, setDeletePubTarget] = useState<SitePublicationItem | null>(null);
  const [deletingPub, setDeletingPub] = useState(false);

  // Admin list management (Owner only)
  const [adminUsers, setAdminUsers] = useState<AdminUserEntry[]>([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [adminActionError, setAdminActionError] = useState<string | null>(null);
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [deleteAdminTarget, setDeleteAdminTarget] = useState<AdminUserEntry | null>(null);
  const [deletingAdmin, setDeletingAdmin] = useState(false);

  useEffect(() => {
    const savedSec = lastSavedSectionRef.current;
    lastSavedSectionRef.current = null;
    if (!savedSec) {
      setDraft(cloneConfig(config));
      return;
    }
    setDraft((prev) => {
      if (savedSec === 'orgchart') {
        return {
          ...prev,
          orgchartPeriod: config.orgchartPeriod,
          orgchartTitle: config.orgchartTitle,
          orgchartDescription: config.orgchartDescription,
          orgchartImageUrl: config.orgchartImageUrl,
          orgchartNote: config.orgchartNote,
          orgchartMembers: { ...config.orgchartMembers },
          updatedAt: config.updatedAt,
          updatedBy: config.updatedBy,
        };
      }
      if (savedSec === 'media') {
        return {
          ...prev,
          heroImageUrl: config.heroImageUrl,
          updatedAt: config.updatedAt,
          updatedBy: config.updatedBy,
        };
      }
      return {
        ...prev,
        brandTitle: config.brandTitle,
        companyName: config.companyName,
        facilityLabel: config.facilityLabel,
        heroKicker: config.heroKicker,
        heroTitle: config.heroTitle,
        heroSubtitle: config.heroSubtitle,
        heroCtaLabel: config.heroCtaLabel,
        heroCaption: config.heroCaption,
        activitiesSectionKicker: config.activitiesSectionKicker,
        activitiesSectionTitle: config.activitiesSectionTitle,
        activitiesSectionSubtitle: config.activitiesSectionSubtitle,
        visionKicker: config.visionKicker,
        visionTitle: config.visionTitle,
        visionSubtitle: config.visionSubtitle,
        orgchartKicker: config.orgchartKicker,
        achievementsSectionKicker: config.achievementsSectionKicker,
        achievementsSectionTitle: config.achievementsSectionTitle,
        achievementsSectionSubtitle: config.achievementsSectionSubtitle,
        newsSectionKicker: config.newsSectionKicker,
        newsSectionTitle: config.newsSectionTitle,
        newsSectionSubtitle: config.newsSectionSubtitle,
        appsSectionKicker: config.appsSectionKicker,
        appsSectionTitle: config.appsSectionTitle,
        appsSectionSubtitle: config.appsSectionSubtitle,
        publicationsSectionKicker: config.publicationsSectionKicker,
        publicationsSectionTitle: config.publicationsSectionTitle,
        publicationsSectionSubtitle: config.publicationsSectionSubtitle,
        announcementText: config.announcementText,
        announcementEnabled: config.announcementEnabled,
        announcementLabel: config.announcementLabel,
        announcementUrl: config.announcementUrl,
        announcementLinkLabel: config.announcementLinkLabel,
        metrics: config.metrics.map((m) => ({ ...m })),
        governanceTitle: config.governanceTitle,
        governanceBody: config.governanceBody,
        contactEmail: config.contactEmail,
        contactAddress: config.contactAddress,
        footerNote: config.footerNote,
        updatedAt: config.updatedAt,
        updatedBy: config.updatedBy,
      };
    });
  }, [config]);

  useEffect(() => {
    if (activeTab !== 'apps') return;
    let active = true;
    setLoadingApps(true);
    setAppError(null);
    fetchAllAppsForAdmin()
      .then((rows) => {
        if (!active) return;
        if (rows.length > 0) {
          setAdminApps(rows);
          setAppsSeeded(true);
        } else {
          setAdminApps(buildDefaultAppsFromConfig(config));
          setAppsSeeded(false);
        }
      })
      .catch(() => {
        if (active) setAppError('Gagal memuat daftar aplikasi dari server.');
      })
      .finally(() => {
        if (active) setLoadingApps(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, config]);

  useEffect(() => {
    if (activeTab !== 'media') return;
    let active = true;
    setLoadingActivities(true);
    setActivityError(null);
    fetchAllActivitiesForAdmin()
      .then((rows) => {
        if (!active) return;
        if (rows.length > 0) {
          setAdminActivities(rows);
          setActivitiesSeeded(true);
        } else {
          setAdminActivities(DEFAULT_ACTIVITIES.map((a) => ({ ...a })));
          setActivitiesSeeded(false);
        }
      })
      .catch(() => {
        if (active) setActivityError('Gagal memuat daftar kegiatan dari server.');
      })
      .finally(() => {
        if (active) setLoadingActivities(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'news') return;
    let active = true;
    setLoadingNews(true);
    setNewsError(null);
    fetchAllNewsForAdmin()
      .then((rows) => {
        if (!active) return;
        setAdminNews(rows);
      })
      .catch(() => {
        if (active) setNewsError('Gagal memuat daftar berita dari server.');
      })
      .finally(() => {
        if (active) setLoadingNews(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'achievements') return;
    let active = true;
    setLoadingAchievements(true);
    setAchievementError(null);
    fetchAllAchievementsForAdmin()
      .then((rows) => {
        if (!active) return;
        if (rows.length > 0) {
          setAdminAchievements(rows);
          setAchievementsSeeded(true);
        } else {
          setAdminAchievements(DEFAULT_ACHIEVEMENTS.map((item) => ({ ...item })));
          setAchievementsSeeded(false);
        }
      })
      .catch(() => {
        if (active) setAchievementError('Gagal memuat daftar pencapaian dari server.');
      })
      .finally(() => {
        if (active) setLoadingAchievements(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'publications') return;
    let active = true;
    setLoadingPublications(true);
    setPublicationError(null);
    fetchAllPublicationsForAdmin()
      .then((rows) => {
        if (!active) return;
        if (rows.length > 0) {
          setAdminPublications(rows);
          setPublicationsSeeded(true);
        } else {
          setAdminPublications(DEFAULT_PUBLICATIONS.map((item) => ({ ...item })));
          setPublicationsSeeded(false);
        }
      })
      .catch(() => {
        if (active) setPublicationError('Gagal memuat daftar publikasi dari server.');
      })
      .finally(() => {
        if (active) setLoadingPublications(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    if (!isOwner || activeTab !== 'admins') return;
    let active = true;
    setLoadingAdmins(true);
    listAdminUsers()
      .then((rows) => {
        if (active) setAdminUsers(rows);
      })
      .catch(() => {
        if (active) setAdminActionError('Gagal memuat daftar admin tambahan.');
      })
      .finally(() => {
        if (active) setLoadingAdmins(false);
      });
    return () => {
      active = false;
    };
  }, [isOwner, activeTab]);

  const announcementUrlError = useMemo(
    () => validatePortalUrlInput(draft.announcementUrl),
    [draft.announcementUrl]
  );
  const heroImgError = useMemo(() => validateImageRefInput(draft.heroImageUrl), [draft.heroImageUrl]);
  const orgchartImgError = useMemo(
    () => validateImageRefInput(draft.orgchartImageUrl),
    [draft.orgchartImageUrl]
  );

  const isOrgchartDirty = useMemo(() => {
    const pick = (c: SiteConfig) =>
      JSON.stringify({
        orgchartPeriod: c.orgchartPeriod,
        orgchartTitle: c.orgchartTitle,
        orgchartDescription: c.orgchartDescription,
        orgchartImageUrl: c.orgchartImageUrl,
        orgchartNote: c.orgchartNote,
        orgchartMembers: c.orgchartMembers,
      });
    return pick(draft) !== pick(config);
  }, [draft, config]);

  const isMediaDirty = useMemo(() => {
    const pick = (c: SiteConfig) =>
      JSON.stringify({
        heroImageUrl: c.heroImageUrl,
      });
    return pick(draft) !== pick(config);
  }, [draft, config]);

  const isContentDirty = useMemo(() => {
    const pick = (c: SiteConfig) =>
      JSON.stringify({
        brandTitle: c.brandTitle,
        companyName: c.companyName,
        facilityLabel: c.facilityLabel,
        heroKicker: c.heroKicker,
        heroTitle: c.heroTitle,
        heroSubtitle: c.heroSubtitle,
        heroCtaLabel: c.heroCtaLabel,
        heroCaption: c.heroCaption,
        activitiesSectionKicker: c.activitiesSectionKicker,
        activitiesSectionTitle: c.activitiesSectionTitle,
        activitiesSectionSubtitle: c.activitiesSectionSubtitle,
        visionKicker: c.visionKicker,
        visionTitle: c.visionTitle,
        visionSubtitle: c.visionSubtitle,
        orgchartKicker: c.orgchartKicker,
        achievementsSectionKicker: c.achievementsSectionKicker,
        achievementsSectionTitle: c.achievementsSectionTitle,
        achievementsSectionSubtitle: c.achievementsSectionSubtitle,
        newsSectionKicker: c.newsSectionKicker,
        newsSectionTitle: c.newsSectionTitle,
        newsSectionSubtitle: c.newsSectionSubtitle,
        appsSectionKicker: c.appsSectionKicker,
        appsSectionTitle: c.appsSectionTitle,
        appsSectionSubtitle: c.appsSectionSubtitle,
        publicationsSectionKicker: c.publicationsSectionKicker,
        publicationsSectionTitle: c.publicationsSectionTitle,
        publicationsSectionSubtitle: c.publicationsSectionSubtitle,
        announcementText: c.announcementText,
        announcementEnabled: c.announcementEnabled,
        announcementLabel: c.announcementLabel,
        announcementUrl: c.announcementUrl,
        announcementLinkLabel: c.announcementLinkLabel,
        metrics: c.metrics,
        governanceTitle: c.governanceTitle,
        governanceBody: c.governanceBody,
        contactEmail: c.contactEmail,
        contactAddress: c.contactAddress,
        footerNote: c.footerNote,
      });
    return pick(draft) !== pick(config);
  }, [draft, config]);

  const activeTabIsDirty =
    (activeTab === 'orgchart' && isOrgchartDirty) ||
    (activeTab === 'media' && isMediaDirty) ||
    (activeTab === 'content' && isContentDirty);

  const syncPublicApps = (allRows: SiteAppItem[]) => {
    const visible = allRows
      .filter((item) => item.active)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    onAppsChanged(visible);
  };

  const syncPublicActivities = (allRows: ActivitySlide[]) => {
    const visible = allRows
      .filter((item) => item.active)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    onActivitiesChanged(visible);
  };

  const syncPublicNews = (allRows: SiteNewsItem[]) => {
    const visible = allRows
      .filter((item) => item.active)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    onNewsChanged(visible);
  };

  const syncPublicAchievements = (allRows: SiteAchievementItem[]) => {
    const visible = allRows
      .filter((item) => item.active)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    onAchievementsChanged(visible);
  };

  const syncPublicPublications = (allRows: SitePublicationItem[]) => {
    const visible = allRows
      .filter((item) => item.active)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
    onPublicationsChanged(visible);
  };

  const clearSectionError = (section: SiteConfigSection) => {
    setSectionErrors((prev) => {
      if (!prev[section]) return prev;
      const next = { ...prev };
      delete next[section];
      return next;
    });
  };

  const handleSaveSection = async (section: SiteConfigSection) => {
    clearSectionError(section);

    if (section === 'orgchart' && orgchartImgError) {
      setSectionErrors((prev) => ({ ...prev, orgchart: `Orgchart: ${orgchartImgError}` }));
      return;
    }
    if (section === 'media' && heroImgError) {
      setSectionErrors((prev) => ({ ...prev, media: heroImgError }));
      return;
    }
    if (section === 'content') {
      if (announcementUrlError) {
        setSectionErrors((prev) => ({
          ...prev,
          content: `Pengumuman / Agenda: ${announcementUrlError}`,
        }));
        return;
      }
      if (!draft.brandTitle.trim() || !draft.heroTitle.trim()) {
        setSectionErrors((prev) => ({
          ...prev,
          content: 'Nama Brand dan Judul Utama wajib diisi.',
        }));
        return;
      }
    }

    const sectionSuccessCopy: Record<SiteConfigSection, { title: string; body: string }> = {
      orgchart: {
        title: 'Orgchart tersimpan',
        body: 'Perubahan struktur organisasi dan daftar nama langsung aktif pada halaman depan.',
      },
      media: {
        title: 'Foto & judul tersimpan',
        body: 'Perubahan foto hero dan judul bagian galeri langsung aktif pada halaman depan.',
      },
      content: {
        title: 'Konten website tersimpan',
        body: 'Perubahan identitas, pengumuman, profil, dan kontak langsung aktif pada halaman depan.',
      },
    };

    setSavingSection(section);
    try {
      const saved = await saveSiteConfigSection(section, draft, config);
      lastSavedSectionRef.current = section;
      onConfigSaved(saved);
      const copy = sectionSuccessCopy[section];
      pushToast(copy.title, copy.body, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan perubahan.';
      setSectionErrors((prev) => ({ ...prev, [section]: msg }));
      pushToast('Gagal menyimpan', 'Periksa kembali data yang dimasukkan lalu coba lagi.', 'critical');
    } finally {
      setSavingSection(null);
    }
  };

  // Dynamic app helpers
  const handleSeedDefaultApps = async () => {
    setSeedingApps(true);
    setAppError(null);
    try {
      const saved = await seedDefaultAppsFromConfig(config);
      setAdminApps(saved);
      setAppsSeeded(true);
      syncPublicApps(saved);
      pushToast('Daftar aplikasi diaktifkan', 'Aplikasi bawaan siap diubah, diurutkan, atau ditambah.', 'success');
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Gagal mengaktifkan daftar aplikasi.');
    } finally {
      setSeedingApps(false);
    }
  };

  const openAddAppForm = () => {
    if (adminApps.length >= MAX_SITE_APPS) {
      setAppError(`Maksimal ${MAX_SITE_APPS} aplikasi. Hapus salah satu aplikasi terlebih dahulu.`);
      return;
    }
    const nextOrder = adminApps.length > 0 ? Math.max(...adminApps.map((a) => a.order)) + 1 : 1;
    setEditingAppId(null);
    setAppTitle('');
    setAppCategory('Operasional');
    setAppDesc('');
    setAppUrl('');
    setAppButtonLabel('Buka Aplikasi');
    setAppImageUrl('');
    setAppOrder(nextOrder);
    setAppOpenInNewTab(true);
    setAppActive(true);
    setAppError(null);
    setAppFormOpen(true);
  };

  const openEditAppForm = (item: SiteAppItem) => {
    setEditingAppId(item.id);
    setAppTitle(item.title);
    setAppCategory(item.category);
    setAppDesc(item.description);
    setAppUrl(item.url);
    setAppButtonLabel(item.buttonLabel || 'Buka Aplikasi');
    setAppImageUrl(item.imageUrl);
    setAppOrder(item.order);
    setAppOpenInNewTab(item.openInNewTab);
    setAppActive(item.active);
    setAppError(null);
    setAppFormOpen(true);
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppError(null);
    if (!appTitle.trim()) {
      setAppError('Nama aplikasi wajib diisi.');
      return;
    }
    const urlErr = validatePortalUrlInput(appUrl);
    if (urlErr) {
      setAppError(urlErr);
      return;
    }
    const imgErr = validateImageRefInput(appImageUrl);
    if (imgErr) {
      setAppError(imgErr);
      return;
    }
    if (!editingAppId && adminApps.length >= MAX_SITE_APPS) {
      setAppError(`Maksimal ${MAX_SITE_APPS} aplikasi.`);
      return;
    }

    setAppSaving(true);
    try {
      let baseList = adminApps;
      if (!appsSeeded) {
        baseList = await seedDefaultAppsFromConfig(config);
        setAppsSeeded(true);
      }
      const id = editingAppId || `app-${Date.now()}`;
      const saved = await saveSiteApp({
        id,
        title: appTitle,
        category: appCategory,
        description: appDesc,
        url: appUrl,
        buttonLabel: appButtonLabel || 'Buka Aplikasi',
        imageUrl: appImageUrl,
        openInNewTab: appOpenInNewTab,
        order: appOrder,
        active: appActive,
        isNew: !editingAppId,
      });
      const nextList = [
        ...baseList.filter((item) => item.id !== saved.id),
        saved,
      ].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminApps(nextList);
      syncPublicApps(nextList);
      setAppFormOpen(false);
      pushToast(
        editingAppId ? 'Aplikasi diperbarui' : 'Aplikasi ditambahkan',
        'Perubahan daftar aplikasi langsung aktif pada landing page.',
        'success'
      );
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Gagal menyimpan aplikasi.');
    } finally {
      setAppSaving(false);
    }
  };

  const handleMoveApp = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= adminApps.length) return;
    setAppError(null);
    try {
      let current = [...adminApps];
      if (!appsSeeded) {
        current = await seedDefaultAppsFromConfig(config);
        setAppsSeeded(true);
      }
      const swapped = [...current];
      const temp = swapped[index];
      swapped[index] = swapped[targetIdx];
      swapped[targetIdx] = temp;

      const updated: SiteAppItem[] = [];
      for (let i = 0; i < swapped.length; i += 1) {
        const saved = await saveSiteApp({ ...swapped[i], order: i + 1 });
        updated.push(saved);
      }
      setAdminApps(updated);
      syncPublicApps(updated);
      pushToast('Urutan diperbarui', 'Urutan kartu aplikasi telah disimpan.', 'info');
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Gagal mengubah urutan aplikasi.');
    }
  };

  const handleToggleAppActive = async (item: SiteAppItem) => {
    setAppError(null);
    try {
      let baseList = adminApps;
      if (!appsSeeded) {
        baseList = await seedDefaultAppsFromConfig(config);
        setAppsSeeded(true);
      }
      const saved = await saveSiteApp({ ...item, active: !item.active });
      const nextList = baseList
        .map((row) => (row.id === saved.id ? saved : row))
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminApps(nextList);
      syncPublicApps(nextList);
      pushToast(saved.active ? 'Aplikasi ditampilkan' : 'Aplikasi disembunyikan', saved.title, 'info');
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Gagal memperbarui status aplikasi.');
    }
  };

  const handleConfirmDeleteApp = async () => {
    if (!deleteAppTarget) return;
    setDeletingApp(true);
    setAppError(null);
    try {
      let baseList = adminApps;
      if (!appsSeeded) {
        baseList = await seedDefaultAppsFromConfig(config);
        setAppsSeeded(true);
      }
      await deleteSiteApp(deleteAppTarget.id);
      await deleteSiteMedia(deleteAppTarget.imageUrl).catch(() => {});
      const nextList = baseList.filter((item) => item.id !== deleteAppTarget.id);
      setAdminApps(nextList);
      syncPublicApps(nextList);
      setDeleteAppTarget(null);
      pushToast('Aplikasi dihapus', 'Kartu aplikasi telah dihapus dari landing page.', 'info');
    } catch (err) {
      setAppError(err instanceof Error ? err.message : 'Gagal menghapus aplikasi.');
    } finally {
      setDeletingApp(false);
    }
  };

  // Activity slide helpers
  const handleSeedDefaults = async () => {
    setSeedingActivities(true);
    setActivityError(null);
    try {
      const saved = await seedDefaultActivitiesToFirestore();
      setAdminActivities(saved);
      setActivitiesSeeded(true);
      syncPublicActivities(saved);
      pushToast('Galeri diaktifkan', '4 kegiatan bawaan siap diubah atau ditambah.', 'success');
    } catch (err) {
      setActivityError(err instanceof Error ? err.message : 'Gagal mengaktifkan galeri.');
    } finally {
      setSeedingActivities(false);
    }
  };

  const openAddActivityForm = () => {
    if (adminActivities.length >= MAX_ACTIVITY_SLIDES) {
      setActivityError(
        `Maksimal ${MAX_ACTIVITY_SLIDES} foto kegiatan. Hapus salah satu slide untuk menambah kegiatan baru.`
      );
      return;
    }
    const nextOrder =
      adminActivities.length > 0 ? Math.max(...adminActivities.map((a) => a.order)) + 1 : 1;
    setEditingActivityId(null);
    setActTitle('');
    setActDateLabel('');
    setActDesc('');
    setActImageUrl('');
    setActOrder(nextOrder);
    setActActive(true);
    setActivityError(null);
    setActivityFormOpen(true);
  };

  const openEditActivityForm = (slide: ActivitySlide) => {
    setEditingActivityId(slide.id);
    setActTitle(slide.title);
    setActDateLabel(slide.dateLabel);
    setActDesc(slide.description);
    setActImageUrl(slide.imageUrl);
    setActOrder(slide.order);
    setActActive(slide.active);
    setActivityError(null);
    setActivityFormOpen(true);
  };

  const handleActivityFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setActivityError(null);
    setActUploading(true);
    try {
      const mediaId = editingActivityId
        ? `act-${editingActivityId}`
        : `act-${Date.now()}`;
      const { ref } = await uploadSiteMedia(mediaId, file);
      setActImageUrl(ref);
      pushToast('Foto kegiatan diunggah', 'Klik Simpan Slide untuk menyimpannya.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto kegiatan.';
      setActivityError(msg);
      pushToast('Gagal mengunggah', msg, 'critical');
    } finally {
      setActUploading(false);
    }
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setActivityError(null);
    if (!actTitle.trim()) {
      setActivityError('Judul kegiatan wajib diisi.');
      return;
    }
    const imgErr = validateImageRefInput(actImageUrl);
    if (imgErr) {
      setActivityError(imgErr);
      return;
    }
    if (!editingActivityId && adminActivities.length >= MAX_ACTIVITY_SLIDES) {
      setActivityError(
        `Maksimal ${MAX_ACTIVITY_SLIDES} foto kegiatan. Hapus salah satu slide terlebih dahulu.`
      );
      return;
    }

    setActSaving(true);
    try {
      // If user adds or edits before seeding defaults, seed defaults first so existing showcase slides are not lost
      let baseList = adminActivities;
      if (!activitiesSeeded) {
        baseList = await seedDefaultActivitiesToFirestore();
        setActivitiesSeeded(true);
      }

      const id = editingActivityId || `kegiatan-${Date.now()}`;
      const saved = await saveActivitySlide({
        id,
        title: actTitle,
        dateLabel: actDateLabel,
        description: actDesc,
        imageUrl: actImageUrl,
        order: actOrder,
        active: actActive,
        isNew: !editingActivityId,
      });

      const nextList = [
        ...baseList.filter((item) => item.id !== saved.id),
        saved,
      ].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminActivities(nextList);
      syncPublicActivities(nextList);
      setActivityFormOpen(false);
      pushToast(
        editingActivityId ? 'Kegiatan diperbarui' : 'Kegiatan ditambahkan',
        'Perubahan galeri langsung tampil pada landing page.',
        'success'
      );
    } catch (err) {
      setActivityError(err instanceof Error ? err.message : 'Gagal menyimpan kegiatan.');
    } finally {
      setActSaving(false);
    }
  };

  const handleMoveActivity = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= adminActivities.length) return;
    setActivityError(null);
    try {
      let current = [...adminActivities];
      if (!activitiesSeeded) {
        current = await seedDefaultActivitiesToFirestore();
        setActivitiesSeeded(true);
      }

      const swapped = [...current];
      const temp = swapped[index];
      swapped[index] = swapped[targetIdx];
      swapped[targetIdx] = temp;

      const updated: ActivitySlide[] = [];
      for (let i = 0; i < swapped.length; i += 1) {
        const item = { ...swapped[i], order: i + 1 };
        const saved = await saveActivitySlide(item);
        updated.push(saved);
      }
      setAdminActivities(updated);
      syncPublicActivities(updated);
      pushToast('Urutan diperbarui', 'Urutan slide kegiatan telah disimpan.', 'info');
    } catch (err) {
      setActivityError(err instanceof Error ? err.message : 'Gagal mengubah urutan.');
    }
  };

  const handleToggleActivityActive = async (slide: ActivitySlide) => {
    setActivityError(null);
    try {
      let baseList = adminActivities;
      if (!activitiesSeeded) {
        baseList = await seedDefaultActivitiesToFirestore();
        setActivitiesSeeded(true);
      }
      const saved = await saveActivitySlide({ ...slide, active: !slide.active });
      const nextList = baseList
        .map((item) => (item.id === saved.id ? saved : item))
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminActivities(nextList);
      syncPublicActivities(nextList);
      pushToast(
        saved.active ? 'Slide ditampilkan' : 'Slide disembunyikan',
        saved.title,
        'info'
      );
    } catch (err) {
      setActivityError(err instanceof Error ? err.message : 'Gagal memperbarui status slide.');
    }
  };

  const handleConfirmDeleteActivity = async () => {
    if (!deleteActTarget) return;
    setDeletingAct(true);
    setActivityError(null);
    try {
      if (activitiesSeeded) {
        await deleteActivitySlide(deleteActTarget.id);
        await deleteSiteMedia(deleteActTarget.imageUrl).catch(() => {});
      }
      const nextList = adminActivities.filter((item) => item.id !== deleteActTarget.id);
      setAdminActivities(nextList);
      syncPublicActivities(nextList);
      setDeleteActTarget(null);
      pushToast('Kegiatan dihapus', 'Slide telah dihapus dari galeri.', 'info');
    } catch (err) {
      setActivityError(err instanceof Error ? err.message : 'Gagal menghapus kegiatan.');
    } finally {
      setDeletingAct(false);
    }
  };

  // Orgchart per-role column editor helpers
  const getOrgchartRoleLines = (roleKey: OrgchartRoleKey): string[] => {
    const raw = draft.orgchartMembers?.[roleKey] ?? '';
    return raw.length > 0 ? raw.split('\n') : [''];
  };

  const setOrgchartRoleLines = (roleKey: OrgchartRoleKey, lines: string[]) => {
    const joined = lines.join('\n').slice(0, SITE_FIELD_LIMITS.orgchartMemberField);
    setDraft((prev) => ({
      ...prev,
      orgchartMembers: {
        ...prev.orgchartMembers,
        [roleKey]: joined,
      },
    }));
  };

  // News CRUD helpers
  const openAddNewsForm = () => {
    if (adminNews.length >= MAX_SITE_NEWS) {
      setNewsError(`Maksimal ${MAX_SITE_NEWS} berita. Hapus berita lama terlebih dahulu.`);
      return;
    }
    const nextOrder = adminNews.length > 0 ? Math.max(...adminNews.map((n) => n.order)) + 1 : 1;
    setEditingNewsId(null);
    setNewsTitle('');
    setNewsCategory('Informasi');
    setNewsDateLabel('');
    setNewsSummary('');
    setNewsContent('');
    setNewsExternalUrl('');
    setNewsImageUrl('');
    setNewsOrder(nextOrder);
    setNewsActive(true);
    setNewsError(null);
    setNewsFormOpen(true);
  };

  const openEditNewsForm = (item: SiteNewsItem) => {
    setEditingNewsId(item.id);
    setNewsTitle(item.title);
    setNewsCategory(item.category);
    setNewsDateLabel(item.dateLabel);
    setNewsSummary(item.summary);
    setNewsContent(item.content);
    setNewsExternalUrl(item.externalUrl);
    setNewsImageUrl(item.imageUrl);
    setNewsOrder(item.order);
    setNewsActive(item.active);
    setNewsError(null);
    setNewsFormOpen(true);
  };

  const handleNewsFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNewsError(null);
    setNewsUploading(true);
    try {
      const mediaId = editingNewsId ? `news-${editingNewsId}` : `news-${Date.now()}`;
      const { ref } = await uploadSiteMedia(mediaId, file);
      setNewsImageUrl(ref);
      pushToast('Foto berita diunggah', 'Klik Simpan Berita untuk menyimpannya.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto berita.';
      setNewsError(msg);
      pushToast('Gagal mengunggah', msg, 'critical');
    } finally {
      setNewsUploading(false);
    }
  };

  const handleSaveNews = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsError(null);
    if (!newsTitle.trim()) {
      setNewsError('Judul berita wajib diisi.');
      return;
    }
    const urlErr = validatePortalUrlInput(newsExternalUrl);
    if (urlErr) {
      setNewsError(`Tautan sumber: ${urlErr}`);
      return;
    }
    const imgErr = validateImageRefInput(newsImageUrl);
    if (imgErr) {
      setNewsError(`Foto berita: ${imgErr}`);
      return;
    }
    setNewsSaving(true);
    try {
      const id = editingNewsId || `berita-${Date.now()}`;
      const saved = await saveSiteNews({
        id,
        title: newsTitle,
        category: newsCategory,
        dateLabel: newsDateLabel,
        summary: newsSummary,
        content: newsContent,
        imageUrl: newsImageUrl,
        externalUrl: newsExternalUrl,
        order: newsOrder,
        active: newsActive,
        isNew: !editingNewsId,
      });
      const nextList = [
        ...adminNews.filter((item) => item.id !== saved.id),
        saved,
      ].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminNews(nextList);
      syncPublicNews(nextList);
      setNewsFormOpen(false);
      pushToast(
        editingNewsId ? 'Berita diperbarui' : 'Berita diterbitkan',
        'Daftar berita pada halaman depan telah diperbarui.',
        'success'
      );
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Gagal menyimpan berita.');
    } finally {
      setNewsSaving(false);
    }
  };

  const handleMoveNews = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= adminNews.length) return;
    setNewsError(null);
    try {
      const swapped = [...adminNews];
      const temp = swapped[index];
      swapped[index] = swapped[targetIdx];
      swapped[targetIdx] = temp;
      const updated: SiteNewsItem[] = [];
      for (let i = 0; i < swapped.length; i += 1) {
        const saved = await saveSiteNews({ ...swapped[i], order: i + 1 });
        updated.push(saved);
      }
      setAdminNews(updated);
      syncPublicNews(updated);
      pushToast('Urutan diperbarui', 'Urutan berita telah disimpan.', 'info');
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Gagal mengubah urutan berita.');
    }
  };

  const handleToggleNewsActive = async (item: SiteNewsItem) => {
    setNewsError(null);
    try {
      const saved = await saveSiteNews({ ...item, active: !item.active });
      const nextList = adminNews
        .map((row) => (row.id === saved.id ? saved : row))
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminNews(nextList);
      syncPublicNews(nextList);
      pushToast(saved.active ? 'Berita ditampilkan' : 'Berita disembunyikan', saved.title, 'info');
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Gagal memperbarui status berita.');
    }
  };

  const handleConfirmDeleteNews = async () => {
    if (!deleteNewsTarget) return;
    setDeletingNews(true);
    setNewsError(null);
    try {
      await deleteSiteNews(deleteNewsTarget.id);
      await deleteSiteMedia(deleteNewsTarget.imageUrl).catch(() => {});
      const nextList = adminNews.filter((item) => item.id !== deleteNewsTarget.id);
      setAdminNews(nextList);
      syncPublicNews(nextList);
      setDeleteNewsTarget(null);
      pushToast('Berita dihapus', 'Berita telah dihapus dari halaman depan.', 'info');
    } catch (err) {
      setNewsError(err instanceof Error ? err.message : 'Gagal menghapus berita.');
    } finally {
      setDeletingNews(false);
    }
  };

  // Achievements CRUD helpers
  const handleSeedDefaultAchievements = async () => {
    setSeedingAchievements(true);
    setAchievementError(null);
    try {
      const saved = await seedDefaultAchievements();
      setAdminAchievements(saved);
      setAchievementsSeeded(true);
      syncPublicAchievements(saved);
      pushToast('Pencapaian diaktifkan', 'Subroto Award dan data awal siap diubah atau ditambah.', 'success');
    } catch (err) {
      setAchievementError(err instanceof Error ? err.message : 'Gagal mengaktifkan data pencapaian.');
    } finally {
      setSeedingAchievements(false);
    }
  };

  const openAddAchievementForm = () => {
    if (adminAchievements.length >= MAX_SITE_ACHIEVEMENTS) {
      setAchievementError(`Maksimal ${MAX_SITE_ACHIEVEMENTS} pencapaian.`);
      return;
    }
    const nextOrder =
      adminAchievements.length > 0 ? Math.max(...adminAchievements.map((a) => a.order)) + 1 : 1;
    setEditingAchId(null);
    setAchTitle('');
    setAchYear('');
    setAchIssuer('');
    setAchCategory('Penghargaan');
    setAchDesc('');
    setAchImageUrl('');
    setAchOrder(nextOrder);
    setAchActive(true);
    setAchievementError(null);
    setAchFormOpen(true);
  };

  const openEditAchievementForm = (item: SiteAchievementItem) => {
    setEditingAchId(item.id);
    setAchTitle(item.title);
    setAchYear(item.year);
    setAchIssuer(item.issuer);
    setAchCategory(item.category);
    setAchDesc(item.description);
    setAchImageUrl(item.imageUrl);
    setAchOrder(item.order);
    setAchActive(item.active);
    setAchievementError(null);
    setAchFormOpen(true);
  };

  const handleAchFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAchievementError(null);
    setAchUploading(true);
    try {
      const mediaId = editingAchId ? `ach-${editingAchId}` : `ach-${Date.now()}`;
      const { ref } = await uploadSiteMedia(mediaId, file);
      setAchImageUrl(ref);
      pushToast('Foto penghargaan diunggah', 'Klik Simpan Pencapaian untuk menyimpannya.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah foto penghargaan.';
      setAchievementError(msg);
      pushToast('Gagal mengunggah', msg, 'critical');
    } finally {
      setAchUploading(false);
    }
  };

  const handleSaveAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAchievementError(null);
    if (!achTitle.trim()) {
      setAchievementError('Nama penghargaan wajib diisi.');
      return;
    }
    const imgErr = validateImageRefInput(achImageUrl);
    if (imgErr) {
      setAchievementError(`Foto penghargaan: ${imgErr}`);
      return;
    }
    setAchSaving(true);
    try {
      let baseList = adminAchievements;
      if (!achievementsSeeded) {
        baseList = await seedDefaultAchievements();
        setAchievementsSeeded(true);
      }
      const id = editingAchId || `ach-${Date.now()}`;
      const saved = await saveSiteAchievement({
        id,
        title: achTitle,
        year: achYear,
        issuer: achIssuer,
        category: achCategory,
        description: achDesc,
        imageUrl: achImageUrl,
        order: achOrder,
        active: achActive,
        isNew: !editingAchId,
      });
      const nextList = [
        ...baseList.filter((item) => item.id !== saved.id),
        saved,
      ].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminAchievements(nextList);
      syncPublicAchievements(nextList);
      setAchFormOpen(false);
      pushToast(
        editingAchId ? 'Pencapaian diperbarui' : 'Pencapaian ditambahkan',
        'Perubahan telah tampil pada halaman depan.',
        'success'
      );
    } catch (err) {
      setAchievementError(err instanceof Error ? err.message : 'Gagal menyimpan pencapaian.');
    } finally {
      setAchSaving(false);
    }
  };

  const handleMoveAchievement = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= adminAchievements.length) return;
    setAchievementError(null);
    try {
      let current = [...adminAchievements];
      if (!achievementsSeeded) {
        current = await seedDefaultAchievements();
        setAchievementsSeeded(true);
      }
      const swapped = [...current];
      const temp = swapped[index];
      swapped[index] = swapped[targetIdx];
      swapped[targetIdx] = temp;
      const updated: SiteAchievementItem[] = [];
      for (let i = 0; i < swapped.length; i += 1) {
        const saved = await saveSiteAchievement({ ...swapped[i], order: i + 1 });
        updated.push(saved);
      }
      setAdminAchievements(updated);
      syncPublicAchievements(updated);
      pushToast('Urutan diperbarui', 'Urutan pencapaian telah disimpan.', 'info');
    } catch (err) {
      setAchievementError(err instanceof Error ? err.message : 'Gagal mengubah urutan pencapaian.');
    }
  };

  const handleToggleAchievementActive = async (item: SiteAchievementItem) => {
    setAchievementError(null);
    try {
      let baseList = adminAchievements;
      if (!achievementsSeeded) {
        baseList = await seedDefaultAchievements();
        setAchievementsSeeded(true);
      }
      const saved = await saveSiteAchievement({ ...item, active: !item.active });
      const nextList = baseList
        .map((row) => (row.id === saved.id ? saved : row))
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminAchievements(nextList);
      syncPublicAchievements(nextList);
      pushToast(
        saved.active ? 'Pencapaian ditampilkan' : 'Pencapaian disembunyikan',
        saved.title,
        'info'
      );
    } catch (err) {
      setAchievementError(err instanceof Error ? err.message : 'Gagal memperbarui status pencapaian.');
    }
  };

  const handleConfirmDeleteAchievement = async () => {
    if (!deleteAchTarget) return;
    setDeletingAch(true);
    setAchievementError(null);
    try {
      if (achievementsSeeded) {
        await deleteSiteAchievement(deleteAchTarget.id);
        await deleteSiteMedia(deleteAchTarget.imageUrl).catch(() => {});
      }
      const nextList = adminAchievements.filter((item) => item.id !== deleteAchTarget.id);
      setAdminAchievements(nextList);
      syncPublicAchievements(nextList);
      setDeleteAchTarget(null);
      pushToast('Pencapaian dihapus', 'Item telah dihapus dari bagian Pencapaian.', 'info');
    } catch (err) {
      setAchievementError(err instanceof Error ? err.message : 'Gagal menghapus pencapaian.');
    } finally {
      setDeletingAch(false);
    }
  };

  // Research & Publications CRUD helpers
  const handleSeedDefaultPublications = async () => {
    setSeedingPublications(true);
    setPublicationError(null);
    try {
      const saved = await seedDefaultPublications();
      setAdminPublications(saved);
      setPublicationsSeeded(true);
      syncPublicPublications(saved);
      pushToast(
        'Daftar awal disimpan',
        `${saved.length} judul paper siap dilengkapi hyperlinknya.`,
        'success'
      );
    } catch (err) {
      setPublicationError(err instanceof Error ? err.message : 'Gagal menyimpan daftar awal publikasi.');
    } finally {
      setSeedingPublications(false);
    }
  };

  const openAddPublicationForm = () => {
    if (adminPublications.length >= MAX_SITE_PUBLICATIONS) {
      setPublicationError(`Maksimal ${MAX_SITE_PUBLICATIONS} publikasi.`);
      return;
    }
    const nextOrder =
      adminPublications.length > 0 ? Math.max(...adminPublications.map((p) => p.order)) + 1 : 1;
    setEditingPubId(null);
    setPubTitle('');
    setPubYear('');
    setPubUrl('');
    setPubOrder(nextOrder);
    setPubActive(true);
    setPublicationError(null);
    setPubFormOpen(true);
  };

  const openEditPublicationForm = (item: SitePublicationItem) => {
    setEditingPubId(item.id);
    setPubTitle(item.title);
    setPubYear(item.year || '');
    setPubUrl(item.url);
    setPubOrder(item.order);
    setPubActive(item.active);
    setPublicationError(null);
    setPubFormOpen(true);
  };

  const handleSavePublication = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublicationError(null);
    if (!pubTitle.trim()) {
      setPublicationError('Judul paper wajib diisi.');
      return;
    }
    const urlErr = validatePortalUrlInput(pubUrl);
    if (urlErr) {
      setPublicationError(`Tautan paper: ${urlErr}`);
      return;
    }
    setPubSaving(true);
    try {
      let baseList = adminPublications;
      if (!publicationsSeeded) {
        baseList = await seedDefaultPublications();
        setPublicationsSeeded(true);
      }
      const id = editingPubId || `pub-${Date.now()}`;
      const saved = await saveSitePublication({
        id,
        title: pubTitle,
        year: pubYear,
        url: pubUrl,
        order: pubOrder,
        active: pubActive,
        isNew: !editingPubId,
      });
      const nextList = [
        ...baseList.filter((item) => item.id !== saved.id),
        saved,
      ].sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminPublications(nextList);
      syncPublicPublications(nextList);
      setPubFormOpen(false);
      pushToast(
        editingPubId ? 'Publikasi diperbarui' : 'Publikasi ditambahkan',
        'Daftar Research & Publication telah diperbarui.',
        'success'
      );
    } catch (err) {
      setPublicationError(err instanceof Error ? err.message : 'Gagal menyimpan publikasi.');
    } finally {
      setPubSaving(false);
    }
  };

  const handleMovePublication = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= adminPublications.length) return;
    setPublicationError(null);
    try {
      let current = [...adminPublications];
      if (!publicationsSeeded) {
        current = await seedDefaultPublications();
        setPublicationsSeeded(true);
      }
      const swapped = [...current];
      const temp = swapped[index];
      swapped[index] = swapped[targetIdx];
      swapped[targetIdx] = temp;
      const itemA = await saveSitePublication({ ...swapped[index], order: index + 1 });
      const itemB = await saveSitePublication({ ...swapped[targetIdx], order: targetIdx + 1 });
      const updated = swapped.map((row, i) => {
        if (i === index) return itemA;
        if (i === targetIdx) return itemB;
        return row;
      });
      setAdminPublications(updated);
      syncPublicPublications(updated);
      pushToast('Urutan diperbarui', 'Urutan publikasi telah disimpan.', 'info');
    } catch (err) {
      setPublicationError(err instanceof Error ? err.message : 'Gagal mengubah urutan publikasi.');
    }
  };

  const handleTogglePublicationActive = async (item: SitePublicationItem) => {
    setPublicationError(null);
    try {
      let baseList = adminPublications;
      if (!publicationsSeeded) {
        baseList = await seedDefaultPublications();
        setPublicationsSeeded(true);
      }
      const saved = await saveSitePublication({ ...item, active: !item.active });
      const nextList = baseList
        .map((row) => (row.id === saved.id ? saved : row))
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      setAdminPublications(nextList);
      syncPublicPublications(nextList);
      pushToast(
        saved.active ? 'Publikasi ditampilkan' : 'Publikasi disembunyikan',
        saved.title,
        'info'
      );
    } catch (err) {
      setPublicationError(err instanceof Error ? err.message : 'Gagal memperbarui status publikasi.');
    }
  };

  const handleConfirmDeletePublication = async () => {
    if (!deletePubTarget) return;
    setDeletingPub(true);
    setPublicationError(null);
    try {
      if (publicationsSeeded) {
        await deleteSitePublication(deletePubTarget.id);
      }
      const nextList = adminPublications.filter((item) => item.id !== deletePubTarget.id);
      setAdminPublications(nextList);
      syncPublicPublications(nextList);
      setDeletePubTarget(null);
      pushToast('Publikasi dihapus', 'Judul paper telah dihapus dari daftar.', 'info');
    } catch (err) {
      setPublicationError(err instanceof Error ? err.message : 'Gagal menghapus publikasi.');
    } finally {
      setDeletingPub(false);
    }
  };

  // Admin allowlist helpers
  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminActionError(null);
    setAddingAdmin(true);
    try {
      const created = await addAdminUser(newAdminEmail, newAdminName);
      setAdminUsers((prev) =>
        [...prev.filter((item) => item.id !== created.id), created].sort((a, b) =>
          a.email.localeCompare(b.email)
        )
      );
      setNewAdminEmail('');
      setNewAdminName('');
      pushToast('Admin ditambahkan', `${created.email} kini dapat mengelola landing page.`, 'success');
    } catch (err) {
      setAdminActionError(err instanceof Error ? err.message : 'Gagal menambahkan admin.');
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleToggleAdmin = async (entry: AdminUserEntry) => {
    setAdminActionError(null);
    try {
      const nextActive = !entry.active;
      await updateAdminUserStatus(entry, nextActive);
      setAdminUsers((prev) =>
        prev.map((item) => (item.id === entry.id ? { ...item, active: nextActive } : item))
      );
      pushToast(nextActive ? 'Admin diaktifkan' : 'Admin dinonaktifkan', entry.email, 'info');
    } catch (err) {
      setAdminActionError(err instanceof Error ? err.message : 'Gagal memperbarui status admin.');
    }
  };

  const handleConfirmDeleteAdmin = async () => {
    if (!deleteAdminTarget) return;
    setDeletingAdmin(true);
    setAdminActionError(null);
    try {
      await removeAdminUser(deleteAdminTarget.id);
      setAdminUsers((prev) => prev.filter((item) => item.id !== deleteAdminTarget.id));
      pushToast('Admin dihapus', `${deleteAdminTarget.email} dihapus dari daftar admin.`, 'info');
      setDeleteAdminTarget(null);
    } catch (err) {
      setAdminActionError(err instanceof Error ? err.message : 'Gagal menghapus admin.');
    } finally {
      setDeletingAdmin(false);
    }
  };

  const updateMetric = (index: number, field: 'value' | 'label', value: string) => {
    setDraft((prev) => {
      const nextMetrics = prev.metrics.map((m, i) => (i === index ? { ...m, [field]: value } : m));
      return { ...prev, metrics: nextMetrics };
    });
  };



  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-[#0B1426]">
      {/* Sticky Admin Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="h-1 w-full esdm-ribbon" aria-hidden="true" />
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0B1426] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Lihat Website</span>
            </button>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <h1 className="font-display text-base sm:text-lg font-bold text-[#0B1426] truncate">
              Panel Admin Landing Page
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 font-mono truncate max-w-[200px]">
              {currentUser.email}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {/* Top Meta Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-6 border-b border-slate-200">
          <div>
            <p className="text-sm text-slate-600">
              Terakhir diperbarui:{' '}
              <span className="font-medium text-[#0B1426]">{formatUpdatedDate(config.updatedAt)}</span>
              {config.updatedBy ? ` · ${config.updatedBy}` : ''}
            </p>
            {activeTabIsDirty && (
              <p className="mt-1 text-xs font-medium text-amber-700">
                Ada perubahan yang belum disimpan pada tab ini.
              </p>
            )}
          </div>
          {(isOrgchartDirty || isMediaDirty || isContentDirty) && (
            <p className="text-xs text-slate-500">
              Simpan perubahan langsung dari tombol simpan di dalam masing-masing tab.
            </p>
          )}
        </div>

        {/* Navigation Tabs */}
        <div
          className="mt-6 flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit overflow-x-auto max-w-full"
          role="tablist"
          aria-label="Menu pengaturan admin"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'apps'}
            onClick={() => setActiveTab('apps')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'apps'
                ? 'bg-white text-[#0B1426] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1426]'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>Daftar Aplikasi</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orgchart'}
            onClick={() => setActiveTab('orgchart')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'orgchart'
                ? 'bg-white text-[#0B1426] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1426]'
            }`}
          >
            <Network className="w-4 h-4" />
            <span>Orgchart</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'news'}
            onClick={() => setActiveTab('news')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'news'
                ? 'bg-white text-[#0B1426] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1426]'
            }`}
          >
            <Newspaper className="w-4 h-4" />
            <span>Berita</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'achievements'}
            onClick={() => setActiveTab('achievements')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'achievements'
                ? 'bg-white text-[#0B1426] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1426]'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>Pencapaian</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'publications'}
            onClick={() => setActiveTab('publications')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'publications'
                ? 'bg-white text-[#0B1426] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1426]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Research</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'media'}
            onClick={() => setActiveTab('media')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'media'
                ? 'bg-white text-[#0B1426] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1426]'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Foto &amp; Galeri</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'content'}
            onClick={() => setActiveTab('content')}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'content'
                ? 'bg-white text-[#0B1426] shadow-sm'
                : 'text-slate-600 hover:text-[#0B1426]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Konten Website</span>
          </button>

          {isOwner && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'admins'}
              onClick={() => setActiveTab('admins')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'admins'
                  ? 'bg-white text-[#0B1426] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B1426]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Akses Admin</span>
            </button>
          )}
        </div>

        {/* TAB 1: Dynamic Employee Applications */}
        {activeTab === 'apps' && (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1426]">
                    Daftar Aplikasi Karyawan
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Tambah, ubah, urutkan, atau sembunyikan kartu aplikasi seperti{' '}
                    <span className="font-mono text-xs">smk2-slk.web.id/nama-repo/</span> (maksimal{' '}
                    <span className="font-semibold text-[#0B1426]">{MAX_SITE_APPS} aplikasi</span>).{' '}
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      [{adminApps.length} / {MAX_SITE_APPS}]
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!appsSeeded && !loadingApps && (
                    <button
                      type="button"
                      disabled={seedingApps}
                      onClick={() => void handleSeedDefaultApps()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {seedingApps && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Simpan Awal</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={adminApps.length >= MAX_SITE_APPS}
                    onClick={openAddAppForm}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {adminApps.length >= MAX_SITE_APPS
                        ? `Maks. ${MAX_SITE_APPS} Aplikasi`
                        : 'Tambah Aplikasi'}
                    </span>
                  </button>
                </div>
              </div>

              {appError && (
                <div className="mx-6 mt-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{appError}</span>
                </div>
              )}

              {loadingApps ? (
                <div className="px-6 py-10 text-sm text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat daftar aplikasi...</span>
                </div>
              ) : adminApps.length === 0 ? (
                <div className="px-6 py-10 text-sm text-slate-500">
                  Belum ada aplikasi. Klik <span className="font-semibold">Tambah Aplikasi</span> untuk menambahkan aplikasi pertama.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {adminApps.map((item, idx) => {
                    const testHref = safeExternalUrl(item.url);
                    return (
                      <div
                        key={item.id}
                        className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                      >
                        {(() => {
                          const isAudit =
                            item.id.includes('audit') || item.title.toLowerCase().includes('audit');
                          const AppIcon = isAudit ? ClipboardCheck : FileCheck2;
                          return (
                            <div
                              className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                                isAudit
                                  ? 'bg-[#C8102E]/10 text-[#C8102E]'
                                  : 'bg-[#0B1426]/8 text-[#0B1426]'
                              }`}
                            >
                              <AppIcon className="w-5 h-5" />
                            </div>
                          );
                        })()}

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-medium text-[#C8102E] tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {item.category && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.category}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className={item.active ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                              {item.active ? 'Ditampilkan' : 'Disembunyikan'}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-bold text-[#0B1426] truncate">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 font-mono truncate">
                            {testHref || 'Tautan belum diisi'}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          {testHref && (
                            <a
                              href={testHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Buka ${item.title}`}
                              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMoveApp(idx, -1)}
                            aria-label="Pindah ke atas"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === adminApps.length - 1}
                            onClick={() => void handleMoveApp(idx, 1)}
                            aria-label="Pindah ke bawah"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleAppActive(item)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                          >
                            {item.active ? 'Sembunyikan' : 'Tampilkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditAppForm(item)}
                            aria-label={`Edit ${item.title}`}
                            className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteAppTarget(item)}
                            aria-label={`Hapus ${item.title}`}
                            className="p-2 rounded-lg border border-red-200 text-[#C8102E] hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Orgchart */}
        {activeTab === 'orgchart' && (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1426]">
                    Pengaturan Struktur Organisasi (Orgchart)
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Ubah periode tahun berlaku, judul, dasar regulasi, dan daftar nama pada setiap jabatan di bawah. Klik{' '}
                    <span className="font-semibold text-[#0B1426]">Simpan Orgchart</span> untuk menerapkan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveSection('orgchart')}
                  disabled={savingSection !== null || Boolean(orgchartImgError)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  {savingSection === 'orgchart' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{savingSection === 'orgchart' ? 'Menyimpan...' : 'Simpan Orgchart'}</span>
                </button>
              </div>
              {sectionErrors.orgchart && (
                <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{sectionErrors.orgchart}</span>
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Periode Tahun
                  </label>
                  <input
                    type="text"
                    value={draft.orgchartPeriod}
                    maxLength={SITE_FIELD_LIMITS.orgchartPeriod}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, orgchartPeriod: e.target.value }))
                    }
                    placeholder="Contoh: Periode 2026–2027"
                    className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Dasar Regulasi / Keterangan SK
                  </label>
                  <input
                    type="text"
                    value={draft.orgchartNote}
                    maxLength={SITE_FIELD_LIMITS.orgchartNote}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, orgchartNote: e.target.value }))
                    }
                    placeholder="Contoh: PERMEN ESDM No. 10 Tahun 2021"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Judul Bagian Orgchart
                  </label>
                  <input
                    type="text"
                    value={draft.orgchartTitle}
                    maxLength={SITE_FIELD_LIMITS.orgchartTitle}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, orgchartTitle: e.target.value }))
                    }
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Deskripsi Singkat
                  </label>
                  <textarea
                    rows={2}
                    value={draft.orgchartDescription}
                    maxLength={SITE_FIELD_LIMITS.orgchartDescription}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, orgchartDescription: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                  />
                </div>
              </div>
            </div>

            {/* 8 Role Column Editors */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="pb-4 border-b border-slate-100">
                <h2 className="font-display text-lg font-bold text-[#0B1426]">
                  Edit Nama Per Jabatan
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Bentuk bagan tetap mengikuti struktur resmi. Langsung ubah, tambah, atau hapus nama pada setiap kolom jabatan di bawah ini.
                </p>
              </div>

              {draft.orgchartImageUrl.trim() && (
                <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                    <span>
                      Saat ini halaman depan masih memakai gambar bagan unggahan lama. Hapus tautan gambar lama agar perubahan nama kolom langsung tampil di halaman depan.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, orgchartImageUrl: '' }))}
                    className="px-3 py-1.5 rounded-md bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
                  >
                    Pakai Bagan Kolom
                  </button>
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {ORGCHART_ROLES.map((role) => {
                  const lines = getOrgchartRoleLines(role.key);
                  const rawLength = (draft.orgchartMembers?.[role.key] ?? '').length;
                  const canAddMore = rawLength < SITE_FIELD_LIMITS.orgchartMemberField - 4;
                  const filledCount = lines.filter((l) => l.trim().length > 0).length;

                  return (
                    <div
                      key={role.key}
                      className="flex flex-col border border-slate-200 rounded-lg overflow-hidden bg-slate-50/40"
                    >
                      <div
                        className={`px-3 py-2.5 flex items-center justify-between gap-2 ${role.accentClass}`}
                      >
                        <span className="font-display text-xs font-bold tracking-[0.04em] leading-snug">
                          {role.label}
                        </span>
                        <span className="font-mono text-[11px] opacity-85 tabular-nums shrink-0">
                          {filledCount} org
                        </span>
                      </div>

                      <div className="p-3 flex-1 flex flex-col gap-2">
                        {lines.map((name, idx) => (
                          <div key={`${role.key}-${idx}`} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={name}
                              onChange={(e) => {
                                const next = [...lines];
                                next[idx] = e.target.value.replace(/\n/g, ' ');
                                setOrgchartRoleLines(role.key, next);
                              }}
                              placeholder="Nama lengkap..."
                              aria-label={`${role.label} baris ${idx + 1}`}
                              className="w-full min-w-0 h-8 px-2.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md focus:border-[#0B1426]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = lines.filter((_, i) => i !== idx);
                                setOrgchartRoleLines(role.key, next.length > 0 ? next : ['']);
                              }}
                              disabled={lines.length === 1 && !lines[0].trim()}
                              title="Hapus nama ini"
                              aria-label={`Hapus ${name || `baris ${idx + 1}`} dari ${role.label}`}
                              className="shrink-0 w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-[#C8102E] hover:bg-red-50 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400 cursor-pointer disabled:cursor-not-allowed transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}

                        <button
                          type="button"
                          disabled={!canAddMore}
                          onClick={() => setOrgchartRoleLines(role.key, [...lines, ''])}
                          className="mt-1 w-full h-8 inline-flex items-center justify-center gap-1 rounded-md border border-dashed border-slate-300 bg-white hover:bg-slate-50 hover:border-slate-400 text-[11px] font-semibold text-slate-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Nama</span>
                        </button>
                        {!canAddMore && (
                          <p className="text-[10px] text-[#C8102E]">
                            Batas karakter kolom tercapai ({SITE_FIELD_LIMITS.orgchartMemberField}).
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Orgchart Preview */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="pb-4 border-b border-slate-100">
                <h2 className="font-display text-lg font-bold text-[#0B1426]">
                  Pratinjau Langsung Bagan
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Perubahan nama pada kolom di atas langsung terlihat di pratinjau berikut sebelum Anda menekan Simpan Orgchart.
                </p>
              </div>
              <div className="mt-5 border border-slate-200 rounded-xl p-4 sm:p-6 bg-slate-50/50 overflow-x-auto">
                <OrgchartDiagram
                  companyName={draft.companyName}
                  note={draft.orgchartNote}
                  members={draft.orgchartMembers}
                />
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className={`text-xs font-medium ${isOrgchartDirty ? 'text-amber-700' : 'text-slate-500'}`}>
                  {isOrgchartDirty
                    ? 'Ada perubahan Orgchart yang belum disimpan.'
                    : 'Semua perubahan Orgchart sudah tersimpan.'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSaveSection('orgchart')}
                  disabled={savingSection !== null || Boolean(orgchartImgError)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {savingSection === 'orgchart' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{savingSection === 'orgchart' ? 'Menyimpan...' : 'Simpan Orgchart'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB: Berita */}
        {activeTab === 'news' && (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1426]">
                    Berita &amp; Informasi Lainnya
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Publikasikan berita, pembaruan kegiatan, atau pengumuman perusahaan (maksimal{' '}
                    <span className="font-semibold text-[#0B1426]">{MAX_SITE_NEWS} berita</span>).{' '}
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      [{adminNews.length} / {MAX_SITE_NEWS}]
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={adminNews.length >= MAX_SITE_NEWS}
                  onClick={openAddNewsForm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{adminNews.length >= MAX_SITE_NEWS ? `Maks. ${MAX_SITE_NEWS} Berita` : 'Tambah Berita'}</span>
                </button>
              </div>

              {newsError && (
                <div className="mx-6 mt-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{newsError}</span>
                </div>
              )}

              {loadingNews ? (
                <div className="px-6 py-10 text-sm text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat daftar berita...</span>
                </div>
              ) : adminNews.length === 0 ? (
                <div className="px-6 py-10 text-sm text-slate-500">
                  Belum ada berita dipublikasikan. Klik <span className="font-semibold">Tambah Berita</span> untuk menerbitkan berita pertama.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {adminNews.map((item, idx) => (
                    <div
                      key={item.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="w-full sm:w-32 aspect-[16/10] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                        <ResolvedImage
                          imageRef={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                          fallbackNode={
                            <div className="w-full h-full flex items-center justify-center bg-[#0B1426] text-[#EAB308]">
                              <Newspaper className="w-6 h-6" />
                            </div>
                          }
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-medium text-[#C8102E] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {item.category && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.category}</span>
                            </>
                          )}
                          {item.dateLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">{item.dateLabel}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className={item.active ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                            {item.active ? 'Ditampilkan' : 'Disembunyikan'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#0B1426] truncate">
                          {item.title}
                        </p>
                        {item.summary && (
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{item.summary}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveNews(idx, -1)}
                          aria-label="Pindah ke atas"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === adminNews.length - 1}
                          onClick={() => void handleMoveNews(idx, 1)}
                          aria-label="Pindah ke bawah"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleNewsActive(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                        >
                          {item.active ? 'Sembunyikan' : 'Tampilkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditNewsForm(item)}
                          aria-label={`Edit ${item.title}`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteNewsTarget(item)}
                          aria-label={`Hapus ${item.title}`}
                          className="p-2 rounded-lg border border-red-200 text-[#C8102E] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Pencapaian */}
        {activeTab === 'achievements' && (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1426]">
                    Pencapaian &amp; Penghargaan
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Kelola daftar penghargaan seperti Subroto Award serta pencapaian lainnya (maksimal{' '}
                    <span className="font-semibold text-[#0B1426]">{MAX_SITE_ACHIEVEMENTS} item</span>).{' '}
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      [{adminAchievements.length} / {MAX_SITE_ACHIEVEMENTS}]
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!achievementsSeeded && !loadingAchievements && (
                    <button
                      type="button"
                      disabled={seedingAchievements}
                      onClick={() => void handleSeedDefaultAchievements()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {seedingAchievements && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Simpan Awal</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={adminAchievements.length >= MAX_SITE_ACHIEVEMENTS}
                    onClick={openAddAchievementForm}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {adminAchievements.length >= MAX_SITE_ACHIEVEMENTS
                        ? `Maks. ${MAX_SITE_ACHIEVEMENTS} Item`
                        : 'Tambah Pencapaian'}
                    </span>
                  </button>
                </div>
              </div>

              {achievementError && (
                <div className="mx-6 mt-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{achievementError}</span>
                </div>
              )}

              {loadingAchievements ? (
                <div className="px-6 py-10 text-sm text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat daftar pencapaian...</span>
                </div>
              ) : adminAchievements.length === 0 ? (
                <div className="px-6 py-10 text-sm text-slate-500">
                  Belum ada data pencapaian. Klik <span className="font-semibold">Tambah Pencapaian</span> untuk menambah penghargaan.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {adminAchievements.map((item, idx) => (
                    <div
                      key={item.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="w-full sm:w-28 aspect-[16/10] rounded-lg overflow-hidden bg-[#0B1426] border border-slate-200 shrink-0">
                        <ResolvedImage
                          imageRef={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                          fallbackNode={
                            <div className="w-full h-full flex items-center justify-center text-[#EAB308]">
                              <Trophy className="w-6 h-6" />
                            </div>
                          }
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-medium text-[#C8102E] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {item.year && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-semibold text-[#0B1426]">{item.year}</span>
                            </>
                          )}
                          {item.category && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{item.category}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className={item.active ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                            {item.active ? 'Ditampilkan' : 'Disembunyikan'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#0B1426] truncate">
                          {item.title}
                        </p>
                        {item.issuer && (
                          <p className="mt-0.5 text-xs text-slate-500 truncate">{item.issuer}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveAchievement(idx, -1)}
                          aria-label="Pindah ke atas"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === adminAchievements.length - 1}
                          onClick={() => void handleMoveAchievement(idx, 1)}
                          aria-label="Pindah ke bawah"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleAchievementActive(item)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                        >
                          {item.active ? 'Sembunyikan' : 'Tampilkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditAchievementForm(item)}
                          aria-label={`Edit ${item.title}`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteAchTarget(item)}
                          aria-label={`Hapus ${item.title}`}
                          className="p-2 rounded-lg border border-red-200 text-[#C8102E] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: Research & Publication */}
        {activeTab === 'publications' && (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1426]">
                    Research &amp; Publication
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Kelola daftar judul paper nasional &amp; internasional beserta hyperlink tombol &ldquo;Lihat&rdquo; (maksimal{' '}
                    <span className="font-semibold text-[#0B1426]">{MAX_SITE_PUBLICATIONS} paper</span>).{' '}
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      [{adminPublications.length} / {MAX_SITE_PUBLICATIONS}]
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {!publicationsSeeded && !loadingPublications && (
                    <button
                      type="button"
                      disabled={seedingPublications}
                      onClick={() => void handleSeedDefaultPublications()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {seedingPublications && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Simpan Daftar Awal</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={adminPublications.length >= MAX_SITE_PUBLICATIONS}
                    onClick={openAddPublicationForm}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {adminPublications.length >= MAX_SITE_PUBLICATIONS
                        ? `Maks. ${MAX_SITE_PUBLICATIONS} Paper`
                        : 'Tambah Paper'}
                    </span>
                  </button>
                </div>
              </div>

              {publicationError && (
                <div className="mx-6 mt-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{publicationError}</span>
                </div>
              )}

              {loadingPublications ? (
                <div className="px-6 py-10 text-sm text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat daftar publikasi...</span>
                </div>
              ) : adminPublications.length === 0 ? (
                <div className="px-6 py-10 text-sm text-slate-500">
                  Belum ada data publikasi. Klik <span className="font-semibold">Tambah Paper</span> untuk menambahkan judul.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {adminPublications.map((item, idx) => {
                    const validUrl = safeExternalUrl(item.url);
                    return (
                      <div
                        key={item.id}
                        className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-medium text-[#C8102E] tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true" className="sm:hidden">·</span>
                            <span className="sm:hidden font-mono font-semibold text-[#0B1426] tabular-nums">
                              {item.year?.trim() || '—'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                item.active
                                  ? 'text-emerald-700 font-medium'
                                  : 'text-amber-700 font-medium'
                              }
                            >
                              {item.active ? 'Ditampilkan' : 'Disembunyikan'}
                            </span>
                            <span aria-hidden="true">·</span>
                            {validUrl ? (
                              <a
                                href={validUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                              >
                                <span>Tautan aktif</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ) : (
                              <span className="text-slate-400">Belum ada tautan</span>
                            )}
                          </div>
                          <p className="mt-1 text-sm font-semibold text-[#0B1426] leading-snug">
                            {item.title}
                          </p>
                        </div>
                        <div className="hidden sm:flex items-center justify-center w-20 shrink-0 px-2.5 py-1.5 rounded-lg bg-[#F5F7FA] border border-slate-200 font-mono text-xs font-semibold text-[#0B1426] tabular-nums">
                          {item.year?.trim() || '—'}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMovePublication(idx, -1)}
                            aria-label="Pindah ke atas"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === adminPublications.length - 1}
                            onClick={() => void handleMovePublication(idx, 1)}
                            aria-label="Pindah ke bawah"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleTogglePublicationActive(item)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                          >
                            {item.active ? 'Sembunyikan' : 'Tampilkan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPublicationForm(item)}
                            aria-label={`Edit ${item.title}`}
                            className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletePubTarget(item)}
                            aria-label={`Hapus ${item.title}`}
                            className="p-2 rounded-lg border border-red-200 text-[#C8102E] hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: Front-Page Hero Photo & Activity Gallery Slider */}
        {activeTab === 'media' && (
          <div className="mt-6 space-y-6">
            {/* Hero Photo */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="pb-4 border-b border-slate-100">
                <h2 className="font-display text-lg font-bold text-[#0B1426]">
                  Foto Utama Halaman Depan (Hero)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Unggah foto langsung dari perangkat atau masukkan URL gambar. Klik{' '}
                  <span className="font-semibold text-[#0B1426]">Simpan Foto &amp; Judul</span> setelah mengganti foto hero atau judul galeri.
                </p>
              </div>

              <div className="mt-5 max-w-md">
                <ImageSlotEditor
                  label="Foto Utama (Hero)"
                  helperText="Rekomendasi rasio 16:9 (landscape)."
                  value={draft.heroImageUrl}
                  mediaSlotId="hero-main"
                  onChange={(nextRef) => setDraft((prev) => ({ ...prev, heroImageUrl: nextRef }))}
                  pushToast={pushToast}
                />
              </div>
            </div>

            {/* Hero Save & Link to Section Headings */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <p className="text-xs sm:text-sm text-slate-600">
                Untuk mengubah label kecil, judul, atau keterangan di tiap bagian (Visi &amp; Misi, Pencapaian, Berita, Kegiatan, dan Aplikasi), buka tab{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('content')}
                  className="font-semibold text-[#0B1426] underline underline-offset-2 hover:text-[#C8102E] cursor-pointer"
                >
                  Konten Website
                </button>
                .
              </p>
              {sectionErrors.media && (
                <div className="mt-4 flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{sectionErrors.media}</span>
                </div>
              )}
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className={`text-xs font-medium ${isMediaDirty ? 'text-amber-700' : 'text-slate-500'}`}>
                  {isMediaDirty
                    ? 'Ada perubahan foto utama yang belum disimpan.'
                    : 'Foto utama sudah tersimpan.'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSaveSection('media')}
                  disabled={savingSection !== null || Boolean(heroImgError)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {savingSection === 'media' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{savingSection === 'media' ? 'Menyimpan...' : 'Simpan Foto Utama'}</span>
                </button>
              </div>
            </div>

            {/* Activity Slides List */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1426]">
                    Slide Foto Kegiatan
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Kelola foto kegiatan yang dapat digeser pada halaman depan (maksimal{' '}
                    <span className="font-semibold text-[#0B1426]">{MAX_ACTIVITY_SLIDES} kegiatan</span>).{' '}
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      [{adminActivities.length} / {MAX_ACTIVITY_SLIDES}]
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!activitiesSeeded && !loadingActivities && (
                    <button
                      type="button"
                      disabled={seedingActivities}
                      onClick={() => void handleSeedDefaults()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {seedingActivities && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Simpan Contoh Awal</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={adminActivities.length >= MAX_ACTIVITY_SLIDES}
                    onClick={openAddActivityForm}
                    title={
                      adminActivities.length >= MAX_ACTIVITY_SLIDES
                        ? `Batas maksimal ${MAX_ACTIVITY_SLIDES} kegiatan tercapai`
                        : 'Tambah kegiatan baru'
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {adminActivities.length >= MAX_ACTIVITY_SLIDES
                        ? `Maks. ${MAX_ACTIVITY_SLIDES} Kegiatan`
                        : 'Tambah Kegiatan'}
                    </span>
                  </button>
                </div>
              </div>

              {activityError && (
                <div className="mx-6 mt-4 flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{activityError}</span>
                </div>
              )}

              {loadingActivities ? (
                <div className="px-6 py-10 text-sm text-slate-500 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Memuat daftar foto kegiatan...</span>
                </div>
              ) : adminActivities.length === 0 ? (
                <div className="px-6 py-10 text-sm text-slate-500">
                  Belum ada slide kegiatan. Klik <span className="font-semibold">Tambah Kegiatan</span> untuk menambahkan foto pertama.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {adminActivities.map((slide, idx) => (
                    <div
                      key={slide.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="w-full sm:w-32 aspect-[16/9] rounded-lg overflow-hidden bg-slate-200 border border-slate-200 shrink-0">
                        <ResolvedImage
                          imageRef={slide.imageUrl}
                          alt={slide.title}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-medium text-[#C8102E] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {slide.dateLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{slide.dateLabel}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className={slide.active ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                            {slide.active ? 'Ditampilkan' : 'Disembunyikan'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-bold text-[#0B1426] truncate">
                          {slide.title}
                        </p>
                        {slide.description && (
                          <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                            {slide.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => void handleMoveActivity(idx, -1)}
                          aria-label="Pindah ke atas"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === adminActivities.length - 1}
                          onClick={() => void handleMoveActivity(idx, 1)}
                          aria-label="Pindah ke bawah"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActivityActive(slide)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                        >
                          {slide.active ? 'Sembunyikan' : 'Tampilkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditActivityForm(slide)}
                          aria-label={`Edit ${slide.title}`}
                          className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteActTarget(slide)}
                          aria-label={`Hapus ${slide.title}`}
                          className="p-2 rounded-lg border border-red-200 text-[#C8102E] hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: Website Content */}
        {activeTab === 'content' && (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#0B1426]">
                  Pengaturan Konten Website
                </p>
                <p className={`text-xs font-medium ${isContentDirty ? 'text-amber-700' : 'text-slate-500'}`}>
                  {isContentDirty
                    ? 'Ada perubahan konten website yang belum disimpan.'
                    : 'Semua perubahan konten website sudah tersimpan.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSaveSection('content')}
                disabled={savingSection !== null || Boolean(announcementUrlError)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                {savingSection === 'content' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{savingSection === 'content' ? 'Menyimpan...' : 'Simpan Konten Website'}</span>
              </button>
            </div>

            {sectionErrors.content && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-[#991B1B]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                <span>{sectionErrors.content}</span>
              </div>
            )}

            {/* Unified Section Headings & Descriptions */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="pb-4 border-b border-slate-100">
                <h2 className="font-display text-lg font-bold text-[#0B1426]">
                  Judul &amp; Keterangan Tiap Bagian
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Atur label kecil, judul utama, dan kalimat penjelasan pada setiap panel di halaman depan. Kosongkan label atau keterangan jika ingin menyembunyikannya.
                </p>
              </div>

              <div className="mt-5 divide-y divide-slate-100">
                {/* 1. Visi & Misi */}
                <div className="pb-5 first:pt-0">
                  <p className="text-xs font-bold text-[#C8102E] mb-3">1. Bagian Visi &amp; Misi</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Label Kecil
                      </label>
                      <input
                        type="text"
                        value={draft.visionKicker}
                        maxLength={SITE_FIELD_LIMITS.visionKicker}
                        onChange={(e) => setDraft((prev) => ({ ...prev, visionKicker: e.target.value }))}
                        placeholder="Kebijakan Resmi"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Judul Bagian
                      </label>
                      <input
                        type="text"
                        value={draft.visionTitle}
                        maxLength={SITE_FIELD_LIMITS.visionTitle}
                        onChange={(e) => setDraft((prev) => ({ ...prev, visionTitle: e.target.value }))}
                        placeholder="Visi, Misi & Sasaran MK3/K2LE"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Keterangan / Deskripsi
                      </label>
                      <textarea
                        rows={2}
                        value={draft.visionSubtitle}
                        maxLength={SITE_FIELD_LIMITS.visionSubtitle}
                        onChange={(e) => setDraft((prev) => ({ ...prev, visionSubtitle: e.target.value }))}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Struktur Organisasi (kicker only; rest in Orgchart tab) */}
                <div className="py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <p className="text-xs font-bold text-[#C8102E]">2. Bagian Struktur Organisasi</p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orgchart')}
                      className="text-xs font-medium text-slate-600 hover:text-[#0B1426] underline underline-offset-2 cursor-pointer"
                    >
                      Judul, periode &amp; deskripsi di tab Orgchart
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Label Kecil
                      </label>
                      <input
                        type="text"
                        value={draft.orgchartKicker}
                        maxLength={SITE_FIELD_LIMITS.orgchartKicker}
                        onChange={(e) => setDraft((prev) => ({ ...prev, orgchartKicker: e.target.value }))}
                        placeholder="Struktur Organisasi"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. Pencapaian & Penghargaan */}
                <div className="py-5">
                  <p className="text-xs font-bold text-[#C8102E] mb-3">3. Bagian Pencapaian &amp; Penghargaan</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Label Kecil
                      </label>
                      <input
                        type="text"
                        value={draft.achievementsSectionKicker}
                        maxLength={SITE_FIELD_LIMITS.achievementsSectionKicker}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, achievementsSectionKicker: e.target.value }))
                        }
                        placeholder="Apresiasi & Penghargaan"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Judul Bagian
                      </label>
                      <input
                        type="text"
                        value={draft.achievementsSectionTitle}
                        maxLength={SITE_FIELD_LIMITS.achievementsSectionTitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, achievementsSectionTitle: e.target.value }))
                        }
                        placeholder="Pencapaian & Penghargaan"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Keterangan / Deskripsi
                      </label>
                      <textarea
                        rows={2}
                        value={draft.achievementsSectionSubtitle}
                        maxLength={SITE_FIELD_LIMITS.achievementsSectionSubtitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, achievementsSectionSubtitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Berita & Publikasi Eksternal */}
                <div className="py-5">
                  <p className="text-xs font-bold text-[#C8102E] mb-3">4. Bagian Berita &amp; Publikasi Eksternal</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Label Kecil
                      </label>
                      <input
                        type="text"
                        value={draft.newsSectionKicker}
                        maxLength={SITE_FIELD_LIMITS.newsSectionKicker}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, newsSectionKicker: e.target.value }))
                        }
                        placeholder="Publikasi & Sosial"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Judul Bagian
                      </label>
                      <input
                        type="text"
                        value={draft.newsSectionTitle}
                        maxLength={SITE_FIELD_LIMITS.newsSectionTitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, newsSectionTitle: e.target.value }))
                        }
                        placeholder="Berita & Publikasi Eksternal"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Keterangan / Deskripsi
                      </label>
                      <textarea
                        rows={2}
                        value={draft.newsSectionSubtitle}
                        maxLength={SITE_FIELD_LIMITS.newsSectionSubtitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, newsSectionSubtitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                      />
                    </div>
                  </div>
                </div>

                {/* 5. Kegiatan Internal */}
                <div className="py-5">
                  <p className="text-xs font-bold text-[#C8102E] mb-3">5. Bagian Kegiatan Internal</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Label Kecil
                      </label>
                      <input
                        type="text"
                        value={draft.activitiesSectionKicker}
                        maxLength={SITE_FIELD_LIMITS.activitiesSectionKicker}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, activitiesSectionKicker: e.target.value }))
                        }
                        placeholder="Kegiatan Internal"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Judul Bagian
                      </label>
                      <input
                        type="text"
                        value={draft.activitiesSectionTitle}
                        maxLength={SITE_FIELD_LIMITS.activitiesSectionTitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, activitiesSectionTitle: e.target.value }))
                        }
                        placeholder="Dokumentasi Kegiatan Internal"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Keterangan / Deskripsi
                      </label>
                      <textarea
                        rows={2}
                        value={draft.activitiesSectionSubtitle}
                        maxLength={SITE_FIELD_LIMITS.activitiesSectionSubtitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, activitiesSectionSubtitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                      />
                    </div>
                  </div>
                </div>

                {/* 6. Aplikasi Internal */}
                <div className="pt-5">
                  <p className="text-xs font-bold text-[#C8102E] mb-3">6. Bagian Aplikasi</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Label Kecil
                      </label>
                      <input
                        type="text"
                        value={draft.appsSectionKicker}
                        maxLength={SITE_FIELD_LIMITS.appsSectionKicker}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, appsSectionKicker: e.target.value }))
                        }
                        placeholder="Aplikasi Internal"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Judul Bagian
                      </label>
                      <input
                        type="text"
                        value={draft.appsSectionTitle}
                        maxLength={SITE_FIELD_LIMITS.appsSectionTitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, appsSectionTitle: e.target.value }))
                        }
                        placeholder="Aplikasi & Alat Bantu Kerja Karyawan"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Keterangan / Deskripsi
                      </label>
                      <textarea
                        rows={2}
                        value={draft.appsSectionSubtitle}
                        maxLength={SITE_FIELD_LIMITS.appsSectionSubtitle}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, appsSectionSubtitle: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                      />
                    </div>
                  </div>
                </div>

                {/* 7. Research & Publication */}
                <div className="pt-5">
                  <p className="text-xs font-bold text-[#C8102E] mb-3">
                    7. Bagian Research &amp; Publication
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Label Kecil
                      </label>
                      <input
                        type="text"
                        value={draft.publicationsSectionKicker}
                        maxLength={SITE_FIELD_LIMITS.publicationsSectionKicker}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            publicationsSectionKicker: e.target.value,
                          }))
                        }
                        placeholder="Riset & Publikasi"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Judul Bagian
                      </label>
                      <input
                        type="text"
                        value={draft.publicationsSectionTitle}
                        maxLength={SITE_FIELD_LIMITS.publicationsSectionTitle}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            publicationsSectionTitle: e.target.value,
                          }))
                        }
                        placeholder="Research & Publication"
                        className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                        Keterangan / Deskripsi
                      </label>
                      <textarea
                        rows={2}
                        value={draft.publicationsSectionSubtitle}
                        maxLength={SITE_FIELD_LIMITS.publicationsSectionSubtitle}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            publicationsSectionSubtitle: e.target.value,
                          }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Identity & Hero Section */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <h2 className="font-display text-lg font-bold text-[#0B1426] pb-4 border-b border-slate-100">
                Identitas &amp; Bagian Utama (Hero)
              </h2>
              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Nama Brand Header
                  </label>
                  <input
                    type="text"
                    value={draft.brandTitle}
                    maxLength={SITE_FIELD_LIMITS.brandTitle}
                    onChange={(e) => setDraft((prev) => ({ ...prev, brandTitle: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Nama Perusahaan
                  </label>
                  <input
                    type="text"
                    value={draft.companyName}
                    maxLength={SITE_FIELD_LIMITS.companyName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, companyName: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Label Unit / Kapasitas
                  </label>
                  <input
                    type="text"
                    value={draft.facilityLabel}
                    maxLength={SITE_FIELD_LIMITS.facilityLabel}
                    onChange={(e) => setDraft((prev) => ({ ...prev, facilityLabel: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Label Kecil Di Atas Judul
                  </label>
                  <input
                    type="text"
                    value={draft.heroKicker}
                    maxLength={SITE_FIELD_LIMITS.heroKicker}
                    onChange={(e) => setDraft((prev) => ({ ...prev, heroKicker: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Judul Utama (Headline)
                  </label>
                  <input
                    type="text"
                    value={draft.heroTitle}
                    maxLength={SITE_FIELD_LIMITS.heroTitle}
                    onChange={(e) => setDraft((prev) => ({ ...prev, heroTitle: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Subjudul / Deskripsi Pembuka
                  </label>
                  <textarea
                    rows={3}
                    value={draft.heroSubtitle}
                    maxLength={SITE_FIELD_LIMITS.heroSubtitle}
                    onChange={(e) => setDraft((prev) => ({ ...prev, heroSubtitle: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Teks Tombol Utama
                  </label>
                  <input
                    type="text"
                    value={draft.heroCtaLabel}
                    maxLength={SITE_FIELD_LIMITS.heroCtaLabel}
                    onChange={(e) => setDraft((prev) => ({ ...prev, heroCtaLabel: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Keterangan Foto Utama
                  </label>
                  <input
                    type="text"
                    value={draft.heroCaption}
                    maxLength={SITE_FIELD_LIMITS.heroCaption}
                    onChange={(e) => setDraft((prev) => ({ ...prev, heroCaption: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

              </div>
            </div>

            {/* Announcement / Agenda Banner Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1426]">
                    Pengumuman / Agenda Penting
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Tampilkan informasi jadwal audit, inspeksi, atau pengumuman dengan tautan klik opsional di bagian atas halaman depan.
                  </p>
                </div>

                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer select-none shrink-0">
                  <input
                    type="checkbox"
                    checked={draft.announcementEnabled}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, announcementEnabled: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-slate-300 text-[#0B1426]"
                  />
                  <span>Tampilkan banner</span>
                </label>
              </div>

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Label Singkat (Opsional)
                  </label>
                  <input
                    type="text"
                    value={draft.announcementLabel}
                    maxLength={SITE_FIELD_LIMITS.announcementLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, announcementLabel: e.target.value }))
                    }
                    placeholder="Contoh: Agenda · Info Penting"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Teks Tautan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={draft.announcementLinkLabel}
                    maxLength={SITE_FIELD_LIMITS.announcementLinkLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, announcementLinkLabel: e.target.value }))
                    }
                    placeholder="Contoh: Lihat Detail"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Isi Pengumuman / Agenda
                  </label>
                  <input
                    type="text"
                    value={draft.announcementText}
                    maxLength={SITE_FIELD_LIMITS.announcementText}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, announcementText: e.target.value }))
                    }
                    placeholder="Contoh: Audit Internal SMK2 Triwulan I dijadwalkan 15 Januari 2027."
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Tautan Tujuan (Opsional)
                  </label>
                  <input
                    type="url"
                    value={draft.announcementUrl}
                    maxLength={SITE_FIELD_LIMITS.announcementUrl}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, announcementUrl: e.target.value }))
                    }
                    placeholder="https://smk2-slk.web.id/..."
                    className={`w-full h-10 px-3.5 text-sm font-mono border rounded-lg ${
                      announcementUrlError
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0B1426]'
                    }`}
                  />
                  {announcementUrlError && (
                    <p className="mt-1.5 text-xs text-[#C8102E]">{announcementUrlError}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Key Facts / Metrics */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <h2 className="font-display text-lg font-bold text-[#0B1426] pb-4 border-b border-slate-100">
                Ringkasan Profil (4 Angka Utama)
              </h2>
              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                {draft.metrics.map((metric, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Nilai {idx + 1}
                      </label>
                      <input
                        type="text"
                        value={metric.value}
                        maxLength={SITE_FIELD_LIMITS.metricValue}
                        onChange={(e) => updateMetric(idx, 'value', e.target.value)}
                        className="w-full h-9 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Keterangan {idx + 1}
                      </label>
                      <input
                        type="text"
                        value={metric.label}
                        maxLength={SITE_FIELD_LIMITS.metricLabel}
                        onChange={(e) => updateMetric(idx, 'label', e.target.value)}
                        className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Governance & Footer Contact */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <h2 className="font-display text-lg font-bold text-[#0B1426] pb-4 border-b border-slate-100">
                Tata Kelola, Kontak &amp; Footer
              </h2>
              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Judul Bagian Profil
                  </label>
                  <input
                    type="text"
                    value={draft.governanceTitle}
                    maxLength={SITE_FIELD_LIMITS.governanceTitle}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, governanceTitle: e.target.value }))
                    }
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Deskripsi Tata Kelola
                  </label>
                  <textarea
                    rows={3}
                    value={draft.governanceBody}
                    maxLength={SITE_FIELD_LIMITS.governanceBody}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, governanceBody: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg resize-y"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Email Kontak Publik
                  </label>
                  <input
                    type="email"
                    value={draft.contactEmail}
                    maxLength={SITE_FIELD_LIMITS.contactEmail}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, contactEmail: e.target.value }))
                    }
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Alamat / Lokasi Unit
                  </label>
                  <input
                    type="text"
                    value={draft.contactAddress}
                    maxLength={SITE_FIELD_LIMITS.contactAddress}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, contactAddress: e.target.value }))
                    }
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Teks Hak Cipta Footer
                  </label>
                  <input
                    type="text"
                    value={draft.footerNote}
                    maxLength={SITE_FIELD_LIMITS.footerNote}
                    onChange={(e) => setDraft((prev) => ({ ...prev, footerNote: e.target.value }))}
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className={`text-xs font-medium ${isContentDirty ? 'text-amber-700' : 'text-slate-500'}`}>
                  {isContentDirty
                    ? 'Ada perubahan konten website yang belum disimpan.'
                    : 'Semua perubahan konten website sudah tersimpan.'}
                </span>
                <button
                  type="button"
                  onClick={() => void handleSaveSection('content')}
                  disabled={savingSection !== null || Boolean(announcementUrlError)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {savingSection === 'content' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{savingSection === 'content' ? 'Menyimpan...' : 'Simpan Konten Website'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Admin Access (Owner Only) */}
        {activeTab === 'admins' && isOwner && (
          <div className="mt-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7">
              <h2 className="font-display text-lg font-bold text-[#0B1426]">
                Tambah Admin Tambahan
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Akun Google yang ditambahkan dapat masuk ke Panel Admin untuk memperbarui tautan Approval Portal, Audit, foto, dan konten halaman utama.
              </p>

              {adminActionError && (
                <div className="mt-4 flex items-start gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{adminActionError}</span>
                </div>
              )}

              <form onSubmit={handleAddAdmin} className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <input
                  type="text"
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="Nama lengkap"
                  className="sm:col-span-4 h-10 px-3.5 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="alamat.email@gmail.com"
                  className="sm:col-span-5 h-10 px-3.5 text-sm border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={addingAdmin}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {addingAdmin ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  <span>Tambah Admin</span>
                </button>
              </form>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="font-display text-base font-bold text-[#0B1426]">
                  Daftar Pengelola Website
                </h2>
              </div>

              <div className="divide-y divide-slate-100">
                {OWNER_ADMIN_EMAILS.map((email) => (
                  <div
                    key={email}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0B1426] font-mono">{email}</p>
                      <p className="text-xs text-slate-500">Admin Utama · Dilindungi sistem</p>
                    </div>
                    <span className="text-xs font-medium text-emerald-700">Aktif</span>
                  </div>
                ))}

                {loadingAdmins && (
                  <div className="px-6 py-6 text-sm text-slate-500 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memuat daftar admin tambahan...</span>
                  </div>
                )}

                {!loadingAdmins && adminUsers.length === 0 && (
                  <div className="px-6 py-6 text-sm text-slate-500">
                    Belum ada admin tambahan.
                  </div>
                )}

                {!loadingAdmins &&
                  adminUsers.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0B1426]">{entry.name}</p>
                        <p className="text-xs text-slate-500 font-mono">
                          {entry.email} · {entry.active ? 'Aktif' : 'Nonaktif'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleAdmin(entry)}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          {entry.active ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteAdminTarget(entry)}
                          className="p-1.5 rounded-lg border border-red-200 text-[#C8102E] hover:bg-red-50 transition-colors cursor-pointer"
                          aria-label={`Hapus ${entry.email}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Activity Slide Add/Edit Modal */}
      {activityFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-modal-title"
        >
          <form
            onSubmit={handleSaveActivity}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-lg max-h-[92vh] overflow-y-auto animate-fade-slide"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h3 id="activity-modal-title" className="font-display text-lg font-bold text-[#0B1426]">
                {editingActivityId ? 'Edit Foto Kegiatan' : 'Tambah Foto Kegiatan'}
              </h3>
              <button
                type="button"
                onClick={() => setActivityFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Preview & Upload */}
              <div>
                <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-slate-200 border border-slate-200">
                  <ResolvedImage
                    imageRef={actImageUrl}
                    alt={actTitle || 'Pratinjau foto kegiatan'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="mt-3 flex flex-col sm:flex-row gap-2.5">
                  <input
                    ref={actFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleActivityFileUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={actUploading}
                    onClick={() => actFileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {actUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{actUploading ? 'Mengunggah...' : 'Unggah Foto'}</span>
                  </button>
                  <input
                    type="text"
                    value={actImageUrl}
                    maxLength={SITE_FIELD_LIMITS.imageUrl}
                    onChange={(e) => setActImageUrl(e.target.value)}
                    placeholder="atau tempel URL foto https://..."
                    className="flex-1 h-10 px-3 text-xs font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Judul Kegiatan
                  </label>
                  <input
                    type="text"
                    required
                    value={actTitle}
                    maxLength={SITE_FIELD_LIMITS.activityTitle}
                    onChange={(e) => setActTitle(e.target.value)}
                    placeholder="Contoh: Inspeksi Tahunan Trafo Utama"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Urutan Slide
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={actOrder}
                    onChange={(e) => setActOrder(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Tanggal / Label Kegiatan
                </label>
                <input
                  type="text"
                  value={actDateLabel}
                  maxLength={SITE_FIELD_LIMITS.activityDateLabel}
                  onChange={(e) => setActDateLabel(e.target.value)}
                  placeholder="Contoh: Desember 2026"
                  className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={3}
                  value={actDesc}
                  maxLength={SITE_FIELD_LIMITS.activityDescription}
                  onChange={(e) => setActDesc(e.target.value)}
                  placeholder="Tuliskan ringkasan singkat kegiatan yang dilaksanakan..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                />
              </div>

              <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={actActive}
                  onChange={(e) => setActActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B1426]"
                />
                <span>Tampilkan pada slider halaman depan</span>
              </label>

              {activityError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{activityError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setActivityFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={actSaving || actUploading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {actSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{actSaving ? 'Menyimpan...' : 'Simpan Slide'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* App Add/Edit Modal */}
      {appFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-modal-title"
        >
          <form
            onSubmit={handleSaveApp}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-lg max-h-[92vh] overflow-y-auto animate-fade-slide"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h3 id="app-modal-title" className="font-display text-lg font-bold text-[#0B1426]">
                {editingAppId ? 'Edit Aplikasi' : 'Tambah Aplikasi'}
              </h3>
              <button
                type="button"
                onClick={() => setAppFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Nama Aplikasi
                  </label>
                  <input
                    type="text"
                    required
                    value={appTitle}
                    maxLength={SITE_FIELD_LIMITS.portalTitle}
                    onChange={(e) => setAppTitle(e.target.value)}
                    placeholder="Contoh: Approval Portal"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Urutan
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={appOrder}
                    onChange={(e) => setAppOrder(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Kategori
                  </label>
                  <input
                    type="text"
                    value={appCategory}
                    maxLength={SITE_FIELD_LIMITS.appCategory}
                    onChange={(e) => setAppCategory(e.target.value)}
                    placeholder="Contoh: Audit & Kepatuhan"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Teks Tombol
                  </label>
                  <input
                    type="text"
                    value={appButtonLabel}
                    maxLength={SITE_FIELD_LIMITS.portalButtonLabel}
                    onChange={(e) => setAppButtonLabel(e.target.value)}
                    placeholder="Contoh: Buka Aplikasi"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Link Tujuan (URL)
                </label>
                <input
                  type="url"
                  value={appUrl}
                  maxLength={SITE_FIELD_LIMITS.portalUrl}
                  onChange={(e) => setAppUrl(e.target.value)}
                  placeholder="https://smk2-slk.web.id/nama-repo/"
                  className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={3}
                  value={appDesc}
                  maxLength={SITE_FIELD_LIMITS.portalDescription}
                  onChange={(e) => setAppDesc(e.target.value)}
                  placeholder="Jelaskan fungsi aplikasi untuk membantu pekerjaan karyawan..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={appActive}
                    onChange={(e) => setAppActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#0B1426]"
                  />
                  <span>Tampilkan di halaman depan</span>
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={appOpenInNewTab}
                    onChange={(e) => setAppOpenInNewTab(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#0B1426]"
                  />
                  <span>Buka di tab baru</span>
                </label>
              </div>

              {appError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{appError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setAppFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={appSaving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {appSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{appSaving ? 'Menyimpan...' : 'Simpan Aplikasi'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* News Add/Edit Modal */}
      {newsFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="news-modal-admin-title"
        >
          <form
            onSubmit={handleSaveNews}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-lg max-h-[92vh] overflow-y-auto animate-fade-slide"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h3 id="news-modal-admin-title" className="font-display text-lg font-bold text-[#0B1426]">
                {editingNewsId ? 'Edit Berita' : 'Tambah Berita'}
              </h3>
              <button
                type="button"
                onClick={() => setNewsFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-[#0B1426] border border-slate-200">
                  <ResolvedImage
                    imageRef={newsImageUrl}
                    alt={newsTitle || 'Pratinjau foto berita'}
                    className="w-full h-full object-cover"
                    fallbackNode={
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300">
                        <Newspaper className="w-8 h-8 text-[#EAB308]" />
                        <span className="text-xs">Belum ada foto (opsional)</span>
                      </div>
                    }
                  />
                </div>
                <div className="mt-3 flex flex-col sm:flex-row gap-2.5">
                  <input
                    ref={newsFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleNewsFileUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={newsUploading}
                    onClick={() => newsFileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {newsUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{newsUploading ? 'Mengunggah...' : 'Unggah Foto'}</span>
                  </button>
                  <input
                    type="text"
                    value={newsImageUrl}
                    maxLength={SITE_FIELD_LIMITS.imageUrl}
                    onChange={(e) => setNewsImageUrl(e.target.value)}
                    placeholder="atau tempel URL foto https://..."
                    className="flex-1 h-10 px-3 text-xs font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Judul Berita
                  </label>
                  <input
                    type="text"
                    required
                    value={newsTitle}
                    maxLength={SITE_FIELD_LIMITS.newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    placeholder="Judul berita atau informasi..."
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Urutan
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={newsOrder}
                    onChange={(e) => setNewsOrder(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Kategori
                  </label>
                  <input
                    type="text"
                    value={newsCategory}
                    maxLength={SITE_FIELD_LIMITS.newsCategory}
                    onChange={(e) => setNewsCategory(e.target.value)}
                    placeholder="Contoh: Pengumuman · Kegiatan"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Tanggal
                  </label>
                  <input
                    type="text"
                    value={newsDateLabel}
                    maxLength={SITE_FIELD_LIMITS.newsDateLabel}
                    onChange={(e) => setNewsDateLabel(e.target.value)}
                    placeholder="Contoh: 28 Des 2026"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Ringkasan Singkat
                </label>
                <textarea
                  rows={2}
                  value={newsSummary}
                  maxLength={SITE_FIELD_LIMITS.newsSummary}
                  onChange={(e) => setNewsSummary(e.target.value)}
                  placeholder="Ringkasan yang tampil di kartu berita..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Isi Lengkap Berita
                </label>
                <textarea
                  rows={5}
                  value={newsContent}
                  maxLength={SITE_FIELD_LIMITS.newsContent}
                  onChange={(e) => setNewsContent(e.target.value)}
                  placeholder="Isi berita lengkap yang dibuka saat klik Baca selengkapnya..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Tautan Sumber Eksternal (Opsional)
                </label>
                <input
                  type="url"
                  value={newsExternalUrl}
                  maxLength={SITE_FIELD_LIMITS.portalUrl}
                  onChange={(e) => setNewsExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={newsActive}
                  onChange={(e) => setNewsActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B1426]"
                />
                <span>Tampilkan di halaman depan</span>
              </label>

              {newsError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{newsError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setNewsFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={newsSaving || newsUploading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {newsSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{newsSaving ? 'Menyimpan...' : 'Simpan Berita'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Achievement Add/Edit Modal */}
      {achFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ach-modal-admin-title"
        >
          <form
            onSubmit={handleSaveAchievement}
            className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-lg max-h-[92vh] overflow-y-auto animate-fade-slide"
          >
            <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
              <h3 id="ach-modal-admin-title" className="font-display text-lg font-bold text-[#0B1426]">
                {editingAchId ? 'Edit Pencapaian' : 'Tambah Pencapaian'}
              </h3>
              <button
                type="button"
                onClick={() => setAchFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div>
                <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-[#0B1426] border border-slate-200">
                  <ResolvedImage
                    imageRef={achImageUrl}
                    alt={achTitle || 'Pratinjau foto penghargaan'}
                    className="w-full h-full object-cover"
                    fallbackNode={
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-300">
                        <Trophy className="w-8 h-8 text-[#EAB308]" />
                        <span className="text-xs">Belum ada foto trofi / sertifikat (opsional)</span>
                      </div>
                    }
                  />
                </div>
                <div className="mt-3 flex flex-col sm:flex-row gap-2.5">
                  <input
                    ref={achFileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleAchFileUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={achUploading}
                    onClick={() => achFileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {achUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{achUploading ? 'Mengunggah...' : 'Unggah Foto'}</span>
                  </button>
                  <input
                    type="text"
                    value={achImageUrl}
                    maxLength={SITE_FIELD_LIMITS.imageUrl}
                    onChange={(e) => setAchImageUrl(e.target.value)}
                    placeholder="atau tempel URL foto https://..."
                    className="flex-1 h-10 px-3 text-xs font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Nama Penghargaan / Pencapaian
                  </label>
                  <input
                    type="text"
                    required
                    value={achTitle}
                    maxLength={SITE_FIELD_LIMITS.achievementTitle}
                    onChange={(e) => setAchTitle(e.target.value)}
                    placeholder="Contoh: Subroto Award"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Tahun
                  </label>
                  <input
                    type="text"
                    value={achYear}
                    maxLength={SITE_FIELD_LIMITS.achievementYear}
                    onChange={(e) => setAchYear(e.target.value)}
                    placeholder="Contoh: 2025"
                    className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Pemberi Penghargaan
                  </label>
                  <input
                    type="text"
                    value={achIssuer}
                    maxLength={SITE_FIELD_LIMITS.achievementIssuer}
                    onChange={(e) => setAchIssuer(e.target.value)}
                    placeholder="Contoh: Kementerian ESDM"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Kategori
                  </label>
                  <input
                    type="text"
                    value={achCategory}
                    maxLength={SITE_FIELD_LIMITS.achievementCategory}
                    onChange={(e) => setAchCategory(e.target.value)}
                    placeholder="Contoh: Penghargaan Nasional"
                    className="w-full h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Urutan Tampilan
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={achOrder}
                  onChange={(e) => setAchOrder(Number(e.target.value) || 0)}
                  className="w-32 h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Keterangan Singkat
                </label>
                <textarea
                  rows={3}
                  value={achDesc}
                  maxLength={SITE_FIELD_LIMITS.achievementDescription}
                  onChange={(e) => setAchDesc(e.target.value)}
                  placeholder="Jelaskan pencapaian atau kategori penghargaan yang diraih..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={achActive}
                  onChange={(e) => setAchActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0B1426]"
                />
                <span>Tampilkan di halaman depan</span>
              </label>

              {achievementError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{achievementError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50">
              <button
                type="button"
                onClick={() => setAchFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={achSaving || achUploading}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {achSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{achSaving ? 'Menyimpan...' : 'Simpan Pencapaian'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteAppTarget)}
        title="Hapus aplikasi?"
        description={
          deleteAppTarget
            ? `Kartu aplikasi "${deleteAppTarget.title}" akan dihapus dari halaman depan.`
            : ''
        }
        confirmLabel="Hapus Aplikasi"
        tone="danger"
        loading={deletingApp}
        onConfirm={() => void handleConfirmDeleteApp()}
        onCancel={() => setDeleteAppTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteNewsTarget)}
        title="Hapus berita?"
        description={
          deleteNewsTarget
            ? `Berita "${deleteNewsTarget.title}" akan dihapus dari halaman depan.`
            : ''
        }
        confirmLabel="Hapus Berita"
        tone="danger"
        loading={deletingNews}
        onConfirm={() => void handleConfirmDeleteNews()}
        onCancel={() => setDeleteNewsTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteAchTarget)}
        title="Hapus pencapaian?"
        description={
          deleteAchTarget
            ? `Penghargaan "${deleteAchTarget.title}" akan dihapus dari bagian Pencapaian.`
            : ''
        }
        confirmLabel="Hapus Pencapaian"
        tone="danger"
        loading={deletingAch}
        onConfirm={() => void handleConfirmDeleteAchievement()}
        onCancel={() => setDeleteAchTarget(null)}
      />

      {/* Research & Publication Modal */}
      {pubFormOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pub-modal-title"
          onClick={() => !pubSaving && setPubFormOpen(false)}
        >
          <form
            onSubmit={handleSavePublication}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-xl max-h-[92vh] overflow-y-auto animate-fade-slide"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
              <h3 id="pub-modal-title" className="font-display text-lg font-bold text-[#0B1426]">
                {editingPubId ? 'Edit Publikasi' : 'Tambah Publikasi'}
              </h3>
              <button
                type="button"
                disabled={pubSaving}
                onClick={() => setPubFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup form"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {publicationError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#991B1B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C8102E]" />
                  <span>{publicationError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Judul Paper *
                </label>
                <textarea
                  rows={3}
                  required
                  value={pubTitle}
                  maxLength={SITE_FIELD_LIMITS.publicationTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  placeholder="Masukkan judul lengkap paper..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#0B1426] resize-y"
                />
                <p className="mt-1 text-[11px] text-slate-400 text-right font-mono tabular-nums">
                  {pubTitle.length} / {SITE_FIELD_LIMITS.publicationTitle}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                  Tautan Paper (Hyperlink tombol &ldquo;Lihat&rdquo;)
                </label>
                <input
                  type="url"
                  value={pubUrl}
                  maxLength={SITE_FIELD_LIMITS.portalUrl}
                  onChange={(e) => setPubUrl(e.target.value)}
                  placeholder="https://doi.org/... atau https://ieeexplore.ieee.org/..."
                  className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Opsional. Kosongkan jika tautan belum tersedia. Harus diawali https:// atau http://.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Tahun Publikasi
                  </label>
                  <input
                    type="text"
                    value={pubYear}
                    maxLength={SITE_FIELD_LIMITS.publicationYear}
                    onChange={(e) => setPubYear(e.target.value)}
                    placeholder="Contoh: 2026"
                    className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0B1426] mb-1.5">
                    Urutan Tampil
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={pubOrder}
                    onChange={(e) => setPubOrder(Number(e.target.value) || 0)}
                    className="w-full h-10 px-3.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#0B1426]"
                  />
                </div>
                <label className="sm:col-span-2 flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pubActive}
                    onChange={(e) => setPubActive(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 accent-[#0B1426]"
                  />
                  <span>Tampilkan di halaman depan</span>
                </label>
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5 rounded-b-xl">
              <button
                type="button"
                disabled={pubSaving}
                onClick={() => setPubFormOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={pubSaving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B1426] hover:bg-[#172540] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {pubSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{pubSaving ? 'Menyimpan...' : 'Simpan Paper'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deletePubTarget)}
        title="Hapus publikasi?"
        description={
          deletePubTarget
            ? `Judul "${deletePubTarget.title}" akan dihapus dari daftar Research & Publication.`
            : ''
        }
        confirmLabel="Hapus Paper"
        tone="danger"
        loading={deletingPub}
        onConfirm={() => void handleConfirmDeletePublication()}
        onCancel={() => setDeletePubTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteActTarget)}
        title="Hapus foto kegiatan?"
        description={
          deleteActTarget
            ? `Slide "${deleteActTarget.title}" akan dihapus dari Galeri Kegiatan.`
            : ''
        }
        confirmLabel="Hapus Slide"
        tone="danger"
        loading={deletingAct}
        onConfirm={() => void handleConfirmDeleteActivity()}
        onCancel={() => setDeleteActTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteAdminTarget)}
        title="Hapus akses admin?"
        description={
          deleteAdminTarget
            ? `Akun ${deleteAdminTarget.email} tidak lagi dapat membuka Panel Admin.`
            : ''
        }
        confirmLabel="Hapus Admin"
        tone="danger"
        loading={deletingAdmin}
        onConfirm={() => void handleConfirmDeleteAdmin()}
        onCancel={() => setDeleteAdminTarget(null)}
      />
    </div>
  );
};
