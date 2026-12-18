import 'package:flutter/material.dart';

/// Design tokens — exact values extracted from the reference mockups.
///
/// Reference-exact palette:
/// - Premium Red  #D20E1F = brand identity: logo, blood badges, urgent flags,
///   alerts and the auth/onboarding CTA gradient (#D20E1F -> #B00D18).
/// - Emerald Green #01895B = primary action inside the app (CTA buttons),
///   verified badge, success, active bottom-nav item.
/// - Dark Navy #152830 = headings / primary text.
/// - Soft tints: rose #FCF4F4 / #FCECEC, mint #F4FCFC / #ECFCF4,
///   blue #F4F4FC, orange #FCF4EC, purple #FCECF4.
class AppColors {
  const AppColors._();

  // Primary action (Emerald Green #01895B)
  static const Color primary = Color(0xFF01895B);
  static const Color primaryDark = Color(0xFF02714A);
  static const Color primaryLight = Color(0xFF009963);
  static const Color primarySoft = Color(0xFFECFCF4);
  static const Color onPrimary = Color(0xFFFFFFFF);

  // Brand identity (Premium Red #D20E1F)
  static const Color brand = Color(0xFFD20E1F);
  static const Color brandDark = Color(0xFFB00D18);
  static const Color brandSoft = Color(0xFFFCECEC);
  static const Color brandTint = Color(0xFFFCF4F4);

  static const Color backgroundLight = Color(0xFFF6F7F9);
  static const Color surfaceLight = Color(0xFFFFFFFF);
  static const Color backgroundDark = Color(0xFF121212);
  static const Color surfaceDark = Color(0xFF1E1E1E);

  // Dark Navy heading text, #272727 body text.
  static const Color textPrimary = Color(0xFF152830);
  static const Color textBody = Color(0xFF272727);
  static const Color textSecondary = Color(0xFF6B7280);
  static const Color textOnDark = Color(0xFFEDEDED);

  static const Color success = Color(0xFF01895B);
  static const Color warning = Color(0xFFED6C02);
  static const Color danger = Color(0xFFD20E1F);
  static const Color info = Color(0xFF1565C0);

  static const Color bloodGroupBg = Color(0xFFFCECEC);
  static const Color border = Color(0xFFE5E7EB);

  static const Color urgent = Color(0xFFB00D18);
  static const Color borderDark = Color(0xFF2C2C2C);
  static const Color mutedDark = Color(0xFF9CA3AF);
  static const Color primarySoftDark = Color(0xFF0E2A21);

  /// Category tint backgrounds from the reference cards.
  static const Color mintSoft = Color(0xFFF4FCFC);
  static const Color blueSoft = Color(0xFFF4F4FC);
  static const Color orangeSoft = Color(0xFFFCF4EC);
  static const Color purpleSoft = Color(0xFFFCECF4);
  static const Color purple = Color(0xFF8718BF);

  /// Screen 02 (Language Selection) reference tokens: selected card wash and
  /// the gray-navy subtitle text.
  static const Color languageSelectedBg = Color(0xFFFEF0F0);
  static const Color languageSubtitle = Color(0xFF53616C);
  static const Color languageCardBorder = Color(0xFFF3E9E9);
  static const Color languageDotIdle = Color(0xFFC9CED4);

  /// Light red for links / small red text on dark surfaces (#EF5350
  /// on #121212 is >= 4.5:1; #D20E1F on dark fails contrast).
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
