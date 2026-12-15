import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/utils/validators.dart';

void main() {
  group('Validators.phone', () {
    test('accepts valid 01XXXXXXXXX numbers', () {
      expect(Validators.phone('01712345678'), isNull);
      expect(Validators.phone('01900000000'), isNull);
    });

    test('accepts +880 / 880 prefixes and Bangla digits', () {
      expect(Validators.phone('+8801712345678'), isNull);
      expect(Validators.phone('8801712345678'), isNull);
      expect(Validators.phone('০১৭১২৩৪৫৬৭৮'), isNull);
    });

    test('rejects invalid numbers', () {
      expect(Validators.phone(null), isNotNull);
      expect(Validators.phone(''), isNotNull);
      expect(Validators.phone('12345678'), isNotNull);
      expect(Validators.phone('01123456789'), isNotNull); // 11 prefix invalid
      expect(Validators.phone('0171234567'), isNotNull); // 9 digits
    });
  });

  group('Validators.otp', () {
    test('accepts exactly 6 digits', () {
      expect(Validators.otp('123456'), isNull);
      expect(Validators.otp('000000'), isNull);
    });

    test('rejects wrong lengths and non digits', () {
      expect(Validators.otp('12345'), isNotNull);
      expect(Validators.otp('1234567'), isNotNull);
      expect(Validators.otp(null), isNotNull);
    });
  });

  group('Validators.name', () {
    test('accepts names of 3+ characters', () {
      expect(Validators.name('Rahim'), isNull);
      expect(Validators.name('রহিম উদ্দিন'), isNull);
    });

    test('rejects too short / too long', () {
      expect(Validators.name('ab'), isNotNull);
      expect(Validators.name('a' * 121), isNotNull);
    });
  });

  group('Validators.birthDate (18+ rule)', () {
    final now = DateTime(2025, 6, 15);

    test('18th birthday today is allowed', () {
      expect(
        Validators.birthDate(DateTime(2007, 6, 15), now: now),
        isNull,
      );
    });

    test('18th birthday tomorrow is rejected', () {
      expect(
        Validators.birthDate(DateTime(2007, 6, 16), now: now),
        'age_under_18',
      );
    });

    test('under 18 is rejected', () {
      expect(
        Validators.birthDate(DateTime(2010, 1, 1), now: now),
        'age_under_18',
      );
    });

    test('missing date is rejected', () {
      expect(Validators.birthDate(null, now: now), 'birthdate_required');
    });
  });

  group('Validators.weight', () {
    test('empty is allowed (optional field)', () {
      expect(Validators.weight(''), isNull);
      expect(Validators.weight(null), isNull);
    });

    test('accepts 20-200', () {
      expect(Validators.weight('20'), isNull);
      expect(Validators.weight('65'), isNull);
      expect(Validators.weight('200'), isNull);
    });

    test('rejects out of range or non numeric', () {
      expect(Validators.weight('19'), 'weight_invalid');
      expect(Validators.weight('201'), 'weight_invalid');
      expect(Validators.weight('abc'), 'weight_invalid');
    });
  });

  group('Validators.email', () {
    test('accepts a valid address', () {
      expect(Validators.email('rahim@gmail.com'), isNull);
      expect(Validators.email(' Rahim@Gmail.com '), isNull);
    });

    test('rejects missing or malformed addresses', () {
      expect(Validators.email(''), 'email_required');
      expect(Validators.email(null), 'email_required');
      expect(Validators.email('rahim'), 'email_invalid');
      expect(Validators.email('rahim@gmail'), 'email_invalid');
    });
  });

  group('Validators.identifier', () {
    test('routes @-texts to the email rules', () {
      expect(Validators.identifier('rahim@gmail.com'), isNull);
      expect(Validators.identifier('rahim@gmail'), 'email_invalid');
    });

    test('routes plain numbers to the phone rules', () {
      expect(Validators.identifier('01700000000'), isNull);
      expect(Validators.identifier('12345'), 'phone_invalid');
      expect(Validators.identifier(''), 'phone_required');
    });
  });
}
