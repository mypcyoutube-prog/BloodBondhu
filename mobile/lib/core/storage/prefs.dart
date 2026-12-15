import 'package:shared_preferences/shared_preferences.dart';

class Prefs {
  Prefs(this._sp);

  final SharedPreferences _sp;

  static const _keyLanguage = 'language';
  static const _keyDarkMode = 'dark_mode';
  static const _keyIntroSeen = 'intro_seen';
  static const _keyModPrivacySeen = 'mod_privacy_seen';
  static const _keyPushEnabled = 'push_enabled';
  static const _keyReducedMotion = 'reduced_motion';

  bool get isBangla => _sp.getString(_keyLanguage) != 'en';
  String get language => _sp.getString(_keyLanguage) ?? 'bn';
  bool get darkMode => _sp.getBool(_keyDarkMode) ?? false;
  bool get introSeen => _sp.getBool(_keyIntroSeen) ?? false;
  bool get modPrivacySeen => _sp.getBool(_keyModPrivacySeen) ?? false;
  bool get pushEnabled => _sp.getBool(_keyPushEnabled) ?? true;
  bool get reducedMotion => _sp.getBool(_keyReducedMotion) ?? false;

  Future<void> setLanguage(String code) => _sp.setString(_keyLanguage, code);
  Future<void> setDarkMode(bool value) => _sp.setBool(_keyDarkMode, value);
  Future<void> setIntroSeen(bool value) => _sp.setBool(_keyIntroSeen, value);
  Future<void> setModPrivacySeen(bool value) =>
      _sp.setBool(_keyModPrivacySeen, value);
  Future<void> setPushEnabled(bool value) =>
      _sp.setBool(_keyPushEnabled, value);
  Future<void> setReducedMotion(bool value) =>
      _sp.setBool(_keyReducedMotion, value);
}
