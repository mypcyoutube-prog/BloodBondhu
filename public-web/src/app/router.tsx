import { useEffect, useState } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import { BrandSplash } from '@/components/BrandSplash';
import { MaintenancePage } from '@/pages/MaintenancePage';
import { API_BASE_URL } from '@/lib/constants';
import { HomePage } from '@/pages/HomePage';
import { DonorsPage } from '@/pages/DonorsPage';
import { DonorDetailPage } from '@/pages/DonorDetailPage';
import { RequestsPage } from '@/pages/RequestsPage';
import { RequestDetailPage } from '@/pages/RequestDetailPage';
import { RequestBloodPage } from '@/pages/RequestBloodPage';
import { HospitalsPage } from '@/pages/HospitalsPage';
import { EventsPage } from '@/pages/EventsPage';
import { NoticesPage } from '@/pages/NoticesPage';
import { NoticeDetailPage } from '@/pages/NoticeDetailPage';
import { LearnPage } from '@/pages/LearnPage';
import { AboutPage } from '@/pages/AboutPage';
import { VolunteerPage } from '@/pages/VolunteerPage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { TermsPage } from '@/pages/TermsPage';
import { DeleteAccountPage } from '@/pages/DeleteAccountPage';
import { DownloadPage } from '@/pages/DownloadPage';
import { LoginPage } from '@/pages/LoginPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { AccountPage } from '@/pages/AccountPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<{ maintenance: boolean; message?: string } | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(`${API_BASE_URL}/public/app-config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (alive && json?.data) {
          setConfig({ maintenance: !!json.data.maintenance, message: json.data.message ?? undefined });
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  if (config === null) return <BrandSplash />;
  if (config.maintenance) return <MaintenancePage message={config.message} />;
  return <>{children}</>;
}

export const router = createBrowserRouter([
  {
    element: (
      <MaintenanceGate>
        <Layout />
      </MaintenanceGate>
    ),
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/donors', element: <DonorsPage /> },
      { path: '/donors/:id', element: <DonorDetailPage /> },
      { path: '/requests', element: <RequestsPage /> },
      { path: '/requests/:id', element: <RequestDetailPage /> },
      { path: '/request-blood', element: <RequestBloodPage /> },
      { path: '/hospitals', element: <HospitalsPage /> },
      { path: '/events', element: <EventsPage /> },
      { path: '/notices', element: <NoticesPage /> },
      { path: '/notices/:id', element: <NoticeDetailPage /> },
      { path: '/learn', element: <LearnPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/volunteer', element: <VolunteerPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/terms', element: <TermsPage /> },
      { path: '/delete-account', element: <DeleteAccountPage /> },
      { path: '/download', element: <DownloadPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/account', element: <AccountPage /> },
      { path: '*', element: <NotFoundPage /> }
    ]
  }
]);
