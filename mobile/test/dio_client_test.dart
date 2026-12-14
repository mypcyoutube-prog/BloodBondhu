import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/network/api_exception.dart';
import 'package:bloodbd/core/network/dio_client.dart';

void main() {
  group('DioClient.unwrap', () {
    test('returns data on a success envelope', () {
      final result = DioClient.unwrap<Map<String, dynamic>>({
        'success': true,
        'data': {'id': 1},
      });
      expect(result, {'id': 1});
    });

    test('keeps meta for PagedData', () {
      final result = DioClient.unwrap<PagedData>({
        'success': true,
        'data': {'items': []},
        'meta': {'total': 5},
      });
      expect(result.meta, {'total': 5});
    });

    test('throws a typed ApiException on an error envelope', () {
      expect(
        () => DioClient.unwrap<dynamic>({
          'success': false,
          'error': {'code': 'VALIDATION_ERROR', 'message': 'bad input'},
        }),
        throwsA(
          isA<ApiException>()
              .having((e) => e.code, 'code', 'VALIDATION_ERROR')
              .having((e) => e.message, 'message', 'bad input'),
        ),
      );
    });
  });

  group('DioClient.mapError', () {
    test('maps a backend error envelope to a typed ApiException', () {
      final error = DioException(
        requestOptions: RequestOptions(path: '/x'),
        response: Response(
          requestOptions: RequestOptions(path: '/x'),
          statusCode: 422,
          data: {
            'success': false,
            'error': {
              'code': 'VALIDATION_ERROR',
              'message': 'bad input',
              'details': {
                'name': ['required'],
              },
            },
          },
        ),
      );
      final e = DioClient.mapError(error);
      expect(e.statusCode, 422);
      expect(e.code, 'VALIDATION_ERROR');
      expect(e.details?['name'], ['required']);
    });

    test('maps connection errors to network', () {
      final error = DioException(
        requestOptions: RequestOptions(path: '/x'),
        type: DioExceptionType.connectionError,
      );
      final e = DioClient.mapError(error);
      expect(e.isNetwork, isTrue);
      expect(e.code, 'network_error');
    });

    test('maps timeouts', () {
      final error = DioException(
        requestOptions: RequestOptions(path: '/x'),
        type: DioExceptionType.receiveTimeout,
      );
      final e = DioClient.mapError(error);
      expect(e.code, 'timeout');
      expect(e.isNetwork, isTrue);
    });

    test('maps unknown errors', () {
      final error = DioException(
        requestOptions: RequestOptions(path: '/x'),
        response: Response(
          requestOptions: RequestOptions(path: '/x'),
          statusCode: 502,
        ),
      );
      final e = DioClient.mapError(error);
      expect(e.statusCode, 502);
      expect(e.code, 'unknown_error');
    });
  });
}
