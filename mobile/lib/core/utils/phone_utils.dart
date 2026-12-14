/*
 * Bangladesh mobile numbers. Users type 01XXXXXXXXX; the backend expects
 * E.164 (+8801XXXXXXXXX).
 */
class PhoneUtils {
  const PhoneUtils._();

  static const String countryCode = '+880';

  static String stripBanglaDigits(String input) {
    const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    final buffer = StringBuffer();
    for (final ch in input.runes) {
      final c = String.fromCharCode(ch);
      final idx = bn.indexOf(c);
      buffer.write(idx >= 0 ? '$idx' : c);
    }
    return buffer.toString();
  }

  static String sanitize(String raw) {
    var digits = stripBanglaDigits(raw).replaceAll(RegExp(r'[^0-9]'), '');
    if (digits.startsWith('880')) digits = digits.substring(3);
    if (digits.startsWith('0')) digits = digits.substring(1);
    return digits;
  }

  static String toE164(String raw) => '$countryCode${sanitize(raw)}';

  static bool isValidBdMobile(String raw) {
    final local = sanitize(raw);
    return RegExp(r'^1[3-9][0-9]{8}$').hasMatch(local);
  }
}
