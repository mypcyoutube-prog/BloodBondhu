import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../../profile/data/profile_models.dart';
import '../../requests/data/request_models.dart';
import '../../requests/data/request_repository.dart';
import '../../requests/presentation/requests_providers.dart';
import '../../requests/presentation/request_card.dart';
import '../../session/session_controller.dart';
import 'home_provider.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final user = ref.watch(sessionProvider).user;
    final filter = ref.watch(homeFilterProvider).withArea(
          districtId: user?.districtId,
          upazilaId: user?.upazilaId,
          unionId: user?.unionId,
        );
    final feed = ref.watch(feedProvider(filter));
    final stats = ref.watch(publicStatsProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(l.homeTitle),
        actions: [
          IconButton(
            tooltip: l.filter,
            icon: const Icon(Icons.filter_list),
            onPressed: () => _showFilterSheet(context, ref, filter),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.read(feedProvider(filter).notifier).refresh(),
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(child: _sosCard(context)),
            SliverToBoxAdapter(
              child: stats.when(
                data: (s) => _statsStrip(context, l, s),
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
              ),
            ),
            if (feed.fromCache)
              SliverToBoxAdapter(
                child: Container(
                  color: Colors.amber.shade700,
                  padding:
                      const EdgeInsets.symmetric(vertical: 6, horizontal: 16),
                  child: Text(l.savedOffline,
                      style: const TextStyle(color: Colors.white)),
                ),
              ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                child: Text(l.requestsInArea,
                    style: Theme.of(context).textTheme.titleMedium),
              ),
            ),
            if (feed.loading && feed.items.isEmpty)
              const SliverFillRemaining(
                  child: Center(child: CircularProgressIndicator()))
            else if (feed.error && feed.items.isEmpty)
              SliverFillRemaining(
                child: ErrorState(
                  message: l.errorNetwork,
                  onRetry: () =>
                      ref.read(feedProvider(filter).notifier).refresh(),
                ),
              )
            else if (feed.items.isEmpty)
              SliverFillRemaining(
                child: EmptyState(
                  message: l.noRequestsSubtitle,
                  icon: Icons.volunteer_activism,
                ),
              )
            else
              SliverList.builder(
                itemCount: feed.items.length + (feed.hasMore ? 1 : 0),
                itemBuilder: (context, index) {
                  if (index >= feed.items.length) {
                    _loadMore(ref, filter);
                    return const Padding(
                      padding: EdgeInsets.all(16),
                      child: Center(child: CircularProgressIndicator()),
                    );
                  }
                  final request = feed.items[index];
                  return RequestCard(
                    request: request,
                    onTap: () => context.push('/requests/${request.id}'),
                    respondDisabledReason: request.isMine ? l.iWillComeOwn : null,
                    onRespond: request.isMine
                        ? null
                        : () => _respond(context, ref, request),
                    onCall: () => context.push('/requests/${request.id}'),
                  );
                },
              ),
          ],
        ),
      ),
    );
  }

  void _loadMore(WidgetRef ref, FeedFilter filter) {
    Future<void>.microtask(
        () => ref.read(feedProvider(filter).notifier).loadMore());
  }

  Widget _sosCard(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
      child: Card(
        color: AppColors.primary,
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () => context.push('/request-new?urgent=1'),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(
              children: [
                const Icon(Icons.emergency, color: Colors.white, size: 40),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(l.sosTitle,
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 16,
                              fontWeight: FontWeight.bold)),
                      const SizedBox(height: 4),
                      Text(l.sosSubtitle,
                          style: TextStyle(
                              color: Colors.white.withOpacity(0.85))),
                    ],
                  ),
                ),
                const Icon(Icons.arrow_forward, color: Colors.white),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _statsStrip(BuildContext context, AppLocalizations l, PublicStats s) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Row(
        children: [
          _stat(context, l.statDonors, s.donors),
          _stat(context, l.statFulfilled, s.fulfilledRequests),
          _stat(context, l.statDistricts, s.districtsCovered),
        ],
      ),
    );
  }

  Widget _stat(BuildContext context, String label, int value) {
    return Expanded(
      child: Card(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Column(
            children: [
              Text('$value',
                  style: Theme.of(context)
                      .textTheme
                      .titleLarge
                      ?.copyWith(color: AppColors.primary)),
              const SizedBox(height: 2),
              Text(label, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ),
    );
  }

  void _showFilterSheet(BuildContext context, WidgetRef ref, FeedFilter filter) {
    final l = AppLocalizations.of(context)!;
    var group = filter.bloodGroup;
    var urgent = filter.urgentOnly;
    showModalBottomSheet<void>(
      context: context,
      builder: (sheetContext) => StatefulBuilder(
        builder: (context, setSheetState) => Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.filter, style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                children: [
                  ChoiceChip(
                    label: Text(l.all),
                    selected: group == null,
                    onSelected: (_) => setSheetState(() => group = null),
                  ),
                  for (final g in const [
                    'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'
                  ])
                    ChoiceChip(
                      label: Text(g),
                      selected: group == g,
                      onSelected: (_) => setSheetState(() => group = g),
                    ),
                ],
              ),
              SwitchListTile(
                title: Text(l.urgentOnly),
                value: urgent,
                onChanged: (v) => setSheetState(() => urgent = v),
              ),
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () {
                    Navigator.of(sheetContext).pop();
                    ref.read(homeFilterProvider.notifier).state =
                        filter.copyWith(bloodGroup: group, urgentOnly: urgent);
                  },
                  child: Text(l.ok),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _respond(
      BuildContext context, WidgetRef ref, BloodRequest request) async {
    final l = AppLocalizations.of(context)!;
    try {
      await ref.read(requestRepositoryProvider).respond(request.id);
      if (!context.mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.saved)));
    } on ApiException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))),
      );
    } catch (_) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.errorGeneric)));
    }
  }
}
