import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/paged_notifier.dart';
import '../../../core/widgets/skeleton_card.dart';
import '../../../core/widgets/state_views.dart';
import '../../../features/notifications/presentation/unread_bell.dart';
import '../data/request_models.dart';
import 'requests_providers.dart';

class AllRequestsScreen extends ConsumerWidget {
  const AllRequestsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final feed = ref.watch(feedProvider(const FeedFilter()));

    return Scaffold(
      appBar: AppBar(
        title: Text(l.allRequestsTitle),
        actions: const [UnreadBell()],
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'fab-create-request',
        onPressed: () => context.push('/requests/new'),
        icon: const Icon(Icons.add),
        label: Text(l.createRequestTitle),
      ),
      body: RefreshIndicator(
        onRefresh: () =>
            ref.read(feedProvider(const FeedFilter()).notifier).refresh(),
        child: feed.loading && feed.items.isEmpty
            ? const Padding(
                padding: EdgeInsets.all(16),
                child: SkeletonList(height: 110, count: 4),
              )
            : feed.error && feed.items.isEmpty
                ? ListView(children: [
                    SizedBox(
                      height: 400,
                      child: ErrorState(
                        message: l.errorNetwork,
                        onRetry: () => ref
                            .read(feedProvider(const FeedFilter()).notifier)
                            .refresh(),
                      ),
                    ),
                  ])
                : feed.items.isEmpty
                    ? ListView(children: [
                        SizedBox(
                          height: 400,
                          child: EmptyState(
                            message: l.homeUrgentEmpty,
                            icon: Icons.bloodtype,
                          ),
                        ),
                      ])
                    : ListView.builder(
                        itemCount: feed.items.length + (feed.hasMore ? 1 : 0),
                        itemBuilder: (context, i) {
                          if (i >= feed.items.length) {
                            return Padding(
                              padding: const EdgeInsets.all(16),
                              child: Center(
                                child: TextButton(
                                  onPressed: () => ref
                                      .read(feedProvider(const FeedFilter())
                                          .notifier)
                                      .loadMore(),
                                  child: Text(l.homeView),
                                ),
                              ),
                            );
                          }
                          return _requestTile(context, l, feed.items[i]);
                        },
                      ),
      ),
    );
  }

  Widget _requestTile(
      BuildContext context, AppLocalizations l, BloodRequest r) {
    return ListTile(
      key: ValueKey('request-${r.id}'),
      leading: Container(
        width: 44,
        height: 44,
        alignment: Alignment.center,
        decoration: const BoxDecoration(
          color: AppColors.primary,
          shape: BoxShape.circle,
        ),
        child: Text(
          r.bloodGroup,
          style: const TextStyle(
            color: Colors.white,
            fontWeight: FontWeight.bold,
            fontSize: 12,
          ),
        ),
      ),
      title: Text(r.hospitalName ?? r.patientName ?? l.allRequestsTitle,
          maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text(
        '${r.bagsNeeded} ${l.bagsLabel}',
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      trailing: r.isUrgent
          ? Text(l.urgentLabel,
              style: const TextStyle(color: AppColors.warning))
          : null,
      onTap: () => context.push('/requests/${r.id}'),
    );
  }
}
