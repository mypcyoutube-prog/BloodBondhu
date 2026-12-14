/*
 * Displays numbers in Bangla digits when the app language is Bangla.
 * Bangla digit option: 0-9 -> ০-৯.
 */
class BanglaDigits {
  const BanglaDigits._();

  static const _bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  static String convert(String input) {
    final buffer = StringBuffer();
    for (final ch in input.runes) {
      final c = String.fromCharCode(ch);
      final code = c.codeUnitAt(0);
      if (code >= 0x30 && code <= 0x39) {
        buffer.write(_bnDigits[code - 0x30]);
      } else {
        buffer.write(c);
      }
    }
    return buffer.toString();
  }

  static String number(num value, {required bool bangla}) =>
      bangla ? convert(value.toString()) : value.toString();
}
