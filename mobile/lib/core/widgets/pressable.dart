import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/*
 * Press feedback wrapper: scale 0.97 over 120 ms + light haptic.
 * Skipped entirely when the user disables animations.
 */
class Pressable extends StatefulWidget {
  const Pressable({
    super.key,
    required this.child,
    this.onTap,
    this.haptic = true,
  });

  final Widget child;
  final VoidCallback? onTap;
  final bool haptic;

  @override
  State<Pressable> createState() => _PressableState();
}

class _PressableState extends State<Pressable> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final reducedMotion = MediaQuery.of(context).disableAnimations;
    return GestureDetector(
      onTapDown: reducedMotion ? null : (_) => setState(() => _down = true),
      onTapCancel: reducedMotion ? null : () => setState(() => _down = false),
      onTapUp: reducedMotion ? null : (_) => setState(() => _down = false),
      onTap: () {
        if (widget.haptic && !reducedMotion) HapticFeedback.lightImpact();
        widget.onTap?.call();
      },
      child: AnimatedScale(
        scale: _down ? 0.97 : 1.0,
        duration: const Duration(milliseconds: 120),
        curve: Curves.easeOut,
        child: widget.child,
      ),
    );
  }
}
