import 'package:flutter/material.dart';

import '../theme/colors.dart';

/// Reference-exact splash artwork (Screen 01, ref 1000807760.png).
///
/// Transparent PNG assets live in `assets/splash/`:
/// - logo_mark.png       (top brand mark: drop + heart + supporting hand)
/// - hero_hands_drop.png (center illustration: hands, drop, ECG, heart)
/// Each widget falls back to its CustomPainter when the asset is missing,
/// so a missing/unloaded asset never crashes the splash.
class SplashArtwork extends StatelessWidget {
  const SplashArtwork({
    super.key,
    required this.asset,
    required this.fallback,
    this.width,
    this.height,
  });

  final String asset;
  final Widget fallback;
  final double? width;
  final double? height;

  @override
  Widget build(BuildContext context) {
    return Image.asset(
      asset,
      width: width,
      height: height,
      fit: BoxFit.contain,
      errorBuilder: (_, __, ___) => fallback,
    );
  }
}

/// Layered red wave/ribbon in a corner with a thin pale-red outline line.
/// [mirrorX]/[mirrorY] flip the top-left artwork to the other corners.
class SplashCornerWave extends StatelessWidget {
  const SplashCornerWave({
    super.key,
    this.mirrorX = false,
    this.mirrorY = false,
  });

  final bool mirrorX;
  final bool mirrorY;

  @override
  Widget build(BuildContext context) {
    return SizedBox.expand(
      child: CustomPaint(
        painter: _CornerWavePainter(mirrorX: mirrorX, mirrorY: mirrorY),
      ),
    );
  }
}

class _CornerWavePainter extends CustomPainter {
  const _CornerWavePainter({required this.mirrorX, required this.mirrorY});

  final bool mirrorX;
  final bool mirrorY;

  @override
  void paint(Canvas canvas, Size size) {
    if (mirrorX || mirrorY) {
      canvas.translate(
        mirrorX ? size.width : 0,
        mirrorY ? size.height : 0,
      );
      canvas.scale(mirrorX ? -1 : 1, mirrorY ? -1 : 1);
    }
    // Deep red fill (sampled #BE131C / #C4131D).
    final deep = Paint()
      ..color = const Color(0xFFBE131C)
      ..style = PaintingStyle.fill;
    final deepPath = Path()
      ..moveTo(-2, size.height * 0.24)
      ..quadraticBezierTo(size.width * 0.07, size.height * 0.025,
          size.width * 0.36, -2)
      ..lineTo(-2, -2)
      ..close();
    canvas.drawPath(deepPath, deep);

    // Lighter red overlay layer (sampled #E73438).
    final light = Paint()
      ..color = const Color(0xFFE73438)
      ..style = PaintingStyle.fill;
    final lightPath = Path()
      ..moveTo(-2, size.height * 0.13)
      ..quadraticBezierTo(size.width * 0.035, size.height * 0.015,
          size.width * 0.23, -2)
      ..lineTo(-2, -2)
      ..close();
    canvas.drawPath(lightPath, light);

    // Thin pale outline line hugging the outer curve (sampled #FFC4C8).
    final outline = Paint()
      ..color = const Color(0xFFFFC4C8)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6;
    final outlinePath = Path()
      ..moveTo(-2, size.height * 0.29)
      ..quadraticBezierTo(size.width * 0.09, size.height * 0.035,
          size.width * 0.42, -2);
    canvas.drawPath(outlinePath, outline);
  }

  @override
  bool shouldRepaint(covariant _CornerWavePainter oldDelegate) =>
      oldDelegate.mirrorX != mirrorX || oldDelegate.mirrorY != mirrorY;
}

/// Faded water-drop silhouette used on both side edges.
class SplashEdgeDrop extends StatelessWidget {
  const SplashEdgeDrop({super.key, this.size = 90});

  final double size;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: Size(size, size * 1.25),
      painter: const _EdgeDropPainter(),
    );
  }
}

class _EdgeDropPainter extends CustomPainter {
  const _EdgeDropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFFFEF4F5)
      ..style = PaintingStyle.fill;
    canvas.drawPath(dropPath(size), paint);
  }

  @override
  bool shouldRepaint(covariant _EdgeDropPainter oldDelegate) => false;
}

/// Teardrop path inside the given box (point at top, round bottom).
Path dropPath(Size size) {
  final w = size.width;
  final h = size.height;
  return Path()
    ..moveTo(w * 0.5, 0)
    ..cubicTo(w * 0.72, h * 0.28, w, h * 0.46, w, h * 0.66)
    ..cubicTo(w, h * 0.85, w * 0.78, h, w * 0.5, h)
    ..cubicTo(w * 0.22, h, 0, h * 0.85, 0, h * 0.66)
    ..cubicTo(0, h * 0.46, w * 0.28, h * 0.28, w * 0.5, 0)
    ..close();
}

Path heartPath(Size size) {
  final w = size.width;
  final h = size.height;
  return Path()
    ..moveTo(w * 0.5, h)
    ..cubicTo(w * 0.1, h * 0.68, 0, h * 0.44, 0, h * 0.32)
    ..cubicTo(0, h * 0.12, w * 0.16, 0, w * 0.34, 0)
    ..cubicTo(w * 0.42, 0, w * 0.48, h * 0.05, w * 0.5, h * 0.12)
    ..cubicTo(w * 0.52, h * 0.05, w * 0.58, 0, w * 0.66, 0)
    ..cubicTo(w * 0.84, 0, w, h * 0.12, w, h * 0.32)
    ..cubicTo(w, h * 0.44, w * 0.9, h * 0.68, w * 0.5, h)
    ..close();
}

/// Top brand mark: gradient red drop (#D20E1F -> #B00D18) containing a white
/// heart supported by two cupped hands.
class SplashHeartHandsLogo extends StatelessWidget {
  const SplashHeartHandsLogo({super.key, this.size = 120});

  final double size;

  @override
  Widget build(BuildContext context) {
    return SplashArtwork(
      asset: 'assets/splash/logo_mark.png',
      width: size,
      height: size * 1.15,
      fallback: CustomPaint(
        size: Size(size, size * 1.15),
        painter: const _HeartHandsLogoPainter(),
      ),
    );
  }
}

class _HeartHandsLogoPainter extends CustomPainter {
  const _HeartHandsLogoPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final dropPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [AppColors.brand, AppColors.brandDark],
      ).createShader(rect);
    canvas.drawPath(dropPath(size), dropPaint);

    final white = Paint()
      ..color = const Color(0xFFFFFFFF)
      ..style = PaintingStyle.fill;

    final heartW = size.width * 0.42;
    final heartH = size.width * 0.38;
    canvas.drawPath(
      heartPath(Size(heartW, heartH)).shift(
        Offset(size.width * 0.5 - heartW / 2, size.height * 0.42),
      ),
      white,
    );

    final hands = Paint()
      ..color = const Color(0xFFFFFFFF)
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.width * 0.055
      ..strokeCap = StrokeCap.round;
    final handPath = Path()
      ..moveTo(size.width * 0.14, size.height * 0.80)
      ..quadraticBezierTo(
          size.width * 0.32, size.height * 0.97, size.width * 0.52,
          size.height * 0.90);
    canvas.drawPath(handPath, hands);
    final handPath2 = Path()
      ..moveTo(size.width * 0.86, size.height * 0.80)
      ..quadraticBezierTo(
          size.width * 0.68, size.height * 0.97, size.width * 0.48,
          size.height * 0.90);
    canvas.drawPath(handPath2, hands);
  }

  @override
  bool shouldRepaint(covariant _HeartHandsLogoPainter oldDelegate) => false;
}

/// Red horizontal divider with an ECG/heartbeat pulse spike in the middle.
class SplashEcgDivider extends StatelessWidget {
  const SplashEcgDivider({super.key, this.width = 200, this.height = 26});

  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: Size(width, height),
      painter: const _EcgDividerPainter(),
    );
  }
}

class _EcgDividerPainter extends CustomPainter {
  const _EcgDividerPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final base = size.height * 0.55;
    final paint = Paint()
      ..color = AppColors.brand
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.4
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final path = Path()
      ..moveTo(0, base)
      ..lineTo(w * 0.32, base)
      ..quadraticBezierTo(w * 0.36, size.height * 0.30, w * 0.40, base)
      ..lineTo(w * 0.46, base)
      ..lineTo(w * 0.50, size.height * 0.10)
      ..lineTo(w * 0.55, size.height * 0.92)
      ..lineTo(w * 0.60, base)
      ..lineTo(w, base);
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _EcgDividerPainter oldDelegate) => false;
}

/// Center illustration: two cupped hands holding a big red drop with a white
/// ECG wave inside, soft pink heart and small drop shadows behind.
class SplashHeroIllustration extends StatelessWidget {
  const SplashHeroIllustration({super.key, this.size = 240});

  final double size;

  @override
  Widget build(BuildContext context) {
    return SplashArtwork(
      asset: 'assets/splash/hero_hands_drop.png',
      width: size,
      height: size,
      fallback: CustomPaint(
        size: Size.square(size),
        painter: const _DonationIllustrationPainter(),
      ),
    );
  }
}

class _DonationIllustrationPainter extends CustomPainter {
  const _DonationIllustrationPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    // Soft pink heart shadow behind, offset to the right (sampled #FEECEC).
    final heartW = w * 0.78;
    final heartH = w * 0.72;
    canvas.save();
    canvas.translate(w * 0.60, h * 0.46);
    canvas.rotate(-0.14);
    canvas.drawPath(
      heartPath(Size(heartW, heartH)),
      Paint()
        ..color = const Color(0xFFFEECEC)
        ..style = PaintingStyle.fill,
    );
    canvas.restore();

    // Small drop shadow to the left (sampled #FEE7EA).
    final dropW = w * 0.20;
    canvas.drawPath(
      dropPath(Size(dropW, dropW * 1.2)).shift(Offset(w * 0.06, h * 0.42)),
      Paint()
        ..color = const Color(0xFFFEE7EA)
        ..style = PaintingStyle.fill,
    );

    // Big drop with vertical red gradient (sampled #FD2D3A -> #D70A1B).
    final dropRect = Rect.fromLTWH(w * 0.30, h * 0.02, w * 0.40, h * 0.62);
    final dropPaint = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0xFFFD2D3A), Color(0xFFD70A1B)],
      ).createShader(dropRect);
    canvas.drawPath(dropPath(dropRect.size).shift(dropRect.topLeft), dropPaint);

    // White ECG wave inside the drop.
    final ecg = Paint()
      ..color = const Color(0xFFFFFFFF)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.014
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final cx = w * 0.5;
    final cy = h * 0.38;
    final ecgPath = Path()
      ..moveTo(cx - w * 0.13, cy)
      ..lineTo(cx - w * 0.06, cy)
      ..lineTo(cx - w * 0.03, cy - h * 0.025)
      ..lineTo(cx + w * 0.01, cy - h * 0.095)
      ..lineTo(cx + w * 0.045, cy + h * 0.055)
      ..lineTo(cx + w * 0.07, cy)
      ..lineTo(cx + w * 0.13, cy);
    canvas.drawPath(ecgPath, ecg);

    // Cupped palms holding the drop (sampled skin #FEC3B5).
    final palm = Paint()
      ..color = const Color(0xFFFEC3B5)
      ..style = PaintingStyle.fill;
    final leftPalm = Path()
      ..moveTo(w * 0.05, h * 0.70)
      ..cubicTo(w * 0.07, h * 0.93, w * 0.42, h * 0.95, w * 0.47, h * 0.70)
      ..cubicTo(w * 0.40, h * 0.82, w * 0.14, h * 0.83, w * 0.05, h * 0.70)
      ..close();
    canvas.drawPath(leftPalm, palm);
    final rightPalm = Path()
      ..moveTo(w * 0.95, h * 0.70)
      ..cubicTo(w * 0.93, h * 0.93, w * 0.58, h * 0.95, w * 0.53, h * 0.70)
      ..cubicTo(w * 0.60, h * 0.82, w * 0.86, h * 0.83, w * 0.95, h * 0.70)
      ..close();
    canvas.drawPath(rightPalm, palm);

    // Red cuffs at the wrists (sampled #C00A23).
    final cuff = Paint()
      ..color = const Color(0xFFC00A23)
      ..style = PaintingStyle.fill;
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(0, h * 0.68, w * 0.10, h * 0.15),
        Radius.circular(w * 0.04),
      ),
      cuff,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.90, h * 0.68, w * 0.10, h * 0.15),
        Radius.circular(w * 0.04),
      ),
      cuff,
    );
  }

  @override
  bool shouldRepaint(covariant _DonationIllustrationPainter oldDelegate) =>
      false;
}
