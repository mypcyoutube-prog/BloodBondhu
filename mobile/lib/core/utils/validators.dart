import 'phone_utils.dart';

class Validators {
  const Validators._();

  static String? phone(String? value) {
    if (value == null || value.trim().isEmpty) return 'phone_required';
    if (!PhoneUtils.isValidBdMobile(value)) return 'phone_invalid';
    return null;
  }

  static final RegExp _emailRe = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

  static String? email(String? value) {
    if (value == null || value.trim().isEmpty) return 'email_required';
    if (!_emailRe.hasMatch(value.trim())) return 'email_invalid';
    return null;
  }

  /// Login identifier: an email when the text has an @, otherwise a
  /// Bangladeshi mobile number.
  static String? identifier(String? value) {
    final v = value?.trim() ?? '';
    if (v.contains('@')) return email(v);
    return phone(v);
  }

  static String? otp(String? value) {
    if (value == null || value.trim().length != 6) return 'otp_invalid';
    return null;
  }

  static String? name(String? value) {
    if (value == null || value.trim().length < 3) return 'name_invalid';
    if (value.trim().length > 120) return 'name_invalid';
    return null;
  }

  static String? birthDate(DateTime? value, {DateTime? now}) {
    if (value == null) return 'birthdate_required';
    final today = now ?? DateTime.now();
    int age = today.year - value.year;
    final hadBirthday = today.month > value.month ||
        (today.month == value.month && today.day >= value.day);
    if (!hadBirthday) age -= 1;
    if (age < 18) return 'age_under_18';
    if (age > 100) return 'age_invalid';
    return null;
  }

  static String? weight(String? value) {
    if (value == null || value.trim().isEmpty) return null;
    final w = int.tryParse(value);
    if (w == null || w < 20 || w > 200) return 'weight_invalid';
    return null;
  }
}
