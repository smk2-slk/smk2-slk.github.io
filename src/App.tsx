import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AdminLoginScreen } from './components/AdminLoginScreen';
import { AdminPanel } from './components/AdminPanel';
import { ToastContainer } from './components/ToastContainer';
import { initAuthListener, signOutAdmin, testConnection } from './lib/firebase';
import {
  buildDefaultAppsFromConfig,
  checkIsAuthorizedAdmin,
  fetchPublicAchievements,
  fetchPublicActivities,
  fetchPublicApps,
  fetchPublicNews,
  fetchPublicPublications,
  fetchSiteConfig,
} from './services/siteConfigService';
import {
  ActivitySlide,
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_ACTIVITIES,
  DEFAULT_PUBLICATIONS,
  DEFAULT_SITE_CONFIG,
  SiteAchievementItem,
  SiteAppItem,
  SiteConfig,
  SiteNewsItem,
  SitePublicationItem,
  ToastMessage,
} from './types/site';
import { loadPublicSnapshot, savePublicSnapshot } from './utils/siteCache';

type RouteView = 'landing' | 'admin';

const VALID_HASHES = new Set([
  '#admin',
  '#beranda',
  '#visi-misi',
  '#orgchart',
  '#pencapaian',
  '#berita',
  '#kegiatan',
  '#aplikasi',
  '#research',
  '#profil',
  '#kontak',
]);

function readRouteFromHash(): RouteView {
  if (typeof window === 'undefined') return 'landing';
  return window.location.hash === '#admin' ? 'admin' : 'landing';
}

const AppShell: React.FC = () => {
  const [cachedInitial] = useState(() => loadPublicSnapshot());
  const [route, setRoute] = useState<RouteView>(readRouteFromHash);
  const [config, setConfig] = useState<SiteConfig>(
    () => cachedInitial?.config ?? DEFAULT_SITE_CONFIG
  );
  const [apps, setApps] = useState<SiteAppItem[]>(() => cachedInitial?.apps ?? []);
  const [activities, setActivities] = useState<ActivitySlide[]>(
    () => cachedInitial?.activities ?? DEFAULT_ACTIVITIES
  );
  const [news, setNews] = useState<SiteNewsItem[]>(() => cachedInitial?.news ?? []);
  const [achievements, setAchievements] = useState<SiteAchievementItem[]>(
    () => cachedInitial?.achievements ?? DEFAULT_ACHIEVEMENTS
  );
  const [publications, setPublications] = useState<SitePublicationItem[]>(() =>
    cachedInitial?.publications && cachedInitial.publications.length > 0
      ? cachedInitial.publications
      : DEFAULT_PUBLICATIONS
  );
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [hasResolvedData, setHasResolvedData] = useState(() => Boolean(cachedInitial));
  const hasServerDataRef = useRef(Boolean(cachedInitial));

  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (title: string, message: string, severity: ToastMessage['severity'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { id, title, message, severity }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Load landing config, dynamic apps, news, achievements & published activity slides in parallel
  useEffect(() => {
    let active = true;
    void testConnection();
    Promise.all([
      fetchSiteConfig(),
      fetchPublicActivities(),
      fetchPublicNews(),
      fetchPublicAchievements(),
      fetchPublicApps(DEFAULT_SITE_CONFIG),
      fetchPublicPublications(),
    ])
      .then(
        ([
          configRes,
          actsRes,
          newsRes,
          achRes,
          appsRes,
          pubRes,
        ]) => {
          if (!active) return;

          const nextConfig =
            configRes.fromServer || !cachedInitial ? configRes.config : cachedInitial.config;
          const nextActivities =
            actsRes.fromServer || !cachedInitial ? actsRes.activities : cachedInitial.activities;
          const nextNews =
            newsRes.fromServer || !cachedInitial ? newsRes.news : cachedInitial.news;
          const nextAchievements =
            achRes.fromServer || !cachedInitial ? achRes.achievements : cachedInitial.achievements;
          const nextApps = appsRes.fromServer
            ? appsRes.apps
            : cachedInitial
              ? cachedInitial.apps
              : buildDefaultAppsFromConfig(nextConfig).filter((item) => item.active);
          const nextPublications = pubRes.fromServer
            ? pubRes.publications
            : cachedInitial?.publications && cachedInitial.publications.length > 0
              ? cachedInitial.publications
              : pubRes.publications;

          setConfig(nextConfig);
          setActivities(nextActivities);
          setNews(nextNews);
          setAchievements(nextAchievements);
          setApps(nextApps);
          setPublications(nextPublications);

          if (
            configRes.fromServer ||
            appsRes.fromServer ||
            newsRes.fromServer ||
            actsRes.fromServer ||
            achRes.fromServer ||
            pubRes.fromServer
          ) {
            hasServerDataRef.current = true;
            savePublicSnapshot({
              config: nextConfig,
              apps: nextApps,
              activities: nextActivities,
              news: nextNews,
              achievements: nextAchievements,
              publications: nextPublications,
            });
          }
        }
      )
      .finally(() => {
        if (active) {
          setHasResolvedData(true);
          setIsLoadingConfig(false);
        }
      });
    return () => {
      active = false;
    };
  }, [cachedInitial]);

  // Keep local snapshot in sync immediately after admin edits
  useEffect(() => {
    if (isLoadingConfig || !hasServerDataRef.current) return;
    savePublicSnapshot({ config, apps, activities, news, achievements, publications });
  }, [config, apps, activities, news, achievements, publications, isLoadingConfig]);

  useEffect(() => {
    const normalizeUrl = () => {
      const { hostname, pathname, search, hash } = window.location;
      const isCustomDomain = hostname === 'smk2-slk.web.id' || hostname === 'www.smk2-slk.web.id';
      const needsPathReset = pathname === '/index.html' || (isCustomDomain && pathname !== '/');
      const needsHashReset = Boolean(hash && !VALID_HASHES.has(hash));
      if (needsPathReset || needsHashReset) {
        const nextHash = hash && VALID_HASHES.has(hash) ? hash : '';
        window.history.replaceState(
          null,
          '',
          `${needsPathReset ? '/' : pathname}${needsPathReset ? '' : search}${nextHash}`
        );
      }
      setRoute(readRouteFromHash());
    };
    normalizeUrl();
    window.addEventListener('hashchange', normalizeUrl);
    return () => window.removeEventListener('hashchange', normalizeUrl);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuthListener((user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!currentUser) {
      setIsAdmin(false);
      setIsOwner(false);
      setAccessDeniedReason(null);
      setCheckingAdmin(false);
      return;
    }

    let active = true;
    setCheckingAdmin(true);
    checkIsAuthorizedAdmin(currentUser.email, currentUser.emailVerified)
      .then((res) => {
        if (!active) return;
        setIsAdmin(res.isAdmin);
        setIsOwner(res.isOwner);
        setAccessDeniedReason(
          res.isAdmin
            ? null
            : 'Akun Google ini belum terdaftar sebagai admin website. Hubungi Admin Utama untuk mendapatkan akses.'
        );
      })
      .catch(() => {
        if (!active) return;
        setIsAdmin(false);
        setIsOwner(false);
        setAccessDeniedReason('Gagal memverifikasi hak akses admin. Silakan coba masuk kembali.');
      })
      .finally(() => {
        if (active) setCheckingAdmin(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, currentUser]);

  const navigateToSite = useCallback(() => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setRoute('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutAdmin();
    navigateToSite();
    pushToast('Berhasil keluar', 'Sesi admin telah ditutup.', 'info');
  }, [navigateToSite, pushToast]);

  if (route === 'admin') {
    if (!authReady || checkingAdmin) {
      return (
        <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center gap-4 p-4">
          <img
            src="./assets/sks-esdm-logos.png"
            alt="PT. SKS Listrik Kalimantan | Kementerian ESDM"
            className="h-10 w-auto object-contain"
          />
          <p className="text-sm font-medium text-slate-600">Memeriksa akses Panel Admin...</p>
        </div>
      );
    }

    if (!currentUser || !isAdmin) {
      return (
        <AdminLoginScreen
          currentUser={currentUser}
          accessDeniedReason={accessDeniedReason}
          onBackToSite={navigateToSite}
        />
      );
    }

    return (
      <>
        <AdminPanel
          currentUser={currentUser}
          isOwner={isOwner}
          config={config}
          apps={apps}
          activities={activities}
          news={news}
          achievements={achievements}
          publications={publications}
          onConfigSaved={setConfig}
          onAppsChanged={setApps}
          onActivitiesChanged={setActivities}
          onNewsChanged={setNews}
          onAchievementsChanged={setAchievements}
          onPublicationsChanged={setPublications}
          onBackToSite={navigateToSite}
          onSignOut={() => void handleSignOut()}
          pushToast={pushToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!hasResolvedData) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
        <div className="h-1 w-full esdm-ribbon" aria-hidden="true" />
        <div className="flex-1 flex flex-col items-center justify-center gap-5 px-5 text-center">
          <img
            src="./assets/sks-esdm-logos.png"
            alt="PT. SKS Listrik Kalimantan dan Kementerian ESDM"
            className="h-10 sm:h-11 w-auto object-contain select-none"
            draggable={false}
          />
          <div className="w-40 h-1 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
            <div className="h-full w-1/2 rounded-full bg-[#0B1426] animate-pulse" />
          </div>
          <p className="text-sm font-medium text-slate-600">Memuat Portal SMK2...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <LandingPage
        config={config}
        apps={apps}
        activities={activities}
        news={news}
        achievements={achievements}
        publications={publications}
        isLoadingConfig={isLoadingConfig && !cachedInitial}
      />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
