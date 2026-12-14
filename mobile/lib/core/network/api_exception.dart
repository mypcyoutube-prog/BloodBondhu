/*
 * Typed error with the backend error.code so the UI can show a friendly,
 * localized message. The mapping from code -> message lives in the ARB files.
 */
class ApiException implements Exception {
  ApiException({
    required this.statusCode,
    required this.code,
    required this.message,
    this.details,
  });

  final int statusCode;
  final String code;
  final String message;
  final Map<String, List<String>>? details;

  bool get isAuthError => statusCode == 401;
  bool get isForbidden => statusCode == 403;
  bool get isNetwork => code == 'network_error' || code == 'timeout';

  factory ApiException.network() => ApiException(
        statusCode: 0,
        code: 'network_error',
        message: 'Network unavailable',
      );

  factory ApiException.timeout() => ApiException(
        statusCode: 0,
        code: 'timeout',
        message: 'Request timed out',
      );

  factory ApiException.unknown(int statusCode) => ApiException(
        statusCode: statusCode,
        code: 'unknown_error',
        message: 'Unexpected error',
      );

  @override
  String toString() => 'ApiException($statusCode, $code, $message)';
}
