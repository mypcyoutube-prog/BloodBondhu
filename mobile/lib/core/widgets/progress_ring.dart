import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme/colors.dart';

/*
 * Animated progress ring used by the eligibility countdown card and
 * the profile completeness bar. Pure TweenAnimationBuilder — no
 * package dependency. Static (final value) when animations are off.
 */
class ProgressRing extends StatelessWidget {
  const ProgressRing({
    super.key,
    required this.progress,
    required this.size,
    this.stroke = 8,
    this.trackColor,
    this.progressColor,
    this.child,
  });

  final double progress;
  final double size;
  final double stroke;
  final Color? trackColor;
  final Color? progressColor;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final reduced = MediaQuery.of(context).disableAnimations;
    final track = trackColor ?? AppColors.primarySoft;
    final fill = progressColor ?? AppColors.primary;
    final ring = CustomPaint(
      size: Size.square(size),
      painter: _RingPainter(
        progress: reduced ? progress : 0,
        trackColor: track,
        progressColor: fill,
        stroke: stroke,
      ),
      child: child == null
          ? null
          : SizedBox(
              width: size,
              height: size,
              child: Center(child: child),
            ),
    );
    if (reduced) return ring;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: progress),
      duration: const Duration(milliseconds: 400),
      curve: Curves.easeOut,
      builder: (_, value, widgetChild) => CustomPaint(
        size: Size.square(size),
        painter: _RingPainter(
          progress: value,
          trackColor: track,
          progressColor: fill,
          stroke: stroke,
        ),
        child: widgetChild == null
            ? null
            : SizedBox(
                width: size,
                height: size,
                child: Center(child: widgetChild),
              ),
      ),
      child: child,
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter({
    required this.progress,
    required this.trackColor,
    required this.progressColor,
    required this.stroke,
  });

  final double progress;
  final Color trackColor;
  final Color progressColor;
  final double stroke;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = (size.width - stroke) / 2;
    final track = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;
    final fill = Paint()
      ..color = progressColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawCircle(center, radius, track);
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: radius),
      -math.pi / 2,
      2 * math.pi * progress.clamp(0.0, 1.0),
      false,
      fill,
    );
  }

  @override
  bool shouldRepaint(_RingPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.trackColor != trackColor ||
      oldDelegate.progressColor != progressColor;
}
