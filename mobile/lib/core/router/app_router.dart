import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/presentation/login_screen.dart';
import '../../features/auth/presentation/otp_screen.dart';
import '../../features/auth/presentation/register_screen.dart';
import '../../features/home/presentation/home_screen.dart';
import '../../features/onboarding/presentation/language_screen.dart';
import '../../features/session/session_controller.dart';
import '../l10n/app_localizations.dart';
import '../storage/providers.dart';

const _publicPaths = {'/language', '/intro', '/login', '/otp', '/register'};

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(child: CircularProgressIndicator()),
    );
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier(0);
  ref.listen(sessionProvider, (_, __) => refresh.value++);
  ref.onDispose(refresh.dispose);

  return GoRouter(
    refreshListenable: refresh,
    initialLocation: '/',
    redirect: (context, state) {
      final session = ref.read(sessionProvider);
      final path = state.matchedLocation;

      if (session.state == SessionState.unknown) {
        return path == '/' ? null : '/';
      }

      final isAuthenticated = session.isAuthenticated;

      if (isAuthenticated) {
        return path == '/' || _publicPaths.contains(path) ? '/home' : null;
      }

      final introSeen = ref.read(prefsProvider).introSeen;
      if (path == '/') {
        return introSeen ? '/login' : '/language';
      }
      final isAuthFlow = path == '/login' || path == '/otp' || path == '/register';
      if (!introSeen && !_publicPaths.contains(path)) return '/language';
      if (isAuthFlow && !introSeen) return '/language';
      return null;
    },
    routes: [
      GoRoute(path: '/', builder: (_, __) => const SplashScreen()),
      GoRoute(
        path: '/language',
        builder: (_, __) => const LanguageScreen(),
      ),
      GoRoute(path: '/intro', builder: (_, __) => const IntroScreen()),
      GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
      GoRoute(path: '/otp', builder: (_, __) => const OtpScreen()),
      GoRoute(path: '/register', builder: (_, __) => const RegisterScreen()),
      GoRoute(path: '/home', builder: (_, __) => const HomeScreen()),
    ],
  );
});

/// Convenience helper used by screens for localized titles.
String routerTitle(AppLocalizations l, String path) {
  switch (path) {
    case '/login':
      return l.loginTitle;
    case '/register':
      return l.registerTitle;
    case '/home':
      return l.homeTitle;
    default:
      return l.appTitle;
  }
}
