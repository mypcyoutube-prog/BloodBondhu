import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/utils/paged_notifier.dart';
import '../../../core/widgets/state_views.dart';
import '../../requests/data/request_models.dart';
import 'request_card.dart';
import 'requests_providers.dart';

class MyRequestsScreen extends ConsumerWidget {
  const MyRequestsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final status = ref.watch(_statusProvider);
    final feed = ref.watch(myRequestsProvider(status));

    final tabs = {
      'all': l.all,
      'active': l.statusActive,
      'fulfilled': l.statusFulfilled,
      'closed': l.statusClosed,
    };

    return Scaffold(
      appBar: AppBar(title: Text(l.myRequests)),
      body: Column(
        children: [
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              children: [
                for (final entry in tabs.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.value),
                      selected: status == entry.key,
                      onSelected: (_) =>
                          ref.read(_statusProvider.notifier).state = entry.key,
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () =>
                  ref.read(myRequestsProvider(status).notifier).refresh(),
              child: feed.loading && feed.items.isEmpty
                  ? const Center(child: CircularProgressIndicator())
                  : feed.error && feed.items.isEmpty
                      ? ListView(children: [
                          SizedBox(
                            height: 400,
                            child: ErrorState(
                              message: l.errorNetwork,
                              onRetry: () => ref
                                  .read(myRequestsProvider(status).notifier)
                                  .refresh(),
                            ),
                          ),
                        ])
                      : feed.items.isEmpty
                          ? ListView(children: [
                              SizedBox(
                                height: 400,
                                child: EmptyState(
                                  message: l.emptyGeneric,
                                  icon: Icons.bloodtype,
                                ),
                              ),
                            ])
                          : _list(context, ref, feed, status),
            ),
          ),
        ],
      ),
    );
  }

  Widget _list(BuildContext context, WidgetRef ref,
      PagedState<BloodRequest> feed, String status) {
    return ListView.builder(
      itemCount: feed.items.length + (feed.hasMore ? 1 : 0),
      itemBuilder: (context, index) {
        if (index >= feed.items.length) {
          Future<void>.microtask(
              () => ref.read(myRequestsProvider(status).notifier).loadMore());
          return const Padding(
            padding: EdgeInsets.all(16),
            child: Center(child: CircularProgressIndicator()),
          );
        }
        final request = feed.items[index];
        return RequestCard(
          request: request,
          heroContext: 'mine',
          onTap: () => context.push('/requests/${request.id}'),
          onEdit: request.isActive
              ? () => context.push('/request-new?edit=${request.id}')
              : null,
          onRespond: null,
          onCall: null,
        );
      },
    );
  }
}

final _statusProvider = StateProvider<String>((ref) => 'all');
