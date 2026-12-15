import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { locName, sortByName } from '@/lib/locations';
import {
  Droplets,
  BadgeCheck,
  ClipboardList,
  CheckCircle2,
  UserCog,
  Flag,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useRole } from '@/app/hooks';
import {
  useOverviewQuery,
  useTimeseriesQuery,
  useBloodGroupsQuery,
  useByAreaQuery,
  useModeratorsQuery,
} from '@/api/statsApi';
import { StatCard } from '@/components/StatCard';
import { Card, CardContent, CardHeader, CardTitle, Table, Th, Td, Skeleton } from '@/components/ui/card';
import { EmptyState, TableSkeleton } from '@/components/EmptyState';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/utils';


export function DashboardPage() {
  const { t, i18n } = useTranslation();
  const role = useRole();
  const locale = i18n.language.startsWith('bn') ? 'bn-BD' : 'en-US';
  const overview = useOverviewQuery();
  const requestsTs = useTimeseriesQuery({ metric: 'requests', days: 30 });
  const donationsTs = useTimeseriesQuery({ metric: 'donations', days: 30 });
  const bloodGroups = useBloodGroupsQuery({});
  const [areaLevel, setAreaLevel] = React.useState<'district' | 'upazila' | 'union'>('district');
  const byArea = useByAreaQuery({ level: areaLevel });
  const moderators = useModeratorsQuery();

  const o = overview.data;
  const ts = (requestsTs.data?.items ?? []).map((r, i) => ({
    day: r.day,
    requests: r.count,
    donations: donationsTs.data?.items?.[i]?.count ?? 0,
  }));

  const shortage = (bloodGroups.data?.items ?? [])
    .filter((g) => g.count <= 5)
    .map((g) => g.blood_group);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t('dashboard.title')}</h1>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatCard
          loading={overview.isLoading}
          icon={<Droplets className="h-6 w-6" />}
          label={t('dashboard.donors')}
          value={formatNumber(o?.donors, locale)}
        />
        <StatCard
          loading={overview.isLoading}
          icon={<BadgeCheck className="h-6 w-6" />}
          label={t('dashboard.verifiedDonors')}
          value={formatNumber(o?.verified_donors, locale)}
        />
        <StatCard
          loading={overview.isLoading}
          icon={<ClipboardList className="h-6 w-6" />}
          label={t('dashboard.openRequests')}
          value={formatNumber(o?.open_requests, locale)}
        />
        <StatCard
          loading={overview.isLoading}
          icon={<CheckCircle2 className="h-6 w-6" />}
          label={t('dashboard.fulfilledThisMonth')}
          value={formatNumber(o?.fulfilled_this_month, locale)}
        />
        <StatCard
          loading={overview.isLoading}
          icon={<UserCog className="h-6 w-6" />}
          tone="warning"
          label={t('dashboard.pendingApprovals')}
          value={formatNumber(o?.pending_assignment_approvals, locale)}
        />
        <StatCard
          loading={overview.isLoading}
          icon={<Flag className="h-6 w-6" />}
          tone="danger"
          label={t('dashboard.openReports')}
          value={formatNumber(o?.open_reports, locale)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            {t('dashboard.otpHealth')}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            loading={overview.isLoading}
            label={t('dashboard.otpSentToday')}
            value={formatNumber(o?.otp_sent_today, locale)}
          />
          <StatCard
            loading={overview.isLoading}
            label={t('dashboard.otpVerifiedToday')}
            value={formatNumber(o?.otp_verified_today, locale)}
          />
          <StatCard
            loading={overview.isLoading}
            label={t('dashboard.otpSuccessRate')}
            value={o?.otp_success_rate == null ? '—' : `${o.otp_success_rate}%`}
          />
          <StatCard
            loading={overview.isLoading}
            tone="warning"
            label={t('dashboard.otpExpiredToday')}
            value={formatNumber(o?.otp_expired_today, locale)}
          />
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.requestsOverTime')}</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {requestsTs.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ts}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" fontSize={11} tickFormatter={(v: string) => v.slice(5)} />
                  <YAxis fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Area type="monotone" dataKey="requests" stroke="#c62828" fill="#c6282822" />
                  <Area type="monotone" dataKey="donations" stroke="#2e7d32" fill="#2e7d3222" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.donorsByGroup')}</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {bloodGroups.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={bloodGroups.data?.items ?? []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="blood_group" fontSize={12} />
                  <YAxis fontSize={11} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#c62828" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {shortage.length > 0 ? (
        <div className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{t('dashboard.shortage')}</p>
            <p className="text-sm text-amber-700 dark:text-amber-400">{shortage.join(', ')}</p>
          </div>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>{t('dashboard.byArea')}</CardTitle>
          {role === 'super_admin' ? (
            <div className="flex gap-1">
              {(['district', 'upazila', 'union'] as const).map((lv) => (
                <Button
                  key={lv}
                  size="sm"
                  variant={areaLevel === lv ? 'default' : 'outline'}
                  onClick={() => setAreaLevel(lv)}
                >
                  {t(`area.${lv}`)}
                </Button>
              ))}
            </div>
          ) : null}
        </CardHeader>
        <CardContent>
          {byArea.isLoading ? (
            <TableSkeleton />
          ) : (byArea.data?.items ?? []).length === 0 ? (
            <EmptyState title={t('dashboard.byArea')} />
          ) : (
            <Table>
              <thead className="border-b bg-muted/50">
                <tr>
                  <Th>{t('area.district')}</Th>
                  <Th>{t('dashboard.donors')}</Th>
                  <Th>{t('nav.requests')}</Th>
                  <Th>{t('dashboard.fulfilledThisMonth')}</Th>
                </tr>
              </thead>
              <tbody>
                {sortByName(byArea.data?.items ?? []).map((a) => (
                  <tr key={a.id} className="border-b">
                    <Td>{locName(a)}</Td>
                    <Td>{formatNumber(a.donors, locale)}</Td>
                    <Td>{formatNumber(a.requests, locale)}</Td>
                    <Td>{formatNumber(a.fulfilled, locale)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {role === 'super_admin' || role === 'district_leader' ? (
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.moderatorActivity')}</CardTitle>
          </CardHeader>
          <CardContent>
            {moderators.isLoading ? (
              <TableSkeleton />
            ) : (moderators.data?.items ?? []).length === 0 ? (
              <EmptyState title={t('dashboard.noModeratorActivity')} />
            ) : (
              <Table>
                <thead className="border-b bg-muted/50">
                  <tr>
                    <Th>{t('common.name')}</Th>
                    <Th>{t('appointments.role')}</Th>
                    <Th>{t('auditLogs.action')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {(moderators.data?.items ?? []).map((m) => (
                    <tr key={m.user_id} className="border-b">
                      <Td>{m.name}</Td>
                      <Td>{t(`role.${m.role}`, m.role)}</Td>
                      <Td>{formatNumber(m.actions, locale)}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
