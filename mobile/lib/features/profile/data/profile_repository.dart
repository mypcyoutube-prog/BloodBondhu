import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:dio/dio.dart';

import '../../../core/network/dio_client.dart';
import 'profile_models.dart';

class ProfileRepository {
  ProfileRepository(this._client);

  final DioClient _client;

  Future<PublicStats> publicStats() async {
    final data =
        await _client.request<Map<String, dynamic>>('GET', '/public/stats');
    return PublicStats.fromJson(data);
  }

  Future<List<HomeBanner>> homeBanners() async {
    final data =
        await _client.request<PagedData>('GET', '/public/banners');
    final body = data.data as Map<String, dynamic>;
    return ((body['items'] as List?) ?? const [])
        .map((e) => HomeBanner.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<FeaturedDonor>> featuredDonors() async {
    final data =
        await _client.request<PagedData>('GET', '/public/featured-donors');
    final body = data.data as Map<String, dynamic>;
    return ((body['items'] as List?) ?? const [])
        .map((e) => FeaturedDonor.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Screen 16: temporary self-deactivation; sessions are revoked server-side.
  Future<void> deactivateAccount() async {
    await _client.request<void>('POST', '/users/me/deactivate');
  }

  Future<({List<DonationEntry> items, int total})> myDonations({
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>('GET', '/users/me/donations',
        query: {'page': page, 'limit': limit});
    final body = data.data as Map<String, dynamic>;
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => DonationEntry.fromJson(e as Map<String, dynamic>))
        .toList();
    return (items: items, total: (body['total'] as num? ?? 0).toInt());
  }

  Future<BadgeSummary> myBadges() async {
    final data =
        await _client.request<Map<String, dynamic>>('GET', '/users/me/badges');
    return BadgeSummary.fromJson(data);
  }

  Future<void> addDonation(DateTime donatedAt, {int? requestId}) async {
    await _client.request<void>('POST', '/donations', body: {
      'donated_at': donatedAt.toIso8601String().substring(0, 10),
      if (requestId != null) 'request_id': requestId,
    });
  }

  Future<void> setAvailability(bool isAvailable) async {
    await _client.request<void>('PATCH', '/users/me/availability',
        body: {'is_available': isAvailable});
  }

  Future<void> setLastDonation(DateTime date) async {
    await _client.request<void>('PATCH', '/users/me/last-donation',
        body: {'date': date.toIso8601String().substring(0, 10)});
  }

  Future<void> updateProfile(Map<String, dynamic> patch) async {
    await _client.request<void>('PATCH', '/users/me', body: patch);
  }

  Future<String> uploadPhoto(String filePath) async {
    final form = FormData.fromMap({
      'photo': await MultipartFile.fromFile(filePath),
    });
    final data = await _client.request<Map<String, dynamic>>(
        'POST', '/users/me/photo',
        formData: form);
    return data['photo_url'] as String;
  }

  /// Returns the deletion start date and grace days so the UI can show
  /// the exact final-removal date (30 days after the request).
  /// Confirmation: password for password accounts, OTP code for
  /// passwordless (OTP-registered) accounts.
  Future<({DateTime requestedAt, int graceDays})> deleteAccount({
    String? reason,
    String? password,
    String? otp,
  }) async {
    final data = await _client.request<Map<String, dynamic>>(
      'DELETE',
      '/users/me',
      body: {
        if (reason != null && reason.isNotEmpty) 'reason': reason,
        if (password != null && password.isNotEmpty) 'password': password,
        if (otp != null && otp.isNotEmpty) 'otp': otp,
      },
    );
    return (
      requestedAt:
          DateTime.tryParse(data['deletion_requested_at'].toString()) ??
              DateTime.now(),
      graceDays: (data['grace_days'] as num? ?? 30).toInt(),
    );
  }

  /// Sends the confirmation code for passwordless accounts.
  Future<void> requestDeletionOtp() async {
    await _client.request<void>('POST', '/users/me/deletion-otp');
  }

  /// Cancels a pending deletion during the 30-day window.
  Future<void> cancelDeletion() async {
    await _client.request<void>('POST', '/users/me/delete-cancel');
  }
}

final profileRepositoryProvider = Provider<ProfileRepository>((ref) {
  return ProfileRepository(ref.watch(dioClientProvider));
});
