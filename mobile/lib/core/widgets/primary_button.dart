import 'package:flutter/material.dart';

import '../theme/colors.dart';
import 'pressable.dart';

/*
 * Primary CTA button with two tones, matching the reference mockups:
 *  - tone.brand (default): vertical #D20E1F -> #B00D18 red gradient, used on
 *    auth/onboarding screens and blood/urgent actions.
 *  - tone.primary: solid emerald #01895B -> #02714A, used for in-app
 *    general primary actions (search, save).
 * The only place gradients are allowed besides headers/hero cards.
 */
enum PrimaryButtonTone { brand, primary }

class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    this.onPressed,
    this.loading = false,
    this.enabled = true,
    this.tone = PrimaryButtonTone.brand,
    this.icon,
    this.borderRadius,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool loading;
  final bool enabled;
  final PrimaryButtonTone tone;

  /// Optional trailing icon (e.g. arrow) shown after the label.
  final IconData? icon;

  /// Override the corner radius (e.g. pill buttons use height / 2).
  final double? borderRadius;

  @override
  Widget build(BuildContext context) {
    final active = enabled && !loading;
    final colors = tone == PrimaryButtonTone.primary
        ? const [AppColors.primary, AppColors.primaryDark]
        : const [AppColors.brand, AppColors.brandDark];
    final radius = BorderRadius.circular(borderRadius ?? AppColors.r12);
    return Pressable(
      onTap: active ? onPressed : null,
      child: Opacity(
        opacity: enabled ? 1 : 0.6,
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: radius,
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: colors,
            ),
          ),
          child: ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.transparent,
              shadowColor: Colors.transparent,
              foregroundColor: AppColors.onPrimary,
              minimumSize: const Size.fromHeight(52),
              shape: RoundedRectangleBorder(borderRadius: radius),
              textStyle:
                  const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
            onPressed: active ? onPressed : null,
            child: loading
                ? const SizedBox(
                    height: 22,
                    width: 22,
                    child: CircularProgressIndicator(
                        strokeWidth: 2.4, color: Colors.white),
                  )
                : Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(label),
                      if (icon != null) ...[
                        const SizedBox(width: 8),
                        Icon(icon, size: 20),
                      ],
                    ],
                  ),
          ),
        ),
      ),
    );
  }
}

class SecondaryButton extends StatelessWidget {
  const SecondaryButton({super.key, required this.label, this.onPressed});

  final String label;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: OutlinedButton(onPressed: onPressed, child: Text(label)),
    );
  }
}
