import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AdminLoginScreen } from './components/AdminLoginScreen';
import { AdminPanel } from './components/AdminPanel';
import { ToastContainer } from './components/ToastContainer';
import { initAuthListener, signOutAdmin, testConnection } from './lib/firebase';
import {
  checkIsAuthorizedAdmin,
  fetchPublicAchievements,
  fetchPublicActivities,
  fetchPublicApps,
  fetchPublicNews,
  fetchSiteConfig,
} from './services/siteConfigService';
import {
  ActivitySlide,
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_ACTIVITIES,
  DEFAULT_SITE_CONFIG,
  SiteAchievementItem,
  SiteAppItem,
  SiteConfig,
  SiteNewsItem,
  ToastMessage,
} from './types/site';

type RouteView = 'landing' | 'admin';

function readRouteFromHash(): RouteView {
  if (typeof window === 'undefined') return 'landing';
  return window.location.hash === '#admin' ? 'admin' : 'landing';
}

const AppShell: React.FC = () => {
  const [route, setRoute] = useState<RouteView>(readRouteFromHash);
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [apps, setApps] = useState<SiteAppItem[]>([]);
  const [activities, setActivities] = useState<ActivitySlide[]>(DEFAULT_ACTIVITIES);
  const [news, setNews] = useState<SiteNewsItem[]>([]);
  const [achievements, setAchievements] = useState<SiteAchievementItem[]>(DEFAULT_ACHIEVEMENTS);
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);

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

  // Load landing config, dynamic apps, news, achievements & published activity slides once on boot
  useEffect(() => {
    let active = true;
    void testConnection();
    Promise.all([
      fetchSiteConfig(),
      fetchPublicActivities(),
      fetchPublicNews(),
      fetchPublicAchievements(),
    ])
      .then(
        async ([
          { config: loaded },
          { activities: loadedActs },
          { news: loadedNews },
          { achievements: loadedAchievements },
        ]) => {
          const { apps: loadedApps } = await fetchPublicApps(loaded);
          if (!active) return;
          setConfig(loaded);
          setActivities(loadedActs);
          setNews(loadedNews);
          setAchievements(loadedAchievements);
          setApps(loadedApps);
        }
      )
      .finally(() => {
        if (active) setIsLoadingConfig(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(readRouteFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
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
          onConfigSaved={setConfig}
          onAppsChanged={setApps}
          onActivitiesChanged={setActivities}
          onNewsChanged={setNews}
          onAchievementsChanged={setAchievements}
          onBackToSite={navigateToSite}
          onSignOut={() => void handleSignOut()}
          pushToast={pushToast}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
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
        isLoadingConfig={isLoadingConfig}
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
