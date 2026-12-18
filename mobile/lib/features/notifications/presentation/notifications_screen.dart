import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/notifications/deep_link.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/date_utils.dart';
import '../../../core/widgets/state_views.dart';
import '../data/notification_models.dart';
import 'notifications_providers.dart';

/// Screen 13 — Notifications Center.
/// Green header block, All/Unread tab pills with counts, category-tinted
/// cards (icon circle, colored title + chip, date/time right column with
/// unread dot) and the mint footer strip, matching the reference mockup.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    final state = ref.watch(notificationsProvider);

    return Scaffold(
      appBar: AppBar(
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
          _headerBlock(l),
          _tabPills(context, ref, l, state),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () =>
                  ref.read(notificationsProvider.notifier).refresh(),
              child: state.loading && state.items.isEmpty
                  ? ListView(
                      children: const [ShimmerLoader(height: 96, count: 6)],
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
                          : _list(context, ref, state, bangla),
            ),
          ),
          _footerStrip(l),
        ],
      ),
    );
  }

  Widget _headerBlock(AppLocalizations l) {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 8, 16, 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.primarySoft,
        borderRadius: BorderRadius.circular(AppColors.r16),
      ),
      child: Row(
        children: [
          const Icon(Icons.notifications, color: AppColors.primary, size: 40),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l.notificationsTitle,
                  style: const TextStyle(
                    color: AppColors.primaryDark,
                    fontSize: 20,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  l.notificationsSubtitle,
                  style: const TextStyle(
                      color: AppColors.textSecondary, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _tabPills(
    BuildContext context,
    WidgetRef ref,
    AppLocalizations l,
    NotificationsState state,
  ) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Row(
        children: [
          Expanded(
            child: _tab(
              ref,
              l.notificationsAll,
              state.allTotal > 0 ? state.allTotal : state.total,
              selected: !state.unreadOnly,
              onSelect: () => ref
                  .read(notificationsProvider.notifier)
                  .setFilter(unreadOnly: false),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _tab(
              ref,
              l.notificationsUnread,
              state.unread,
              selected: state.unreadOnly,
              onSelect: () => ref
                  .read(notificationsProvider.notifier)
                  .setFilter(unreadOnly: true),
            ),
          ),
        ],
      ),
    );
  }

  Widget _tab(
    WidgetRef ref,
    String label,
    int count, {
    required bool selected,
    required VoidCallback onSelect,
  }) {
    return InkWell(
      onTap: onSelect,
      borderRadius: BorderRadius.circular(24),
      child: Container(
        height: 44,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          color: selected ? AppColors.primary : AppColors.surfaceLight,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: selected ? AppColors.primary : AppColors.border,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: selected ? Colors.white : AppColors.textBody,
                  fontWeight: FontWeight.w600,
                  fontSize: 13,
                ),
              ),
            ),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: selected
                    ? Colors.white
                    : AppColors.primarySoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                '$count',
                style: TextStyle(
                  color: selected ? AppColors.primary : AppColors.primaryDark,
                  fontWeight: FontWeight.bold,
                  fontSize: 12,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// Category chips backed by exact notification types (Screen 13).
  List<_NotificationCategory> _categories(AppLocalizations l) => [
        _NotificationCategory(null, l.notificationsCatGeneral,
            AppColors.purpleSoft, AppColors.primaryDark, Icons.campaign),
        _NotificationCategory('BLOOD_REQUEST_MATCH', l.notificationsCatUrgent,
            AppColors.brandTint, AppColors.brand, Icons.water_drop),
        _NotificationCategory('REQUEST_RESPONSE', l.notificationsCatResponse,
            AppColors.primarySoft, AppColors.primaryDark, Icons.person_search),
        _NotificationCategory('DONATION_REMINDER', l.notificationsCatReminder,
            AppColors.brandTint, AppColors.brand, Icons.calendar_month),
        _NotificationCategory('BROADCAST', l.notificationsCatNotice,
            AppColors.blueSoft, AppColors.info, Icons.description),
      ];

  Widget _list(BuildContext context, WidgetRef ref, NotificationsState state,
      bool bangla) {
    final categories = {for (final c in _categories(AppLocalizations.of(context)!)) c.type: c};
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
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
          child: _notificationCard(
            context,
            ref,
            notification,
            categories[notification.type] ?? categories[null]!,
            bangla,
          ),
        );
      },
    );
  }

  Widget _notificationCard(
    BuildContext context,
    WidgetRef ref,
    AppNotification n,
    _NotificationCategory category,
    bool bangla,
  ) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: category.tint,
        borderRadius: BorderRadius.circular(AppColors.r12),
        border: Border.all(color: n.isRead ? Colors.transparent : category.accent.withValues(alpha: 0.25)),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppColors.r12),
        onTap: () => _open(context, ref, n),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: const BoxDecoration(
                color: AppColors.surfaceLight,
                shape: BoxShape.circle,
              ),
              child: Icon(category.icon, color: category.accent, size: 24),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    n.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: category.accent,
                      fontWeight: FontWeight.bold,
                      fontSize: 14,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    n.body,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        color: AppColors.textSecondary, fontSize: 12),
                  ),
                  const SizedBox(height: 6),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceLight,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      category.label,
                      style: TextStyle(
                        color: category.accent,
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  AppDateUtils.formatDate(n.createdAt, banglaLocale: bangla),
                  style: const TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                    color: AppColors.textBody,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  AppDateUtils.formatTime(n.createdAt, banglaLocale: bangla),
                  style: const TextStyle(
                      fontSize: 10, color: AppColors.textSecondary),
                ),
                const SizedBox(height: 4),
                if (!n.isRead)
                  Container(
                    width: 10,
                    height: 10,
                    decoration: BoxDecoration(
                      color: category.accent,
                      shape: BoxShape.circle,
                    ),
                  ),
              ],
            ),
            const SizedBox(width: 4),
            const Icon(Icons.chevron_right, size: 18, color: AppColors.textSecondary),
          ],
        ),
      ),
    );
  }

  Widget _footerStrip(AppLocalizations l) {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.mintSoft,
        borderRadius: BorderRadius.circular(AppColors.r12),
      ),
      child: Row(
        children: [
          const Icon(Icons.info, color: AppColors.primary, size: 20),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              l.notificationsFooter,
              style:
                  const TextStyle(color: AppColors.primaryDark, fontSize: 11),
            ),
          ),
          const Icon(Icons.favorite, color: AppColors.primary, size: 18),
        ],
      ),
    );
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
  const _NotificationCategory(this.type, this.label, this.tint, this.accent,
      this.icon);

  final String? type;
  final String label;
  final Color tint;
  final Color accent;
  final IconData icon;
}
