import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import 'notifications_providers.dart';

/*
 * Header bell with unread badge, shown on every tab; opens
 * /notifications. Badge hidden when unread == 0.
 */
class UnreadBell extends ConsumerWidget {
  const UnreadBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(unreadCountProvider);
    final l = AppLocalizations.of(context)!;
    return IconButton(
      tooltip: l.tabNotifications,
      icon: Badge(
        isLabelVisible: unread > 0,
        label: Text('$unread'),
        child: const Icon(Icons.notifications_outlined),
      ),
      onPressed: () => context.push('/notifications'),
    );
  }
}
