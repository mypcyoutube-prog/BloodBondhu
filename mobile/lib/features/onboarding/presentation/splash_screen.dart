import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/splash_graphics.dart';
import '../../session/session_controller.dart';

/// Blocks the '/' redirect until the splash has shown for its minimum
/// duration and finished its exit animation. See app_router redirect.
final splashGateProvider = StateProvider<bool>((ref) => false);

/// Route the app was cold-started on (web URL / deep link). The splash
/// redirects every cold start through '/' first, then continues here.
final pendingRouteProvider = StateProvider<String?>((ref) => null);

/// Screen 01 — Splash / Loading (ref 1000807760.png).
///
/// Shows for at least 1.75s, then fades out and routes: first-time users to
/// Screen 02 (Language Selection), signed-in users to the home dashboard —
/// same targets the GoRouter redirect uses for '/'.
class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen>
    with SingleTickerProviderStateMixin {
  static const _minDuration = Duration(milliseconds: 1750);
  static const _fadeOut = Duration(milliseconds: 280);

  late final AnimationController _dots = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  )..repeat();

  Timer? _timer;
  bool _exiting = false;
  double _opacity = 1;

  @override
  void initState() {
    super.initState();
    _timer = Timer(_minDuration, _maybeExit);
  }

  @override
  void dispose() {
    _timer?.cancel();
    _dots.dispose();
    super.dispose();
  }

  void _maybeExit() {
    if (_exiting || !mounted) return;
    if (ref.read(sessionProvider).state == SessionState.unknown) return;
    _exit();
  }

  void _exit() {
    if (_exiting || !mounted) return;
    _exiting = true;
    _timer?.cancel();
    setState(() => _opacity = 0);
    Timer(_fadeOut, () {
      if (!mounted) return;
      ref.read(splashGateProvider.notifier).state = true;
      final session = ref.read(sessionProvider);
      final pending = ref.read(pendingRouteProvider);
      ref.read(pendingRouteProvider.notifier).state = null;
      final String target;
      if (session.isAuthenticated && pending != null && pending != '/') {
        target = pending;
      } else if (session.isAuthenticated) {
        target = '/home';
      } else {
        target = ref.read(prefsProvider).introSeen ? '/login' : '/language';
      }
      context.go(target);
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    ref.listen(sessionProvider, (_, session) {
      if (session.state != SessionState.unknown) _maybeExit();
    });
    return Scaffold(
      body: AnimatedOpacity(
        opacity: _opacity,
        duration: _fadeOut,
        curve: Curves.easeOut,
        child: Stack(
          children: [
            const Positioned.fill(
              child: ColoredBox(color: Color(0xFFFDF9F8)),
            ),
            const Positioned(
              left: -18,
              top: 380,
              child: SplashEdgeDrop(size: 84),
            ),
            const Positioned(
              right: -14,
              top: 560,
              child: SplashEdgeDrop(size: 76),
            ),
            const Positioned.fill(child: SplashCornerWave()),
            const Positioned.fill(child: SplashCornerWave(mirrorX: true, mirrorY: true)),
            SafeArea(
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final compact = constraints.maxHeight < 640;
                  return SingleChildScrollView(
                    child: ConstrainedBox(
                      constraints:
                          BoxConstraints(minHeight: constraints.maxHeight),
                      child: IntrinsicHeight(
                        child: Column(
                    children: [
                      SizedBox(height: compact ? 24 : 56),
                      SplashHeartHandsLogo(size: compact ? 88 : 118),
                      const SizedBox(height: 14),
                      const Text.rich(
                        TextSpan(
                          text: 'রক্ত',
                          style: TextStyle(
                            color: AppColors.brand,
                            fontSize: 34,
                            fontWeight: FontWeight.w800,
                          ),
                          children: [
                            TextSpan(
                              text: 'বন্ধু',
                              style: TextStyle(color: AppColors.textPrimary),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        l.splashTagline1,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 15,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      const SizedBox(height: 16),
                      const SplashEcgDivider(width: 180, height: 24),
                      const Spacer(),
                      SplashHeroIllustration(size: compact ? 170 : 230),
                      const Spacer(),
                      Text(
                        l.splashTagline2a,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        l.splashTagline2b,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 18,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const Spacer(),
                      AnimatedBuilder(
                        animation: _dots,
                        builder: (context, _) {
                          final active = (_dots.value * 4).floor().clamp(0, 3);
                          return Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: List.generate(4, (i) {
                              final isActive = i == active;
                              return Container(
                                width: 12,
                                height: 12,
                                margin: const EdgeInsets.symmetric(
                                  horizontal: 9,
                                ),
                                decoration: BoxDecoration(
                                  color: isActive
                                      ? AppColors.brand
                                      : const Color(0xFFFCC7C3),
                                  shape: BoxShape.circle,
                                ),
                              );
                            }),
                          );
                        },
                      ),
                      const SizedBox(height: 10),
                      const Text(
                        'Loading...',
                        style: TextStyle(
                          color: Color(0xFF65666A),
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 0.3,
                        ),
                      ),
                      const SizedBox(height: 28),
                        ],
                      ),
                    ),
                  ),
                );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
