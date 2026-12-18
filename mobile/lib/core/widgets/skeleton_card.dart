import 'package:flutter/material.dart';

import '../theme/colors.dart';

/*
 * Shimmer skeleton shaped like the final cards (no package, no blur).
 * Static grey box when animations are disabled.
 */
class SkeletonCard extends StatefulWidget {
  const SkeletonCard(
      {super.key, this.height = 72, this.width, this.radius = AppColors.r16});

  final double height;
  final double? width;
  final double radius;

  @override
  State<SkeletonCard> createState() => _SkeletonCardState();
}

class _SkeletonCardState extends State<SkeletonCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final base = isDark ? const Color(0xFF2C2C2C) : const Color(0xFFE9EBEF);
    final reduced = MediaQuery.of(context).disableAnimations;
    return Container(
      width: widget.width,
      height: widget.height,
      decoration: BoxDecoration(
        color: base,
        borderRadius: BorderRadius.circular(widget.radius),
      ),
      child: reduced
          ? null
          : FadeTransition(
              opacity: Tween(begin: 0.4, end: 1.0).animate(_controller),
              child: Container(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(widget.radius),
                  color: isDark ? const Color(0xFF333333) : Colors.white,
                ),
              ),
            ),
    );
  }
}

class SkeletonList extends StatelessWidget {
  const SkeletonList({super.key, this.height = 88, this.count = 4});

  final double height;
  final int count;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var i = 0; i < count; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: SkeletonCard(height: height),
          ),
      ],
    );
  }
}
