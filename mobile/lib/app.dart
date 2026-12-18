import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/config/app_config_service.dart';
import 'core/l10n/app_localizations.dart';
import 'core/network/dio_client.dart';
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
  final _fcm = FcmService();

  /// Push taps must not dead-end on a login screen: after the user signs in
  /// they land on the original target. Requires-login routes (/notifications,
  /// /profile) go through the gate; public detail screens open directly.
  Future<void> _openFromPush(String route) async {
    final router = ref.read(routerProvider);
    if (!ref.read(sessionProvider).isAuthenticated) {
      await router.push('/login');
      if (!ref.read(sessionProvider).isAuthenticated) return;
    }
    router.push(route);
    unawaited(ref.read(unreadCountProvider.notifier).refresh());
  }

  @override
  void initState() {
    super.initState();
    Future<void>.microtask(() async {
      await _fcm.init(onOpenRoute: _openFromPush);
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

    // Suspended accounts get a blocking screen everywhere.
    final sessionUser = ref.watch(sessionProvider).user;
    if (sessionUser != null && sessionUser.status == 'suspended') {
      final appeal = ref.watch(appInfoProvider).valueOrNull?.message;
      return MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        darkTheme: AppTheme.dark(),
        themeMode: dark ? ThemeMode.dark : ThemeMode.light,
        home: SuspendedScreen(appealContact: appeal),
      );
    }

    // Mid-session 403 account gate (suspended/removed/unavailable): shown
    // without logging out, so the screen stays until the state is cleared.
    // accountBlockedNotifier is a plain ValueNotifier set by the Dio
    // interceptor, so it is read through a ValueListenableBuilder below
    // instead of ref.watch.

    ref.listen<SessionSnapshot>(sessionProvider, (previous, next) {
      final becameAuthenticated =
          next.isAuthenticated && previous?.isAuthenticated != true;
      if (becameAuthenticated) {
        // A fresh login always starts unblocked, even if a previous session
        // was suspended/removed.
        accountBlockedNotifier.value = null;
        ref.read(unreadCountProvider.notifier).refresh();
      } else if (!next.isAuthenticated && previous?.isAuthenticated == true) {
        // Keep the blocked gate on logout: a suspended/removed session ends
        // with a failed refresh + logout, and the blocking screen must stay.
        ref.read(unreadCountProvider.notifier).clear();
      }
    });

    return ValueListenableBuilder<AccountBlockedKind?>(
      valueListenable: accountBlockedNotifier,
      builder: (context, blocked, _) {
        if (blocked != null) {
          final appeal = ref.watch(appInfoProvider).valueOrNull?.message;
          return MaterialApp(
            debugShowCheckedModeBanner: false,
            theme: AppTheme.light(),
            darkTheme: AppTheme.dark(),
            themeMode: dark ? ThemeMode.dark : ThemeMode.light,
            home: SuspendedScreen(
              appealContact: appeal,
              removed: blocked == AccountBlockedKind.removed,
            ),
          );
        }
        return MaterialApp.router(
          title: 'BloodBD',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.light(),
          darkTheme: AppTheme.dark(),
          themeMode: dark ? ThemeMode.dark : ThemeMode.light,
          locale: bangla ? const Locale('bn') : const Locale('en'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          // Reduced-motion preference: forces disableAnimations app-wide so
          // ProgressRing, StatsTile and every reduced-motion-aware widget stop
          // animating without each screen needing the setting.
          builder: (context, child) {
            if (!ref.watch(reducedMotionProvider)) return child!;
            final mq = MediaQuery.of(context);
            return MediaQuery(
              data: mq.copyWith(disableAnimations: true),
              child: child!,
            );
          },
          routerConfig: router,
        );
      },
    );
  }
}
