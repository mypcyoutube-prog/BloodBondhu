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
