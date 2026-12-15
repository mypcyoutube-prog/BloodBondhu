import 'package:flutter/material.dart';

import '../theme/colors.dart';

/*
 * Blood-drop brand mark: white drop icon in the primary gradient
 * circle. Used on auth screens; the splash uses the larger variant.
 */
class BloodDropLogo extends StatelessWidget {
  const BloodDropLogo({super.key, this.size = 64});

  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: const BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.primary, AppColors.primaryDark],
        ),
      ),
      child: Icon(
        Icons.water_drop,
        color: Colors.white,
        size: size * 0.5,
      ),
    );
  }
}
