import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';

import '../../features/moderation/data/moderation_models.dart';
import '../../features/moderation/data/moderation_repository.dart';
import '../../features/session/session_controller.dart';
import '../l10n/app_localizations.dart';
import '../network/dio_client.dart';

/*
 * App config / maintenance gate (Part 10 polish).
 * Reads GET /public/app-config at startup: min_version, maintenance, message.
 * Returns null when the check fails (offline, backend down) so the app
 * never blocks the user because the gate itself could not load.
 */

const _currentVersion = '1.0.0';

int _versionBits(String version) {
  final parts = version.split('.');
  var value = 0;
  for (var i = 0; i < 3; i++) {
    value = value * 1000 + (i < parts.length ? int.tryParse(parts[i]) ?? 0 : 0);
  }
  return value;
}

@visibleForTesting
int compareVersions(String a, String b) =>
    _versionBits(a).compareTo(_versionBits(b));

const _configBox = 'app_config';
const _configKey = 'last_good';

Future<void> _cacheConfig(AppInfo info) async {
  try {
    final box = await Hive.openBox(_configBox);
    await box.put(_configKey, info.toJson());
  } catch (_) {
    // Cache is best-effort only.
  }
}

Future<AppInfo?> _readConfigCache() async {
  try {
    final box = await Hive.openBox(_configBox);
    final raw = box.get(_configKey);
    if (raw is Map) {
      return AppInfo.fromJson(
        raw.map<String, dynamic>((k, v) => MapEntry(k.toString(), v)),
      );
    }
    return null;
  } catch (_) {
    return null;
  }
}

/// Raw app-config for feature screens (donation gaps, OTP flag).
/// Every successful fetch is cached in Hive; when the network fails the
/// last good config is returned instead of null, so donation gaps are
/// never guessed. Null only when there is no network AND no cache.
final appInfoProvider = FutureProvider.autoDispose<AppInfo?>((ref) async {
  final client = ref.watch(dioClientProvider);
  try {
    final info = await ModerationRepository(client).appConfig();
    await _cacheConfig(info);
    return info;
  } catch (_) {
    return _readConfigCache();
  }
});

/// Non-null when the app must show the blocking gate screen.
final appGateProvider = FutureProvider.autoDispose<AppInfo?>((ref) async {
  final client = ref.watch(dioClientProvider);
  try {
    final info = await ModerationRepository(client).appConfig();
    final outdated =
        _versionBits(_currentVersion) < _versionBits(info.minVersion);
    if (info.maintenance || outdated) return info;
    return null;
  } catch (_) {
    return null;
  }
});

/// Blocking screen for maintenance mode / forced update.
/// Rendered above MaterialApp, so strings are loaded directly for the
/// default locale (Bangla) instead of coming from the widget tree.
class MaintenanceScreen extends StatelessWidget {
  const MaintenanceScreen({super.key, required this.info});

  final AppInfo info;

  @override
  Widget build(BuildContext context) {
    final l = lookupAppLocalizations(const Locale('bn'));
    final maintenance = info.maintenance;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  maintenance ? Icons.engineering : Icons.system_update,
                  size: 64,
                  color: const Color(0xFFC62828),
                ),
                const SizedBox(height: 16),
                Text(
                  maintenance ? l.maintenanceTitle : l.updateRequiredTitle,
                  style: const TextStyle(
                      fontSize: 20, fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  info.message != null && info.message!.isNotEmpty
                      ? info.message!
                      : maintenance
                          ? l.maintenanceBody
                          : l.updateRequiredBody,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                OutlinedButton(
                  onPressed: () {
                    // Re-run the gate check; the app continues when lifted.
                    appGateRetry?.call();
                  },
                  child: Text(l.retry),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Wired by the app shell so the gate's retry button can invalidate the
/// provider even though the gate renders above the ProviderScope consumers
/// of MaterialApp.
VoidCallback? appGateRetry;

/// Blocking screen for suspended (or removed) accounts. Rendered above
/// MaterialApp like the maintenance gate, so it uses the default (Bangla)
/// strings directly. The appeal line comes from app-config `message` when
/// available. [removed] switches to the removed-account wording; it is set
/// either from the session user or by the Dio 403 interceptor gate.
class SuspendedScreen extends ConsumerWidget {
  const SuspendedScreen({super.key, this.reason, this.appealContact, this.removed = false});

  final String? reason;
  final String? appealContact;
  final bool removed;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = lookupAppLocalizations(const Locale('bn'));
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  removed ? Icons.person_off : Icons.block,
                  size: 64,
                  color: const Color(0xFFC62828),
                ),
                const SizedBox(height: 16),
                Text(
                  removed ? l.accountRemovedTitle : l.suspendedTitle,
                  style: const TextStyle(
                      fontSize: 20, fontWeight: FontWeight.bold),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  removed
                      ? l.accountRemovedBody
                      : (reason != null && reason!.isNotEmpty)
                          ? reason!
                          : l.suspendedBody,
                  textAlign: TextAlign.center,
                ),
                if (appealContact != null && appealContact!.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Text(
                    appealContact!,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                        fontSize: 12, color: Colors.black54),
                  ),
                ],
                const SizedBox(height: 24),
                OutlinedButton(
                  onPressed: () {
                    unawaited(ref.read(sessionProvider.notifier).logout());
                  },
                  child: Text(l.logout),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
