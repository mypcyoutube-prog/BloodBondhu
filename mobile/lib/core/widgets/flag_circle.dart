import 'package:flutter/material.dart';

/// Circle-clipped country flags for the language cards (Screen 02):
/// `bn` = Bangladesh, `en` = United Kingdom. Painted with CustomPainter so
/// no image assets are needed.
class FlagCircle extends StatelessWidget {
  const FlagCircle({super.key, required this.code, this.size = 56});

  final String code;
  final double size;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: Size.square(size),
      painter: code == 'bn'
          ? const _BangladeshFlagPainter()
          : const _UKFlagPainter(),
    );
  }
}

class _BangladeshFlagPainter extends CustomPainter {
  const _BangladeshFlagPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    canvas.save();
    canvas.clipPath(
      Path()..addOval(Offset.zero & size),
    );
    canvas.drawRect(
      Offset.zero & size,
      Paint()..color = const Color(0xFF006A4E),
    );
    canvas.drawCircle(
      Offset(w * 0.45, size.height * 0.5),
      w * 0.30,
      Paint()..color = const Color(0xFFF42A41),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _BangladeshFlagPainter oldDelegate) => false;
}

class _UKFlagPainter extends CustomPainter {
  const _UKFlagPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    canvas.save();
    canvas.clipPath(Path()..addOval(Offset.zero & size));
    canvas.drawRect(Offset.zero & size, Paint()..color = const Color(0xFF012169));

    final white = Paint()
      ..color = const Color(0xFFFFFFFF)
      ..strokeWidth = w * 0.22;
    final red = Paint()
      ..color = const Color(0xFFC8102E)
      ..strokeWidth = w * 0.09;

    final diag = Path()
      ..moveTo(0, 0)
      ..lineTo(w, h)
      ..moveTo(w, 0)
      ..lineTo(0, h);
    canvas.drawPath(diag, white);
    canvas.drawPath(diag, red);

    canvas.drawRect(
      Rect.fromLTWH(w * 0.5 - w * 0.16, 0, w * 0.32, h),
      Paint()..color = const Color(0xFFFFFFFF),
    );
    canvas.drawRect(
      Rect.fromLTWH(0, h * 0.5 - w * 0.16, w, h * 0.32),
      Paint()..color = const Color(0xFFFFFFFF),
    );
    canvas.drawRect(
      Rect.fromLTWH(w * 0.5 - w * 0.095, 0, w * 0.19, h),
      Paint()..color = const Color(0xFFC8102E),
    );
    canvas.drawRect(
      Rect.fromLTWH(0, h * 0.5 - w * 0.095, w, h * 0.19),
      Paint()..color = const Color(0xFFC8102E),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _UKFlagPainter oldDelegate) => false;
}
