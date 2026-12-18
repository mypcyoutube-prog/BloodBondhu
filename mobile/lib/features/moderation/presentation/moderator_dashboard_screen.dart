import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive_flutter/hive_flutter.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../session/session_controller.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';

class ModeratorDashboardScreen extends ConsumerStatefulWidget {
  const ModeratorDashboardScreen({super.key});

  @override
  ConsumerState<ModeratorDashboardScreen> createState() =>
      _ModeratorDashboardScreenState();
}

class _ModeratorDashboardScreenState
    extends ConsumerState<ModeratorDashboardScreen> {
  static const _cacheBox = 'moderation_cache';
  static const _cacheKey = 'stats_overview';

  StatsOverview? _cached;

  @override
  void initState() {
    super.initState();
    _loadCache();
  }

  Future<void> _loadCache() async {
    try {
      final box = await Hive.openBox(_cacheBox);
      final raw = box.get(_cacheKey);
      if (raw is Map) {
        setState(() {
          _cached = StatsOverview.fromJson(Map<String, dynamic>.from(raw));
        });
      }
    } catch (_) {
      // Cache is best-effort only.
    }
  }

  String _roleTitle(AppLocalizations l, String role) {
    switch (role) {
      case 'owner':
        return l.roleSuperAdmin;
      case 'district_moderator':
        return l.roleDistrictLeader;
      case 'volunteer':
        return l.roleDistrictAssistant;
      case 'upazila_moderator':
        return l.roleUpazilaMod;
      case 'union_mod':
        return l.roleUnionMod;
      default:
        return role;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final roleSnapshot = ref.watch(myActiveRoleProvider);
    final can = ref.watch(canProvider);
    final statsAsync = ref.watch(statsOverviewProvider);

    final stats = statsAsync.asData?.value ?? _cached;

    return Scaffold(
      appBar: AppBar(title: Text(l.moderatorArea)),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(statsOverviewProvider);
          try {
            final fresh =
                await ref.read(moderationRepositoryProvider).overview();
            final box = await Hive.openBox(_cacheBox);
            await box.put(_cacheKey, {
              'donors': fresh.donors,
              'verified_donors': fresh.verifiedDonors,
              'open_requests': fresh.openRequests,
              'fulfilled_this_month': fresh.fulfilledThisMonth,
              'pending_assignment_approvals': fresh.pendingAssignmentApprovals,
              'pending_delete_requests': fresh.pendingDeleteRequests,
              'open_reports': fresh.openReports,
            });
            setState(() => _cached = fresh);
          } catch (_) {
            // Keep showing the cached values.
          }
        },
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (roleSnapshot != null) ...[
              Row(
                children: [
                  const Icon(Icons.verified_user, color: Colors.redAccent),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '${_roleTitle(l, roleSnapshot.role)}'
                      '${roleSnapshot.areaLabel.isEmpty ? '' : ' — ${roleSnapshot.areaLabel}'}',
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
            ],
            if (stats != null)
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 2.2,
                children: [
                  _StatCard(label: l.statDonors, value: stats.donors),
                  _StatCard(
                      label: l.statOpenRequests, value: stats.openRequests),
                  _StatCard(
                      label: l.statFulfilledMonth,
                      value: stats.fulfilledThisMonth),
                  _StatCard(label: l.statOpenReports, value: stats.openReports),
                  _StatCard(
                      label: l.statPending,
                      value: stats.pendingAssignmentApprovals +
                          stats.pendingDeleteRequests),
                  _StatCard(
                      label: l.statVerifiedDonors, value: stats.verifiedDonors),
                ],
              )
            else if (statsAsync.isLoading)
              const Center(
                  child: Padding(
                padding: EdgeInsets.all(32),
                child: CircularProgressIndicator(),
              )),
            const SizedBox(height: 16),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 8,
              crossAxisSpacing: 8,
              childAspectRatio: 2.6,
              children: [
                _QuickTile(
                    icon: Icons.list_alt,
                    label: l.quickNewRequests,
                    onTap: () => context.push('/moderator/requests')),
                if (can('viewReports'))
                  _QuickTile(
                      icon: Icons.flag,
                      label: l.quickReportedPosts,
                      onTap: () => context.push('/moderator/reports')),
                if (can('viewUsers'))
                  _QuickTile(
                      icon: Icons.people,
                      label: l.quickUsers,
                      onTap: () => context.push('/moderator/users')),
                _QuickTile(
                    icon: Icons.badge,
                    label: l.quickAppointments,
                    onTap: () => context.push('/moderator/appointments')),
                if (can('createBroadcast'))
                  _QuickTile(
                      icon: Icons.campaign,
                      label: l.quickBroadcast,
                      onTap: () => context.push('/moderator/broadcast')),
                if (can('createEvent'))
                  _QuickTile(
                      icon: Icons.event,
                      label: l.quickEvents,
                      onTap: () => context.push('/moderator/events')),
                if (can('viewAudit'))
                  _QuickTile(
                      icon: Icons.history,
                      label: l.quickActivityLog,
                      onTap: () => context.push('/moderator/audit')),
                if (can('manageHospital'))
                  _QuickTile(
                      icon: Icons.local_hospital,
                      label: l.quickHospitals,
                      onTap: () => context.push('/moderator/hospitals')),
              ],
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    const Icon(Icons.web, size: 20, color: Colors.grey),
                    const SizedBox(width: 8),
                    Expanded(child: Text(l.approveOnWeb)),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  const _StatCard({required this.label, required this.value});

  final String label;
  final int value;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(10),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('$value',
                style: Theme.of(context)
                    .textTheme
                    .headlineSmall
                    ?.copyWith(fontWeight: FontWeight.bold)),
            Text(label,
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: Colors.grey)),
          ],
        ),
      ),
    );
  }
}

class _QuickTile extends StatelessWidget {
  const _QuickTile(
      {required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(
            children: [
              Icon(icon, size: 22, color: Colors.redAccent),
              const SizedBox(width: 8),
              Expanded(
                  child: Text(label,
                      maxLines: 2, overflow: TextOverflow.ellipsis)),
            ],
          ),
        ),
      ),
    );
  }
}
