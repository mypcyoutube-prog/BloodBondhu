import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'prefs.dart';

final prefsProvider = Provider<Prefs>(
  (ref) => throw UnimplementedError('Override in bootstrap with real Prefs'),
);

final localeIsBanglaProvider = StateProvider<bool>((ref) {
  return ref.watch(prefsProvider).isBangla;
});

final darkModeProvider = StateProvider<bool>((ref) {
  return ref.watch(prefsProvider).darkMode;
});

final reducedMotionProvider = StateProvider<bool>((ref) {
  return ref.watch(prefsProvider).reducedMotion;
});

final pushEnabledProvider = StateProvider<bool>((ref) {
  return ref.watch(prefsProvider).pushEnabled;
});

/// Per-category push preferences keyed by backend notification type
/// (BLOOD_REQUEST_MATCH, REQUEST_RESPONSE, BROADCAST, DONATION_REMINDER,
/// EVENT, BADGE_EARNED). Missing key means enabled.
final pushPrefsProvider = StateProvider<Map<String, bool>>((ref) {
  return Map.of(ref.watch(prefsProvider).pushPrefs);
});
