import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../theme/colors.dart';

import '../../features/auth/presentation/forgot_password_screen.dart';
import '../../features/auth/presentation/login_screen.dart';
import '../../features/auth/presentation/otp_screen.dart';
import '../../features/auth/presentation/register_screen.dart';
import '../../features/donors/presentation/donor_detail_screen.dart';
import '../../features/donors/presentation/find_donor_screen.dart';
import '../../features/home/presentation/home_screen.dart';
import '../../features/moderation/presentation/appointments_screen.dart';
import '../../features/moderation/presentation/audit_log_screen.dart';
import '../../features/moderation/presentation/broadcast_screen.dart';
import '../../features/moderation/presentation/events_screen.dart';
import '../../features/moderation/presentation/hospitals_screen.dart';
import '../../features/moderation/presentation/moderator_dashboard_screen.dart';
import '../../features/moderation/presentation/moderator_reports_screen.dart';
import '../../features/moderation/presentation/moderator_requests_screen.dart';
import '../../features/moderation/presentation/moderator_users_screen.dart';
import '../../features/notices/presentation/hospitals_events_screens.dart';
import '../../features/notices/presentation/notices_screen.dart';
import '../../features/notifications/presentation/notifications_screen.dart';
import '../../features/onboarding/presentation/language_screen.dart';
import '../../features/public/presentation/about_screen.dart';
import '../../features/public/presentation/contact_tab_screen.dart';
import '../../features/public/presentation/learn_screen.dart';
import '../../features/public/presentation/terms_screen.dart';
import '../../features/public/presentation/volunteer_screen.dart';
import '../../features/profile/presentation/edit_profile_screen.dart';
import '../../features/profile/presentation/profile_screen.dart';
import '../../features/profile/presentation/settings_screen.dart';
import '../../features/requests/presentation/all_requests_screen.dart';
import '../../features/requests/presentation/create_request_screen.dart';
import '../../features/requests/presentation/my_requests_screen.dart';
import '../../features/requests/presentation/request_detail_screen.dart';
import '../../features/session/session_controller.dart';
import '../../features/shell/main_shell.dart';
import '../l10n/app_localizations.dart';
import '../storage/providers.dart';

const _publicPaths = {
  '/',
  '/language',
  '/intro',
  '/login',
  '/otp',
  '/register',
  '/privacy',
};

final rootNavigatorKey = GlobalKey<NavigatorState>();
final _homeNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'home');
final _donorsNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'donors');
final _contactNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'contact');
final _profileNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'profile');

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [AppColors.primary, AppColors.primaryDark],
          ),
        ),
        child: const Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.water_drop, size: 64, color: Colors.white),
              SizedBox(height: 12),
              Text(
                'BloodBD',
                style: TextStyle(
                  fontSize: 28,
                  fontWeight: FontWeight.bold,
                  color: Colors.white,
                ),
              ),
              SizedBox(height: 24),
              SizedBox(
                width: 28,
                height: 28,
                child: CircularProgressIndicator(
                  color: Colors.white,
                  strokeWidth: 2.5,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class PrivacyScreen extends StatelessWidget {
  const PrivacyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: Text(l.privacyPolicy)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(l.privacyIntro, style: theme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.privacyPolicy, style: theme.titleMedium),
          const SizedBox(height: 4),
          Text(l.privacyCollect, style: theme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.privacyPhone, style: theme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.privacyModerators, style: theme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.privacyRetention, style: theme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.privacyThirdParty, style: theme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.privacyRights, style: theme.bodyMedium),
        ],
      ),
    );
  }
}

class DarkModeScreen extends ConsumerWidget {
  const DarkModeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final dark = ref.watch(darkModeProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.darkMode)),
      body: SwitchListTile(
        title: Text(l.darkMode),
        value: dark,
        onChanged: (v) {
          ref.read(darkModeProvider.notifier).state = v;
          ref.read(prefsProvider).setDarkMode(v);
        },
      ),
    );
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final refresh = ValueNotifier(0);
  ref.listen(sessionProvider, (_, __) => refresh.value++);
  ref.onDispose(refresh.dispose);

  return GoRouter(
    navigatorKey: rootNavigatorKey,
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
        return path == '/' || _publicPaths.contains(path) && path != '/privacy'
            ? '/home'
            : null;
      }

      final introSeen = ref.read(prefsProvider).introSeen;
      if (path == '/') {
        return introSeen ? '/login' : '/language';
      }
      if (path.startsWith('/moderator')) return '/login';
      final isAuthFlow = path == '/login' ||
          path == '/otp' ||
          path == '/register' ||
          path == '/forgot-password';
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
      GoRoute(
        path: '/forgot-password',
        builder: (_, __) => const ForgotPasswordScreen(),
      ),
      GoRoute(path: '/otp', builder: (_, __) => const OtpScreen()),
      GoRoute(
        path: '/register',
        builder: (_, state) => RegisterScreen(
          passwordMode: state.uri.queryParameters['mode'] == 'password',
        ),
      ),
      GoRoute(path: '/privacy', builder: (_, __) => const PrivacyScreen()),
      GoRoute(
        path: '/learn',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const LearnScreen(),
      ),
      GoRoute(
        path: '/volunteer',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const VolunteerScreen(),
      ),
      GoRoute(
        path: '/about',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const AboutScreen(),
      ),
      GoRoute(
        path: '/terms',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const TermsScreen(),
      ),
      GoRoute(
        path: '/requests',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const AllRequestsScreen(),
      ),
      StatefulShellRoute.indexedStack(
        builder: (_, __, navigationShell) =>
            MainShell(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(
            navigatorKey: _homeNavigatorKey,
            routes: [
              GoRoute(
                path: '/home',
                builder: (_, __) => const HomeScreen(),
                routes: [
                  GoRoute(
                    path: 'my-requests',
                    builder: (_, __) => const MyRequestsScreen(),
                  ),
                ],
              ),
            ],
          ),
          StatefulShellBranch(
            navigatorKey: _donorsNavigatorKey,
            routes: [
              GoRoute(
                path: '/donors',
                builder: (_, __) => const FindDonorScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            navigatorKey: _contactNavigatorKey,
            routes: [
              GoRoute(
                path: '/contact',
                builder: (_, __) => const ContactTabScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            navigatorKey: _profileNavigatorKey,
            routes: [
              GoRoute(
                path: '/profile',
                builder: (_, __) => const ProfileScreen(),
              ),
            ],
          ),
        ],
      ),
      // Notifications live behind the header bell now, not in the bottom nav.
      GoRoute(
        path: '/notifications',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const NotificationsScreen(),
      ),
      GoRoute(
        path: '/requests/new',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, state) {
          final q = state.uri.queryParameters;
          final editRaw = q['edit'];
          return CreateRequestScreen(
            urgent: q['urgent'] == '1',
            editId: editRaw == null ? null : int.tryParse(editRaw),
            prefillBloodGroup: q['blood'],
            prefillDistrictId: q['district_id'] == null
                ? null
                : int.tryParse(q['district_id']!),
            prefillUpazilaId:
                q['upazila_id'] == null ? null : int.tryParse(q['upazila_id']!),
            prefillUnionId:
                q['union_id'] == null ? null : int.tryParse(q['union_id']!),
          );
        },
      ),
      GoRoute(
        path: '/requests/:id',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, state) => RequestDetailScreen(
          requestId: int.parse(state.pathParameters['id']!),
        ),
      ),
      GoRoute(
        path: '/notices',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const NoticesScreen(),
      ),
      GoRoute(
        path: '/notices/:id',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, state) => NoticeDetailScreen(
          noticeId: int.parse(state.pathParameters['id']!),
        ),
      ),
      GoRoute(
        path: '/hospitals',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const HospitalsListScreen(),
      ),
      GoRoute(
        path: '/events',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const EventsListScreen(),
      ),
      GoRoute(
        path: '/request-new',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, state) {
          final q = state.uri.queryParameters;
          final editRaw = q['edit'];
          return CreateRequestScreen(
            urgent: q['urgent'] == '1',
            editId: editRaw == null ? null : int.tryParse(editRaw),
            prefillBloodGroup: q['blood'],
            prefillDistrictId: q['district_id'] == null
                ? null
                : int.tryParse(q['district_id']!),
            prefillUpazilaId:
                q['upazila_id'] == null ? null : int.tryParse(q['upazila_id']!),
            prefillUnionId:
                q['union_id'] == null ? null : int.tryParse(q['union_id']!),
          );
        },
      ),
      GoRoute(
        path: '/donors/:id',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, state) => DonorDetailScreen(
          userId: int.parse(state.pathParameters['id']!),
        ),
      ),
      GoRoute(
        path: '/profile/edit',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const EditProfileScreen(),
      ),
      GoRoute(
        path: '/profile/settings',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const SettingsScreen(),
      ),
      GoRoute(
        path: '/settings/dark-mode',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const DarkModeScreen(),
      ),
      GoRoute(
        path: '/moderator',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const ModeratorDashboardScreen(),
      ),
      GoRoute(
        path: '/moderator/requests',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const ModeratorRequestsScreen(),
      ),
      GoRoute(
        path: '/moderator/users',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const ModeratorUsersScreen(),
      ),
      GoRoute(
        path: '/moderator/appointments',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const AppointmentsScreen(),
      ),
      GoRoute(
        path: '/moderator/broadcast',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const BroadcastScreen(),
      ),
      GoRoute(
        path: '/moderator/events',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const EventsScreen(),
      ),
      GoRoute(
        path: '/moderator/hospitals',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const HospitalsScreen(),
      ),
      GoRoute(
        path: '/moderator/audit',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const AuditLogScreen(),
      ),
      GoRoute(
        path: '/moderator/reports',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const ModeratorReportsScreen(),
      ),
      GoRoute(
        path: '/events',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const EventsScreen(),
      ),
      GoRoute(
        path: '/hospitals',
        parentNavigatorKey: rootNavigatorKey,
        builder: (_, __) => const HospitalsScreen(),
      ),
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
