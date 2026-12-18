import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/l10n/app_localizations.dart';
import '../../core/theme/colors.dart';
import '../../core/widgets/offline_banner.dart';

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
      SnackBar(
          content: Text(l.exitConfirm), duration: const Duration(seconds: 2)),
    );
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;

    final destinations = [
      NavigationDestination(
          icon: const Icon(Icons.home_outlined),
          selectedIcon: const Icon(Icons.home),
          label: l.tabHome),
      NavigationDestination(
        icon: const Icon(Icons.bloodtype_outlined),
        selectedIcon: const Icon(Icons.bloodtype),
        label: l.tabDonation,
      ),
      NavigationDestination(
        icon: const Icon(Icons.support_agent_outlined),
        selectedIcon: const Icon(Icons.support_agent),
        label: l.tabContact,
      ),
      NavigationDestination(
          icon: const Icon(Icons.person_outline),
          selectedIcon: const Icon(Icons.person),
          label: l.tabProfile),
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
          bottomNavigationBar: Container(
            decoration: const BoxDecoration(
              color: AppColors.surfaceLight,
              border: Border(top: BorderSide(color: AppColors.border)),
            ),
            child: SafeArea(
              top: false,
              child: Row(
                children: [
                  for (var i = 0; i < destinations.length; i++)
                    Expanded(child: _navItem(context, destinations[i], i)),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// Screen 11 bottom navigation: four flat items, emerald green active
  /// icon/label with a small rounded underline indicator.
  Widget _navItem(BuildContext context, NavigationDestination d, int index) {
    final selected = widget.navigationShell.currentIndex == index;
    final color = selected ? AppColors.primary : AppColors.textSecondary;
    return InkWell(
      onTap: () => widget.navigationShell.goBranch(
        index,
        initialLocation: index == widget.navigationShell.currentIndex,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            height: 3,
            width: 32,
            margin: const EdgeInsets.only(top: 4),
            decoration: BoxDecoration(
              color: selected ? AppColors.primary : Colors.transparent,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(height: 4),
          IconTheme.merge(
            data: IconThemeData(color: color, size: 24),
            child: selected ? d.selectedIcon! : d.icon,
          ),
          const SizedBox(height: 2),
          Text(
            d.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: color,
              fontSize: 11,
              fontWeight: selected ? FontWeight.bold : FontWeight.w500,
            ),
          ),
          const SizedBox(height: 6),
        ],
      ),
    );
  }
}
