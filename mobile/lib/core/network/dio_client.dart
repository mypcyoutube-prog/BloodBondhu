import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../config/env.dart';
import '../storage/secure_storage.dart';
import 'api_exception.dart';

typedef RefreshCallback = Future<bool> Function(Dio dio);

/// Stable 403 codes the backend sends for blocked accounts.
enum AccountBlockedKind { suspended, removed, unavailable }

/// Set by the Dio interceptor when the backend answers 403 with an
/// account-state code. The app shell listens and shows the blocking screen
/// WITHOUT logging out or refreshing tokens, so there is no refresh/logout
/// loop. Cleared when the session ends (logout) or the account is restored.
final accountBlockedNotifier = ValueNotifier<AccountBlockedKind?>(null);

AccountBlockedKind? _blockedKind(int? statusCode, dynamic body) {
  if (statusCode != 403 || body is! Map) return null;
  final error = body['error'];
  if (error is! Map) return null;
  switch (error['code']) {
    case 'account_suspended':
      return AccountBlockedKind.suspended;
    case 'account_removed':
      return AccountBlockedKind.removed;
    case 'account_unavailable':
      return AccountBlockedKind.unavailable;
    default:
      return null;
  }
}

/*
 * Dio client with:
 *  - Bearer token injection (from flutter_secure_storage)
 *  - one-shot 401 refresh + retry of the original request
 *  - { success, data, error } envelope unwrapping
 *  - DioError -> typed ApiException mapping
 */
class DioClient {
  DioClient({SecureStorage? secureStorage})
      : _secure = secureStorage ?? SecureStorage() {
    _dio = Dio(
      BaseOptions(
        baseUrl: Env.instance.apiBaseUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 15),
        headers: {'Accept': 'application/json'},
      ),
    );

    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          final token = await _secure.readAccessToken();
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          final response = error.response;

          // Blocked-account gate: surface the state and let the request fail
          // normally — no refresh, no logout, no retry loop.
          final blocked = _blockedKind(response?.statusCode, response?.data);
          if (blocked != null) {
            accountBlockedNotifier.value = blocked;
          }

          final isUnauthorized = response?.statusCode == 401;
          final isRefreshCall =
              error.requestOptions.path.contains('/auth/refresh');
          final alreadyRetried =
              error.requestOptions.extra['__retried__'] == true;

          if (!isUnauthorized || isRefreshCall || alreadyRetried) {
            handler.next(error);
            return;
          }

          final refreshed = await onRefresh?.call(_dio) ?? false;
          if (!refreshed) {
            handler.next(error);
            return;
          }

          final token = await _secure.readAccessToken();
          final opts = error.requestOptions;
          opts.extra['__retried__'] = true;
          opts.headers['Authorization'] = 'Bearer $token';
          try {
            final retry = await _dio.fetch<dynamic>(opts);
            handler.resolve(retry);
          } on DioException catch (e) {
            handler.next(e);
          }
        },
      ),
    );
  }

  late final Dio _dio;
  final SecureStorage _secure;

  /// Wired to SessionController.refreshTokens by the app bootstrap.
  RefreshCallback? onRefresh;

  Dio get dio => _dio;

  /// Performs the request and unwraps the { success, data, error } envelope.
  Future<T> request<T>(
    String method,
    String path, {
    Object? body,
    Map<String, dynamic>? query,
    FormData? formData,
  }) async {
    try {
      final response = await _dio.request<dynamic>(
        path,
        data: formData ?? body,
        queryParameters: query,
        options: Options(method: method),
      );
      return unwrap<T>(response.data);
    } on DioException catch (e) {
      throw mapError(e);
    }
  }

  static T unwrap<T>(dynamic body) {
    if (body is Map<String, dynamic>) {
      if (body['success'] == true && body.containsKey('data')) {
        final meta = body['meta'];
        final data = body['data'];
        if (T == PagedData) {
          return PagedData(data, meta) as T;
        }
        return data as T;
      }
      throw ApiException(
        statusCode: 200,
        code: (body['error'] as Map<String, dynamic>?)?['code']?.toString() ??
            'unknown_error',
        message:
            (body['error'] as Map<String, dynamic>?)?['message']?.toString() ??
                'Unexpected response',
      );
    }
    return body as T;
  }

  static ApiException mapError(DioException e) {
    final response = e.response;
    final data = response?.data;
    if (data is Map<String, dynamic> && data['error'] is Map<String, dynamic>) {
      final err = data['error'] as Map<String, dynamic>;
      final detailsRaw = err['details'];
      Map<String, List<String>>? details;
      if (detailsRaw is Map<String, dynamic>) {
        details = detailsRaw.map(
          (k, v) => MapEntry(k, (v as List).map((e) => e.toString()).toList()),
        );
      }
      return ApiException(
        statusCode: response!.statusCode ?? 500,
        code: err['code']?.toString() ?? 'unknown_error',
        message: err['message']?.toString() ?? 'Error',
        details: details,
      );
    }
    if (e.type == DioExceptionType.connectionError ||
        e.type == DioExceptionType.connectionTimeout) {
      return ApiException.network();
    }
    if (e.type == DioExceptionType.receiveTimeout ||
        e.type == DioExceptionType.sendTimeout) {
      return ApiException.timeout();
    }
    return ApiException.unknown(response?.statusCode ?? 0);
  }
}

/// For list endpoints the backend returns data { items, page, limit, total }
/// and optional meta. This keeps both together.
class PagedData<T> {
  PagedData(this.data, this.meta);

  final T data;
  final dynamic meta;
}

final dioClientProvider = Provider<DioClient>((ref) {
  return DioClient();
});
