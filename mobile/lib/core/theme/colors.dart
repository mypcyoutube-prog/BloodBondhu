import 'package:flutter/material.dart';

/// Design tokens (redesign Part 1):
/// - Emerald Green = primary action (CTA buttons), verified badge, success.
/// - Premium Red = brand identity: logo, blood badges, urgent flags, alerts.
class AppColors {
  const AppColors._();

  // Primary action (Emerald Green)
  static const Color primary = Color(0xFF10B981);
  static const Color primaryDark = Color(0xFF059669);
  static const Color primaryLight = Color(0xFF34D399);
  static const Color primarySoft = Color(0xFFECFDF5);
  static const Color onPrimary = Color(0xFFFFFFFF);

  // Brand identity (Premium Red)
  static const Color brand = Color(0xFFD32F2F);
  static const Color brandDark = Color(0xFFB71C1C);
  static const Color brandSoft = Color(0xFFFDECEA);

  static const Color backgroundLight = Color(0xFFF6F7F9);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color backgroundDark = Color(0xFF121212);
  static const Color surfaceDark = Color(0xFF1E1E1E);

  static const Color textPrimary = Color(0xFF1F2937);
  static const Color textSecondary = Color(0xFF6B7280);
  static const Color textOnDark = Color(0xFFEDEDED);

  static const Color success = Color(0xFF059669);
  static const Color warning = Color(0xFFED6C02);
  static const Color danger = Color(0xFFD32F2F);
  static const Color info = Color(0xFF1565C0);

  static const Color bloodGroupBg = Color(0xFFFDECEA);
  static const Color border = Color(0xFFE5E7EB);

  static const Color urgent = Color(0xFFB71C1C);
  static const Color borderDark = Color(0xFF2C2C2C);
  static const Color mutedDark = Color(0xFF9CA3AF);
  static const Color primarySoftDark = Color(0xFF0E2A21);

  /// Light red for links / small red text on dark surfaces (#EF5350
  /// on #121212 is >= 4.5:1; #D32F2F on dark fails contrast).
  static const Color primaryText = Color(0xFFEF5350);

  static Color link(bool isDark) => isDark ? primaryText : primaryDark;

  static const double s4 = 4;
  static const double s8 = 8;
  static const double s12 = 12;
  static const double s16 = 16;
  static const double s24 = 24;
  static const double s32 = 32;

  static const double r8 = 8;
  static const double r12 = 12;
  static const double r16 = 16;
  static const double rButton = 14;
}
