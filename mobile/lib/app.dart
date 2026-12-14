import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/config/app_config_service.dart';
import 'core/l10n/app_localizations.dart';
import 'core/notifications/fcm_service.dart';
import 'core/router/app_router.dart';
import 'core/storage/providers.dart';
import 'core/theme/app_theme.dart';
import 'features/notifications/presentation/notifications_providers.dart';
import 'features/session/session_controller.dart';

class BloodApp extends ConsumerStatefulWidget {
  const BloodApp({super.key});

  @override
  ConsumerState<BloodApp> createState() => _BloodAppState();
}

class _BloodAppState extends ConsumerState<BloodApp> {
  final _fcm = const FcmService();

  @override
  void initState() {
    super.initState();
    Future<void>.microtask(() async {
      final router = ref.read(routerProvider);
      await _fcm.init(
        onOpenRef: (refType, refId) {
          if (refType == 'request') {
            router.push('/requests/$refId');
          }
        },
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final dark = ref.watch(darkModeProvider);
    final bangla = ref.watch(localeIsBanglaProvider);
    final router = ref.watch(routerProvider);

    final gate = ref.watch(appGateProvider);
    if (gate is AsyncLoading) {
      return const MaterialApp(
        debugShowCheckedModeBanner: false,
        home: Scaffold(body: Center(child: CircularProgressIndicator())),
      );
    }
    final gateInfo = gate.asData?.value;
    if (gateInfo != null) {
      appGateRetry = () => ref.invalidate(appGateProvider);
      return MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        darkTheme: AppTheme.dark(),
        themeMode: dark ? ThemeMode.dark : ThemeMode.light,
        home: MaintenanceScreen(info: gateInfo),
      );
    }

    ref.listen<SessionSnapshot>(sessionProvider, (previous, next) {
      final becameAuthenticated =
          next.isAuthenticated && previous?.isAuthenticated != true;
      if (becameAuthenticated) {
        ref.read(unreadCountProvider.notifier).refresh();
      } else if (!next.isAuthenticated && previous?.isAuthenticated == true) {
        ref.read(unreadCountProvider.notifier).clear();
      }
    });

    return MaterialApp.router(
      title: 'BloodBD',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      darkTheme: AppTheme.dark(),
      themeMode: dark ? ThemeMode.dark : ThemeMode.light,
      locale: bangla ? const Locale('bn') : const Locale('en'),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      routerConfig: router,
    );
  }
}
