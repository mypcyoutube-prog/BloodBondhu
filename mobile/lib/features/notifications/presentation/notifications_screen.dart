import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/notifications/deep_link.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/state_views.dart';
import '../data/notification_models.dart';
import 'notifications_providers.dart';

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final state = ref.watch(notificationsProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(l.notificationsTitle),
        actions: [
          TextButton(
            onPressed: () async {
              await ref.read(notificationsProvider.notifier).markAllRead();
              ref.read(unreadCountProvider.notifier).refresh();
            },
            child: Text(l.markAllRead),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: SegmentedButton<bool>(
              segments: [
                ButtonSegment(
                  value: false,
                  icon: const Icon(Icons.list),
                  label: Text('${l.notificationsAll} (${state.total})'),
                ),
                ButtonSegment(
                  value: true,
                  icon: const Icon(Icons.mark_email_unread_outlined),
                  label: Text('${l.notificationsUnread} (${state.unread})'),
                ),
              ],
              selected: {state.unreadOnly},
              onSelectionChanged: (selection) {
                ref
                    .read(notificationsProvider.notifier)
                    .setFilter(unreadOnly: selection.first);
              },
            ),
          ),
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              children: [
                for (final category in _categories(l))
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(category.label),
                      selected: state.type == category.type,
                      onSelected: (_) {
                        ref.read(notificationsProvider.notifier).setFilter(
                              type: state.type == category.type
                                  ? null
                                  : category.type,
                            );
                      },
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
        onRefresh: () => ref.read(notificationsProvider.notifier).refresh(),
        child: state.loading && state.items.isEmpty
            ? ListView(
                children: const [ShimmerLoader(height: 72, count: 6)],
              )
            : state.error && state.items.isEmpty
                ? ListView(children: [
                    SizedBox(
                      height: 400,
                      child: Center(
                        child: TextButton(
                          onPressed: () => ref
                              .read(notificationsProvider.notifier)
                              .refresh(),
                          child: Text(l.retry),
                        ),
                      ),
                    ),
                  ])
                : state.items.isEmpty
                    ? Center(child: Text(l.emptyNotifications))
                    : _list(context, ref, state),
            ),
          ),
        ],
      ),
    );
  }

  /// Category chips backed by exact notification types (Screen 13).
  List<_NotificationCategory> _categories(AppLocalizations l) => [
        _NotificationCategory(null, l.notificationsCatGeneral),
        _NotificationCategory('BLOOD_REQUEST_MATCH', l.notificationsCatUrgent),
        _NotificationCategory('REQUEST_RESPONSE', l.notificationsCatResponse),
        _NotificationCategory('DONATION_REMINDER', l.notificationsCatReminder),
        _NotificationCategory('BROADCAST', l.notificationsCatNotice),
      ];

  Widget _list(BuildContext context, WidgetRef ref, NotificationsState state) {
    return ListView.builder(
      itemCount: state.items.length + (state.hasMore ? 1 : 0),
      itemBuilder: (context, index) {
        if (index >= state.items.length) {
          Future<void>.microtask(
              () => ref.read(notificationsProvider.notifier).loadMore());
          return const Padding(
            padding: EdgeInsets.all(16),
            child: Center(child: CircularProgressIndicator()),
          );
        }
        final notification = state.items[index];
        return Dismissible(
          key: ValueKey('notification-${notification.id}'),
          direction: DismissDirection.endToStart,
          onDismissed: (_) =>
              ref.read(notificationsProvider.notifier).remove(notification.id),
          background: Container(
            color: AppColors.brand,
            alignment: Alignment.centerRight,
            padding: const EdgeInsets.only(right: 20),
            child: const Icon(Icons.delete, color: Colors.white),
          ),
          child: ListTile(
            leading: notification.isRead
                ? const Icon(Icons.notifications_none)
                : Badge(
                    isLabelVisible: true,
                    smallSize: 10,
                    child: const Icon(Icons.notifications)),
            title: Text(
              notification.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: notification.isRead
                  ? null
                  : const TextStyle(fontWeight: FontWeight.w600),
            ),
            subtitle: Text(
              notification.body,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            trailing: Text(_timeLabel(notification)),
            onTap: () => _open(context, ref, notification),
          ),
        );
      },
    );
  }

  String _timeLabel(AppNotification n) {
    final d = n.createdAt;
    return '${d.day}/${d.month}';
  }

  void _open(
      BuildContext context, WidgetRef ref, AppNotification notification) {
    ref.read(notificationsProvider.notifier).markRead(notification.id);
    ref.read(unreadCountProvider.notifier).refresh();
    final route = notificationRoute(
      type: notification.type,
      refType: notification.refType,
      refId: notification.refId,
    );
    // Generic notifications are already in this list; the rest deep-link.
    if (route != '/notifications') {
      context.push(route);
    }
  }
}

class _NotificationCategory {
  const _NotificationCategory(this.type, this.label);

  final String? type;
  final String label;
}
