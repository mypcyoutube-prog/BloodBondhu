import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';

import '../theme/colors.dart';

/*
 * Celebration player with a SAFE FALLBACK: if the Lottie asset is
 * missing or fails to parse, a dependency-free animated blood-drop
 * plays instead, so success moments never break on a missing file.
 *
 * Required assets (optional — app works without them):
 *   assets/lottie/request_created.json  (drop ripple, ~1.2 s)
 *   assets/lottie/request_fulfilled.json (confetti-drop, ~1.2 s)
 *   assets/lottie/badge_unlock.json      (drop burst, ~1.2 s)
 * Licensed sources: lottiefiles.com — filter "LottieFiles Free
 * License" (free for commercial apps) or animate your own in
 * After Effects / the LottieFiles Figma plugin. Keep each file
 * under 100 KB.
 */
class CelebrationLottie extends StatelessWidget {
  const CelebrationLottie({
    super.key,
    required this.asset,
    this.size = 140,
    this.repeat = false,
    this.fallbackIcon = Icons.water_drop,
  });

  final String asset;
  final double size;
  final bool repeat;
  final IconData fallbackIcon;

  @override
  Widget build(BuildContext context) {
    return Lottie.asset(
      asset,
      width: size,
      height: size,
      repeat: repeat,
      errorBuilder: (_, __, ___) => _DropFallback(
        size: size,
        icon: fallbackIcon,
        repeat: repeat,
      ),
    );
  }
}

class _DropFallback extends StatefulWidget {
  const _DropFallback(
      {required this.size, required this.icon, required this.repeat});

  final double size;
  final IconData icon;
  final bool repeat;

  @override
  State<_DropFallback> createState() => _DropFallbackState();
}

class _DropFallbackState extends State<_DropFallback>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 600),
  );

  @override
  void initState() {
    super.initState();
    widget.repeat ? _controller.repeat(reverse: true) : _controller.forward();
  }

  @override
  void didUpdateWidget(covariant _DropFallback oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.repeat != widget.repeat) {
      widget.repeat ? _controller.repeat(reverse: true) : _controller.forward();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ScaleTransition(
      scale: CurvedAnimation(parent: _controller, curve: Curves.easeOutBack),
      child: Icon(
        widget.icon,
        size: widget.size * 0.55,
        color: AppColors.primary,
      ),
    );
  }
}
