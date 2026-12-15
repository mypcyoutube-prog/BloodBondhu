import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/dio_client.dart';
import 'donor_models.dart';

class DonorRepository {
  DonorRepository(this._client);

  final DioClient _client;

  Future<DonorSearchResult> search({
    required String bloodGroup,
    required int districtId,
    int? upazilaId,
    int? unionId,
    String? sadar,
    bool available = true,
    bool eligibleOnly = true,
    bool widen = false,
    int page = 1,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>('GET', '/donors', query: {
      'blood_group': bloodGroup,
      'district_id': districtId,
      if (upazilaId != null) 'upazila_id': upazilaId,
      if (unionId != null) 'union_id': unionId,
      if (sadar != null) 'sadar': sadar,
      'available': available ? 1 : 0,
      'eligible_only': eligibleOnly ? 1 : 0,
      'widen': widen ? 1 : 0,
      'page': page,
      'limit': limit,
    });
    final body = data.data as Map<String, dynamic>;
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => DonorSummary.fromJson(e as Map<String, dynamic>))
        .toList();
    return DonorSearchResult(
      items: items,
      meta: DonorSearchMeta.fromJson(
          (body['meta'] as Map<String, dynamic>?) ?? const {}),
    );
  }

  Future<String> contactRequest(int donorId) async {
    final data = await _client.request<Map<String, dynamic>>(
        'POST', '/donors/$donorId/contact-request');
    return data['phone'] as String;
  }

  Future<PublicUser> publicProfile(int userId) async {
    final data = await _client.request<Map<String, dynamic>>(
        'GET', '/users/$userId/public');
    return PublicUser.fromJson(data);
  }
}

final donorRepositoryProvider = Provider<DonorRepository>((ref) {
  return DonorRepository(ref.watch(dioClientProvider));
});
