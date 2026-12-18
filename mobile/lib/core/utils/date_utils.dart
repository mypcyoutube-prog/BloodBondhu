import 'package:intl/intl.dart';

class AppDateUtils {
  const AppDateUtils._();

  static String formatDate(DateTime date, {required bool banglaLocale}) {
    final formatter = DateFormat('d MMM, yyyy', banglaLocale ? 'bn' : 'en');
    return formatter.format(date);
  }

  /// Screen 15: birth date is shown as DD/MM/YYYY in the UI
  /// (e.g. 12/10/1998); the API/DB keep ISO YYYY-MM-DD.
  static String formatDob(DateTime date) {
    final mm = date.month.toString().padLeft(2, '0');
    final dd = date.day.toString().padLeft(2, '0');
    return '$dd/$mm/${date.year}';
  }

  /// ISO date (YYYY-MM-DD) for API payloads.
  static String isoDate(DateTime date) =>
      date.toIso8601String().substring(0, 10);

  static String formatDateTime(DateTime date, {required bool banglaLocale}) {
    final formatter =
        DateFormat('d MMM, yyyy hh:mm a', banglaLocale ? 'bn' : 'en');
    return formatter.format(date);
  }

  /// Notification card time label (Screen 13): "সকাল ০৯:২০" style.
  static String formatTime(DateTime date, {required bool banglaLocale}) {
    final formatter = DateFormat('hh:mm a', banglaLocale ? 'bn' : 'en');
    return formatter.format(date);
  }

  static int ageFrom(DateTime birthDate, {DateTime? now}) {
    final today = now ?? DateTime.now();
    int age = today.year - birthDate.year;
    final hadBirthday = today.month > birthDate.month ||
        (today.month == birthDate.month && today.day >= birthDate.day);
    if (!hadBirthday) age -= 1;
    return age;
  }

  static bool isBefore(DateTime date, {DateTime? now}) =>
      date.isBefore(now ?? DateTime.now());
}
