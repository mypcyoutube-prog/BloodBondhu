import 'package:flutter/material.dart';

import '../theme/colors.dart';

enum ChipKind { active, urgent, pending, fulfilled, completed, neutral, info }

/*
 * Pill status chip. 'urgent' is the dark #B71C1C variant with an
 * emergency icon so urgency never reads as the plain primary red.
 * Labels are passed in already localized (l10n stays with the caller).
 */
class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.label, required this.kind});

  final String label;
  final ChipKind kind;

  (Color, Color, IconData?) get _style => switch (kind) {
        ChipKind.urgent => (AppColors.urgent, Colors.white, Icons.emergency),
        ChipKind.active => (AppColors.success, Colors.white, null),
        ChipKind.pending => (AppColors.warning, Colors.white, null),
        ChipKind.fulfilled => (
            AppColors.info,
            Colors.white,
            Icons.check_circle_outline
          ),
        ChipKind.completed => (AppColors.mutedDark, Colors.white, null),
        ChipKind.info => (AppColors.info, Colors.white, null),
        ChipKind.neutral => (AppColors.border, AppColors.textPrimary, null),
      };

  @override
  Widget build(BuildContext context) {
    final (bg, fg, icon) = _style;
    return Semantics(
      label: label,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 13, color: fg),
              const SizedBox(width: 4),
            ],
            Text(
              label,
              style: TextStyle(
                color: fg,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
