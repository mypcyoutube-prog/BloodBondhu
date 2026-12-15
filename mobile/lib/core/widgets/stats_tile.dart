import 'package:flutter/material.dart';

import '../theme/colors.dart';

/// Platform stat tile with an animated count-up number.
/// Respects reduced motion: renders the final value directly.
class StatsTile extends StatelessWidget {
  const StatsTile({
    super.key,
    required this.icon,
    required this.value,
    required this.label,
  });

  final IconData icon;
  final int value;
  final String label;

  @override
  Widget build(BuildContext context) {
    final reduced = MediaQuery.of(context).disableAnimations;
    final number = reduced
        ? Text(
            '$value',
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          )
        : TweenAnimationBuilder<int>(
            tween: IntTween(begin: 0, end: value),
            duration: const Duration(milliseconds: 400),
            builder: (context, v, _) => Text(
              '$v',
              style:
                  const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
          );
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 12),
        child: Column(
          children: [
            Icon(icon, color: AppColors.primary, size: 22),
            const SizedBox(height: 4),
            number,
            Text(
              label,
              textAlign: TextAlign.center,
              style: const TextStyle(
                  fontSize: 11, color: AppColors.textSecondary),
            ),
          ],
        ),
      ),
    );
  }
}
