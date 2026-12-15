import * as React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Droplet, Languages, LogOut, Menu, X } from 'lucide-react';
import { useSession } from '@/app/hooks';
import { clearSession } from '@/lib/auth-store';
import { PLAY_STORE_URL } from '@/lib/constants';
import { Button } from './ui';

const LINKS = [
  { to: '/donors', key: 'nav.donors' },
  { to: '/requests', key: 'nav.requests' },
  { to: '/hospitals', key: 'nav.hospitals' },
  { to: '/notices', key: 'nav.notices' },
  { to: '/events', key: 'nav.events' },
  { to: '/learn', key: 'nav.learn' },
  { to: '/about', key: 'nav.about' }
];

export function Layout() {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);

  const logout = () => {
    clearSession();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <header className="sticky top-0 z-40 border-b bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-primary">
            <Droplet className="h-6 w-6" aria-hidden="true" />
            BloodBD
          </Link>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="main">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm font-medium ${
                    isActive ? 'text-primary' : 'text-gray-600 hover:text-gray-900'
                  }`
                }
              >
                {t(l.key)}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="default"
              aria-label={t('common.language')}
              onClick={() => {
                const next = i18n.language.startsWith('bn') ? 'en' : 'bn';
                i18n.changeLanguage(next);
                localStorage.setItem('web-lang', next);
                document.documentElement.lang = next;
              }}
            >
              <Languages className="h-4 w-4" />
            </Button>
            {session ? (
              <>
                <Link to="/account" className="rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:text-gray-900">
                  {t('nav.account')}
                </Link>
                <Button variant="ghost" onClick={logout} aria-label={t('nav.logout')}>
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className="rounded-md px-3 py-2 text-sm font-medium text-gray-700 hover:text-gray-900">
                  {t('nav.login')}
                </Link>
                <Link to="/register">
                  <Button size="default" variant="outline">
                    {t('nav.register')}
                  </Button>
                </Link>
                <Link to="/request-blood" className="hidden sm:block">
                  <Button size="default">{t('nav.requestBlood')}</Button>
                </Link>
              </>
            )}
            <button
              className="rounded-md p-2 lg:hidden"
              aria-label="menu"
              onClick={() => setOpen(!open)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open ? (
          <nav className="border-t bg-white p-2 lg:hidden" aria-label="mobile">
            {LINKS.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                className="block rounded-md px-3 py-2 text-sm font-medium text-gray-700"
              >
                {t(l.key)}
              </Link>
            ))}
            <div className="flex gap-2 px-3 py-2">
              <Link to="/login" onClick={() => setOpen(false)} className="flex-1">
                <Button variant="outline" className="w-full">{t('nav.login')}</Button>
              </Link>
              <Link to="/register" onClick={() => setOpen(false)} className="flex-1">
                <Button className="w-full">{t('nav.register')}</Button>
              </Link>
            </div>
            <Link
              to="/request-blood"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium text-primary"
            >
              {t('nav.requestBlood')}
            </Link>
          </nav>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t bg-white">
        <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 sm:grid-cols-3">
          <div>
            <p className="flex items-center gap-2 font-bold text-primary">
              <Droplet className="h-5 w-5" aria-hidden="true" />
              BloodBD
            </p>
            <p className="mt-2 text-sm text-gray-500">{t('footer.rights')}</p>
          </div>
          <nav className="text-sm" aria-label="footer">
            <ul className="space-y-2 text-gray-600">
              <li><Link to="/privacy" className="hover:text-gray-900">{t('footer.privacy')}</Link></li>
              <li><Link to="/terms" className="hover:text-gray-900">{t('footer.terms')}</Link></li>
              <li><Link to="/delete-account" className="hover:text-gray-900">{t('footer.deleteAccount')}</Link></li>
            </ul>
          </nav>
          <nav className="text-sm" aria-label="footer 2">
            <ul className="space-y-2 text-gray-600">
              <li><Link to="/about" className="hover:text-gray-900">{t('footer.contact')}</Link></li>
              <li><Link to="/volunteer" className="hover:text-gray-900">{t('footer.volunteer')}</Link></li>
              <li><a href={PLAY_STORE_URL} className="hover:text-gray-900" rel="noopener">{t('nav.download')}</a></li>
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}
