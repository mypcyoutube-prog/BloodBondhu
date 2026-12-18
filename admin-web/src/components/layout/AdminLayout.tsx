import * as React from 'react';
import { Outlet, useNavigate, NavLink } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  UserCog,
  Trash2,
  Flag,
  Megaphone,
  CalendarDays,
  Building2,
  ScrollText,
  Settings,
  LogOut,
  Moon,
  Sun,
  ChevronLeft,
  Menu,
  Languages,
  AlertTriangle,
  BellRing,
  Home,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { IDLE_TIMEOUT_MS, IDLE_WARNING_MS } from '@/lib/constants';
import { getSession, clearSession, subscribe } from '@/lib/auth-store';
import { highestRole, canPage, type Page } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { allApis } from '@/app/store';

const NAV: { page: Page; to: string; icon: React.ElementType }[] = [
  { page: 'dashboard', to: '/', icon: LayoutDashboard },
  { page: 'requests', to: '/requests', icon: ClipboardList },
  { page: 'users', to: '/users', icon: Users },
  { page: 'appointments', to: '/appointments', icon: UserCog },
  { page: 'deleteRequests', to: '/delete-requests', icon: Trash2 },
  { page: 'reports', to: '/reports', icon: Flag },
  { page: 'broadcasts', to: '/broadcasts', icon: Megaphone },
  { page: 'events', to: '/events', icon: CalendarDays },
  { page: 'notices', to: '/notices', icon: BellRing },
  { page: 'hospitals', to: '/hospitals', icon: Building2 },
  { page: 'homeContent', to: '/home-content', icon: Home },
  { page: 'notificationLogs', to: '/notification-logs', icon: BellRing },
  { page: 'auditLogs', to: '/audit-logs', icon: ScrollText },
  { page: 'settings', to: '/settings', icon: Settings },
];

export function AdminLayout() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [dark, setDark] = React.useState(() => document.documentElement.classList.contains('dark'));
  const [session, setSessionState] = React.useState(getSession());
  const [idleWarn, setIdleWarn] = React.useState(false);

  React.useEffect(() => subscribe(() => setSessionState(getSession())), []);

  const role = highestRole((session?.roles ?? []).filter((r) => r.status === 'active').map((r) => r.role));

  const areaLabel = React.useMemo(() => {
    if (!session) return '';
    const active = session.roles.find((r) => r.status === 'active');
    if (!active) return '';
    const lang = i18n.language.startsWith('bn') ? 'bn' : 'en';
    if (active.scope_type === 'country') return t('area.country');
    const parts: string[] = [];
    if (active.union_bn) parts.push(String((lang === 'bn' ? active.union_bn : active.union_en) ?? ''));
    if (active.upazila_bn) parts.push(String((lang === 'bn' ? active.upazila_bn : active.upazila_en) ?? ''));
    if (active.district_bn) parts.push(String((lang === 'bn' ? active.district_bn : active.district_en) ?? ''));
    return parts.join(', ');
  }, [session, i18n.language, t]);

  const navItems = NAV.filter((n) => canPage(role, n.page));

  React.useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('admin-theme', dark ? 'dark' : 'light');
  }, [dark]);

  const logout = React.useCallback(() => {
    clearSession();
    allApis.forEach((a) => dispatch(a.util.resetApiState()));
    navigate('/login');
  }, [dispatch, navigate]);

  React.useEffect(() => {
    let lastActivity = Date.now();
    let warned = false;
    const onActivity = () => {
      lastActivity = Date.now();
      if (warned) {
        warned = false;
        setIdleWarn(false);
      }
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((e) => document.addEventListener(e, onActivity, { passive: true }));
    const timer = setInterval(() => {
      const idle = Date.now() - lastActivity;
      if (idle >= IDLE_TIMEOUT_MS) {
        logout();
        return;
      }
      if (idle >= IDLE_TIMEOUT_MS - IDLE_WARNING_MS && !warned) {
        warned = true;
        setIdleWarn(true);
      }
    }, 15000);
    return () => {
      events.forEach((e) => document.removeEventListener(e, onActivity));
      clearInterval(timer);
    };
  }, [logout]);

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        className={cn(
          'hidden border-r bg-card md:flex md:flex-col md:transition-all',
          collapsed ? 'w-16' : 'w-64'
        )}
      >
        <div className="flex h-14 items-center justify-between border-b px-4">
          {!collapsed ? <span className="font-bold text-primary">BloodBD</span> : null}
          <Button variant="ghost" size="icon" onClick={() => setCollapsed(!collapsed)} aria-label="toggle sidebar">
            <ChevronLeft className={cn('h-4 w-4 transition-transform', collapsed && 'rotate-180')} />
          </Button>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label="main">
          {navItems.map(({ page, to, icon: Icon }) => (
            <NavLink
              key={page}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium',
                  isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted'
                )
              }
              title={collapsed ? t(`nav.${page}`) : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed ? <span className="truncate">{t(`nav.${page}`)}</span> : null}
            </NavLink>
          ))}
        </nav>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-64 border-r bg-card p-2">
            <div className="mb-2 px-3 py-2 font-bold text-primary">BloodBD</div>
            <nav className="space-y-1" aria-label="mobile main">
              {navItems.map(({ page, to, icon: Icon }) => (
                <NavLink
                  key={page}
                  to={to}
                  end={to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium',
                      isActive ? 'bg-primary/10 text-primary' : 'text-muted-foreground'
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  {t(`nav.${page}`)}
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b bg-background px-4">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobileOpen(true)} aria-label="open menu">
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{role ? t(`role.${role}`) : ''}</div>
              {areaLabel ? <div className="truncate text-xs text-muted-foreground">{areaLabel}</div> : null}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => i18n.changeLanguage(i18n.language.startsWith('bn') ? 'en' : 'bn')}
              aria-label="switch language"
              title="বাংলা / English"
            >
              <Languages className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setDark(!dark)} aria-label="toggle dark mode">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon" onClick={logout} aria-label={t('common.logout')}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {idleWarn ? (
          <div className="flex items-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4" />
            {t('common.idleWarning')}
          </div>
        ) : null}

        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
