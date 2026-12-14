import 'package:intl/intl.dart';

class AppDateUtils {
  const AppDateUtils._();

  static String formatDate(DateTime date, {required bool banglaLocale}) {
    final formatter = DateFormat('d MMM, yyyy', banglaLocale ? 'bn' : 'en');
    return formatter.format(date);
  }

  static String formatDateTime(DateTime date, {required bool banglaLocale}) {
    final formatter =
        DateFormat('d MMM, yyyy hh:mm a', banglaLocale ? 'bn' : 'en');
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
