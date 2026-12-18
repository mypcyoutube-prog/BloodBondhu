import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/network/api_exception.dart';
import 'package:bloodbd/core/utils/error_keys.dart';

void main() {
  group('errorKeyFromApi', () {
    test('maps backend codes to ARB keys', () {
      expect(
        errorKeyFromApi(ApiException(
            statusCode: 429, code: 'reveal_limit_reached', message: '')),
        'errorRevealLimit',
      );
      expect(
        errorKeyFromApi(
            ApiException(statusCode: 422, code: 'invalid_date', message: '')),
        'errorInvalidDate',
      );
      expect(
        errorKeyFromApi(ApiException(
            statusCode: 403, code: 'contact_not_allowed', message: '')),
        'contactNotAllowed',
      );
      expect(
        errorKeyFromApi(
            ApiException(statusCode: 403, code: 'forbidden_role', message: '')),
        'errorForbidden',
      );
      expect(
        errorKeyFromApi(
            ApiException(statusCode: 404, code: 'not_found', message: '')),
        'errorNotFound',
      );
    });

    test('falls back to errorGeneric for unknown codes', () {
      expect(
        errorKeyFromApi(
            ApiException(statusCode: 500, code: 'mystery', message: '')),
        'errorGeneric',
      );
    });
  });
}
