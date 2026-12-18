/// Bangla numeral conversion for counts shown in the UI (Screen 11+: ১২৮).
class BanglaNumerals {
  const BanglaNumerals._();

  static const _digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

  static String convert(String input) {
    final buffer = StringBuffer();
    for (final code in input.codeUnits) {
      if (code >= 0x30 && code <= 0x39) {
        buffer.write(_digits[code - 0x30]);
      } else {
        buffer.writeCharCode(code);
      }
    }
    return buffer.toString();
  }

  static String count(int n, bool bangla) => bangla ? convert('$n') : '$n';
}
