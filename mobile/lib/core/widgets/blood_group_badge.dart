import 'package:flutter/material.dart';

import '../theme/colors.dart';

/*
 * Circular blood-group badge (#D20E1F, white bold text). Hero-tagged
 * so request/donor cards can fly it into detail screens. The urgent
 * variant uses the darker #B00D18 with an emergency icon.
 */
class BloodGroupBadge extends StatelessWidget {
  const BloodGroupBadge({
    super.key,
    required this.group,
    this.bags,
    this.urgent = false,
    this.size = 56,
    this.heroTag,
  });

  final String group;
  final int? bags;
  final bool urgent;
  final double size;
  final Object? heroTag;

  /// Hero tags must be unique per entity: use
  /// `BloodGroupBadge.tag('request', request.id)` /
  /// `BloodGroupBadge.tag('donor', donor.id)` on list cards.
  static Object tag(String kind, Object id) => '$kind-blood-badge-$id';

  @override
  Widget build(BuildContext context) {
    final badge = Container(
      width: size,
      height: bags == null ? size : size + 12,
      decoration: BoxDecoration(
        shape: bags == null ? BoxShape.circle : BoxShape.rectangle,
        borderRadius: bags == null ? null : BorderRadius.circular(size / 2),
        color: urgent ? AppColors.urgent : AppColors.primary,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          if (urgent)
            Icon(Icons.emergency, size: size * 0.26, color: Colors.white),
          Text(
            group,
            style: TextStyle(
              color: Colors.white,
              fontSize: size * 0.30,
              fontWeight: FontWeight.bold,
              height: 1.1,
            ),
          ),
          if (bags != null)
            Text(
              '$bags',
              style: TextStyle(
                color: Colors.white,
                fontSize: size * 0.20,
                height: 1.2,
              ),
            ),
        ],
      ),
    );
    final labeled = Semantics(
      label: group,
      child: badge,
    );
    if (heroTag == null) return labeled;
    return Hero(tag: heroTag!, child: labeled);
  }
}
