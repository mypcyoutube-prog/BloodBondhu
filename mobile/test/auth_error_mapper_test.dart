import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/features/auth/presentation/controllers/auth_controller.dart';

void main() {
  group('AuthErrorMapper.fromApiCode', () {
    test('maps session related codes', () {
      expect(AuthErrorMapper.fromApiCode('SESSION_EXPIRED'),
          'errorSessionExpired');
      expect(AuthErrorMapper.fromApiCode('REGISTRATION_TOKEN_INVALID'),
          'errorSessionExpired');
      expect(AuthErrorMapper.fromApiCode('UNAUTHORIZED'),
          'errorSessionExpired');
    });

    test('maps backend domain codes', () {
      expect(AuthErrorMapper.fromApiCode('TOO_MANY_REQUESTS'),
          'errorTooManyRequests');
      expect(AuthErrorMapper.fromApiCode('ACCOUNT_SUSPENDED'),
          'errorAccountSuspended');
      expect(AuthErrorMapper.fromApiCode('ACCOUNT_REMOVED'),
          'errorAccountRemoved');
      expect(AuthErrorMapper.fromApiCode('INVALID_AREA'), 'errorInvalidArea');
      expect(AuthErrorMapper.fromApiCode('VALIDATION_ERROR'),
          'errorValidation');
    });

    test('maps unknown codes to a generic message', () {
      expect(AuthErrorMapper.fromApiCode('WHATEVER'), 'errorUnknown');
      expect(AuthErrorMapper.fromApiCode(''), 'errorUnknown');
    });

    test('maps password-auth error codes', () {
      expect(AuthErrorMapper.fromApiCode('invalid_credentials'),
          'errorWrongPassword');
      expect(AuthErrorMapper.fromApiCode('phone_already_registered'),
          'errorPhoneTaken');
      expect(AuthErrorMapper.fromApiCode('otp_required'), 'errorOtpRequired');
    });
  });

  group('AuthErrorMapper.fromFirebaseCode', () {
    test('maps firebase auth codes', () {
      expect(AuthErrorMapper.fromFirebaseCode('invalid-phone-number'),
          'errorPhoneInvalid');
      expect(AuthErrorMapper.fromFirebaseCode('invalid-verification-code'),
          'wrongOtp');
      expect(AuthErrorMapper.fromFirebaseCode('invalid-verification-id'),
          'wrongOtp');
      expect(AuthErrorMapper.fromFirebaseCode('too-many-requests'),
          'errorTooManyRequests');
      expect(AuthErrorMapper.fromFirebaseCode('network-request-failed'),
          'errorNetwork');
    });

    test('falls back to a generic message', () {
      expect(AuthErrorMapper.fromFirebaseCode('something-new'),
          'errorUnknown');
    });
  });
}
