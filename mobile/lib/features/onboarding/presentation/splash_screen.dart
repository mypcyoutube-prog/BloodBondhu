import 'package:flutter/material.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/splash_graphics.dart';

/// Screen 01 — Splash / Loading (ref 1000807760.png).
///
/// Soft off-white rose background, layered red corner waves, heart-in-hands
/// brand mark, ECG divider, donation illustration, two-line tagline and the
/// 4-dot loader. Session/policy routing is handled by the GoRouter redirect
/// on '/' — this screen is visual only.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _dots = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  )..repeat();

  @override
  void dispose() {
    _dots.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      body: Stack(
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
          const Positioned.fill(
            child: SplashCornerWave(),
          ),
          const Positioned.fill(
            child: SplashCornerWave(mirror: true),
          ),
          SafeArea(
            child: LayoutBuilder(
              builder: (context, constraints) {
                final compact = constraints.maxHeight < 640;
                return Column(
                  children: [
                    SizedBox(height: compact ? 24 : 56),
                    const SplashHeartHandsLogo(size: compact ? 88 : 118),
                    const SizedBox(height: 14),
                    Text.rich(
                      TextSpan(
                        text: 'রক্ত',
                        style: const TextStyle(
                          color: AppColors.brand,
                          fontSize: 34,
                          fontWeight: FontWeight.w800,
                        ),
                        children: const [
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
                        color: Color(0xFF3C4349),
                        fontSize: 15,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    const SizedBox(height: 16),
                    const SplashEcgDivider(width: 180, height: 24),
                    const Spacer(),
                    SplashDonationIllustration(size: compact ? 170 : 230),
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
                        final active =
                            (_dots.value * 4).floor().clamp(0, 3);
                        return Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: List.generate(4, (i) {
                            final isActive = i == active;
                            return Container(
                              width: 12,
                              height: 12,
                              margin:
                                  const EdgeInsets.symmetric(horizontal: 9),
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
                    Text(
                      l.splashLoading,
                      style: const TextStyle(
                        color: Color(0xFF65666A),
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                        letterSpacing: 0.3,
                      ),
                    ),
                    const SizedBox(height: 28),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
