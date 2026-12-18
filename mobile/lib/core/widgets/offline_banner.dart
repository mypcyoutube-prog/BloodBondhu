import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../l10n/app_localizations.dart';

final isOfflineProvider = StateProvider<bool>((ref) => false);

/// Watches connectivity and exposes a global offline flag + banner widget.
class OfflineBanner extends ConsumerStatefulWidget {
  const OfflineBanner({super.key, this.child});

  final Widget? child;

  @override
  ConsumerState<OfflineBanner> createState() => _OfflineBannerState();
}

class _OfflineBannerState extends ConsumerState<OfflineBanner> {
  StreamSubscription<List<ConnectivityResult>>? _sub;

  @override
  void initState() {
    super.initState();
    _check();
    _sub = Connectivity().onConnectivityChanged.listen((results) {
      final offline =
          results.isEmpty || results.every((r) => r == ConnectivityResult.none);
      ref.read(isOfflineProvider.notifier).state = offline;
    });
  }

  Future<void> _check() async {
    try {
      final results = await Connectivity().checkConnectivity();
      final offline =
          results.isEmpty || results.every((r) => r == ConnectivityResult.none);
      ref.read(isOfflineProvider.notifier).state = offline;
    } catch (_) {}
  }

  @override
  void dispose() {
    _sub?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final offline = ref.watch(isOfflineProvider);
    return Column(
      children: [
        if (offline)
          Material(
            color: Theme.of(context).colorScheme.error,
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                child: Row(
                  children: [
                    const Icon(Icons.wifi_off, size: 16, color: Colors.white),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        AppLocalizations.of(context)!.savedOffline,
                        style: const TextStyle(color: Colors.white),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        if (widget.child != null) Expanded(child: widget.child!),
      ],
    );
  }
}
