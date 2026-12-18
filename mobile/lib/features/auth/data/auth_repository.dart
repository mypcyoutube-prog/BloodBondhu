import 'package:dio/dio.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/storage/secure_storage.dart';
import 'user_model.dart';

/// Thrown when the backend answers a password login with an OTP challenge
/// (moderator+ on a new device). Carries the short-lived login_token.
class Login2faRequired implements Exception {
  Login2faRequired(this.loginToken);

  final String loginToken;
}

class AuthRepository {
  AuthRepository(this._client, this._secure);

  final DioClient _client;
  final SecureStorage _secure;

  /// Identifier (phone or email) + password login (used whenever gateway
  /// OTP is disabled in the admin panel). Returns the signed-in user after
  /// saving tokens.
  Future<UserModel> loginWithPassword(
      String identifier, String password) async {
    final data = await _client.request<Map<String, dynamic>>(
        'POST', '/auth/login',
        body: {'identifier': identifier, 'password': password});
    if (data['otp_required'] == true && data['login_token'] is String) {
      throw Login2faRequired(data['login_token'] as String);
    }
    await _secure.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  /// Sends a reset code to the account behind the given identifier
  /// (email or phone). The code is delivered by email or SMS depending on
  /// what the admin configured.
  Future<void> forgotPassword(String identifier) async {
    await _client.request<void>('POST', '/auth/forgot-password',
        body: {'identifier': identifier});
  }

  /// Second step of the two-factor login for moderators+ on a new device.
  Future<UserModel> verifyTwoFactor(String loginToken, String code) async {
    final data = await _client.request<Map<String, dynamic>>(
        'POST', '/auth/login/verify-2fa',
        body: {'login_token': loginToken, 'code': code});
    await _secure.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<void> resetPassword(
      String identifier, String code, String newPassword) async {
    await _client.request<void>('POST', '/auth/reset-password', body: {
      'identifier': identifier,
      'code': code,
      'new_password': newPassword,
    });
  }

  Future<VerifyResult> verifyIdToken(String idToken,
      {String? deviceInfo}) async {
    final data = await _client.request<Map<String, dynamic>>(
        'POST', '/auth/verify-token',
        body: {'idToken': idToken, 'deviceInfo': deviceInfo});
    final isNew = data['isNewUser'] as bool;
    if (isNew) {
      final regToken = data['registrationToken'] as String;
      await _secure.saveRegistrationToken(regToken);
      return const VerifyResult(isNewUser: true);
    }
    await _secure.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    return VerifyResult(
      isNewUser: false,
      user: UserModel.fromJson(data['user'] as Map<String, dynamic>),
    );
  }

  Future<UserModel> register(Map<String, dynamic> payload) async {
    final regToken = await _secure.readRegistrationToken();
    final body = regToken == null || regToken.isEmpty
        ? payload
        : {'registrationToken': regToken, ...payload};
    final data = await _client
        .request<Map<String, dynamic>>('POST', '/auth/register', body: body);
    await _secure.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    await _secure.saveRegistrationToken('');
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<String?> refreshTokens() async {
    final refreshToken = await _secure.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return null;
    try {
      final res = await _client.dio.post<dynamic>('/auth/refresh',
          data: {'refreshToken': refreshToken},
          options: Options(extra: {'__skipAuth__': true}));
      final data = DioClient.unwrap<Map<String, dynamic>>(res.data);
      await _secure.saveTokens(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      );
      return data['accessToken'] as String;
    } on DioException {
      return null;
    }
  }

  Future<UserModel?> me() async {
    final data = await _client.request<Map<String, dynamic>>('GET', '/auth/me');
    return UserModel.fromJson(data);
  }

  Future<List<RoleSnapshot>> myRoles() async {
    final data = await _client.request<dynamic>('GET', '/roles/my');
    final items = (data as List)
        .map((e) => RoleSnapshot.fromJson(e as Map<String, dynamic>))
        .toList();
    return items;
  }

  Future<void> logout() async {
    try {
      // Best-effort: stop pushes to this device before the session dies.
      await _client.request<void>('DELETE', '/auth/fcm-token');
    } catch (_) {
      // Offline or already invalid: local cleanup below is enough.
    }
    final refreshToken = await _secure.readRefreshToken();
    if (refreshToken != null && refreshToken.isNotEmpty) {
      try {
        await _client.request<void>('POST', '/auth/logout',
            body: {'refreshToken': refreshToken});
      } on ApiException {
        // Token may already be invalid; clearing local state is enough.
      }
    }
    await _secure.clearAll();
  }

  Future<void> logoutAll() async {
    await _client.request<void>('POST', '/auth/logout-all');
  }

  /// Called when the user turns push off in Settings: the backend clears
  /// users.fcm_token so no more pushes are sent to this device.
  Future<void> removeFcmToken() async {
    await _client.request<void>('DELETE', '/auth/fcm-token');
  }

  /// Keeps the current session alive by passing the stored refresh token.
  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final refreshToken = await _secure.readRefreshToken();
    await _client.request<void>(
      'POST',
      '/auth/change-password',
      body: {
        'current_password': currentPassword,
        'new_password': newPassword,
        if (refreshToken != null && refreshToken.isNotEmpty)
          'keep_refresh_token': refreshToken,
      },
    );
  }

  Future<void> saveFcmToken(String token) async {
    await _client
        .request<void>('POST', '/auth/fcm-token', body: {'fcmToken': token});
  }
}

class VerifyResult {
  const VerifyResult({required this.isNewUser, this.user});

  final bool isNewUser;
  final UserModel? user;
}
