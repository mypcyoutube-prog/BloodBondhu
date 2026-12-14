import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/widgets/offline_banner.dart';
import '../notifications/presentation/notifications_providers.dart';

class MainShell extends ConsumerStatefulWidget {
  const MainShell({super.key, required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  @override
  ConsumerState<MainShell> createState() => _MainShellState();
}

class _MainShellState extends ConsumerState<MainShell> {
  int _homePops = 0;
  Timer? _exitTimer;

  @override
  void dispose() {
    _exitTimer?.cancel();
    super.dispose();
  }

  Future<bool> _onWillPop() async {
    final l = AppLocalizations.of(context)!;
    final index = widget.navigationShell.currentIndex;
    if (index != 0) {
      widget.navigationShell.goBranch(0);
      return false;
    }
    // Exit confirmation on Home only (double-tap back within 2s).
    if (_homePops == 1) {
      await SystemNavigator.pop();
      return false;
    }
    _homePops = 1;
    _exitTimer?.cancel();
    _exitTimer = Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _homePops = 0);
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(l.exitConfirm), duration: const Duration(seconds: 2)),
    );
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    ref.watch(unreadCountProvider);

    final destinations = [
      NavigationDestination(icon: const Icon(Icons.home_outlined), selectedIcon: const Icon(Icons.home), label: l.tabHome),
      NavigationDestination(icon: const Icon(Icons.search), label: l.tabFindDonor),
      NavigationDestination(
        icon: const Icon(Icons.notifications_outlined),
        selectedIcon: const Icon(Icons.notifications),
        label: l.tabNotifications,
      ),
      NavigationDestination(icon: const Icon(Icons.person_outline), selectedIcon: const Icon(Icons.person), label: l.tabProfile),
    ];

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) async {
        if (didPop) return;
        await _onWillPop();
      },
      child: OfflineBanner(
        child: Scaffold(
          body: widget.navigationShell,
          floatingActionButton: FloatingActionButton.large(
            heroTag: 'sos',
            backgroundColor: Theme.of(context).colorScheme.primary,
            foregroundColor: Colors.white,
            onPressed: () => context.push('/request-new?urgent=1'),
            child: Text(
              l.tabRequest,
              style: const TextStyle(color: Colors.white, fontSize: 12),
              textAlign: TextAlign.center,
            ),
          ),
          floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
          bottomNavigationBar: BottomAppBar(
            shape: const CircularNotchedRectangle(),
            notchMargin: 8,
            child: Row(
              children: [
                for (var i = 0; i < 2; i++)
                  Expanded(child: _navItem(context, destinations[i], i)),
                const SizedBox(width: 72),
                for (var i = 2; i < 4; i++)
                  Expanded(child: _navItem(context, destinations[i], i)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _navItem(BuildContext context, NavigationDestination d, int index) {
    final selected = widget.navigationShell.currentIndex == index;
    final l = AppLocalizations.of(context)!;
    final unread = index == 2 ? ref.watch(unreadCountProvider) : 0;
    return IconButton(
      tooltip: d.label,
      onPressed: () => widget.navigationShell.goBranch(
        index,
        initialLocation: index == widget.navigationShell.currentIndex,
      ),
      icon: Badge(
        isLabelVisible: unread > 0,
        label: Text('$unread'),
        child: selected ? d.selectedIcon! : d.icon,
      ),
    );
  }
}
