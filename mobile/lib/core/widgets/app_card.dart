import 'package:flutter/material.dart';

import '../theme/colors.dart';

/*
 * Shared card used by every screen: 8-pt padding, 16/24 radius,
 * 1px border (light #E5E7EB / dark #2C2C2C). Optional gradient for
 * hero cards and primary CTAs (only place gradients are allowed).
 */
class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.radius = AppColors.r16,
    this.onTap,
    this.gradient,
    this.color,
    this.borderColor,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final VoidCallback? onTap;
  final Gradient? gradient;
  final Color? color;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(radius),
      side: BorderSide(
        color: gradient != null
            ? Colors.transparent
            : (borderColor ??
                (isDark ? AppColors.borderDark : AppColors.border)),
      ),
    );
    final card = Card(
      elevation: 0,
      color: Colors.transparent,
      shadowColor: Colors.transparent,
      shape: shape,
      child: Container(
        decoration: BoxDecoration(
          gradient: gradient,
          color:
              gradient != null ? null : (color ?? Theme.of(context).cardColor),
          borderRadius: BorderRadius.circular(radius),
        ),
        padding: padding,
        child: child,
      ),
    );
    if (onTap == null) return card;
    return InkWell(
        borderRadius: BorderRadius.circular(radius), onTap: onTap, child: card);
  }
}
