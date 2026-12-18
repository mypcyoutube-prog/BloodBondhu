import 'package:flutter/material.dart';
import '../theme/colors.dart';

const bloodGroups = <String>['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/// 8 selectable blood group chips. Pure widget, no API dependency.
class BloodGroupSelector extends StatelessWidget {
  const BloodGroupSelector({
    super.key,
    required this.selected,
    required this.onSelected,
  });

  final String? selected;
  final ValueChanged<String> onSelected;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: AppColors.s8,
      runSpacing: AppColors.s8,
      children: bloodGroups
          .map(
            (group) => ChoiceChip(
              label: Text(group),
              selected: selected == group,
              onSelected: (_) => onSelected(group),
              selectedColor: AppColors.brand,
              labelStyle: TextStyle(
                color: selected == group ? Colors.white : AppColors.textPrimary,
                fontWeight: FontWeight.w600,
              ),
              visualDensity: VisualDensity.compact,
            ),
          )
          .toList(),
    );
  }
}

/// Large circular blood group badge for cards.
class BloodGroupChip extends StatelessWidget {
  const BloodGroupChip(
      {super.key, required this.group, this.size = 56, this.heroTag});

  final String group;
  final double size;
  final Object? heroTag;

  @override
  Widget build(BuildContext context) {
    final chip = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: const BoxDecoration(
        color: AppColors.bloodGroupBg,
        shape: BoxShape.circle,
      ),
      child: Text(
        group,
        style: TextStyle(
          color: AppColors.brand,
          fontWeight: FontWeight.bold,
          fontSize: size * 0.32,
        ),
      ),
    );
    if (heroTag == null) return chip;
    return Hero(tag: heroTag!, child: chip);
  }
}
