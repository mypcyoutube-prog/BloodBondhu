import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/dio_client.dart';
import '../../../core/utils/phone_utils.dart';
import 'request_models.dart';

class RequestRepository {
  RequestRepository(this._client);

  final DioClient _client;

  Future<({List<BloodRequest> items, int total})> feed({
    String? bloodGroup,
    int? districtId,
    int? upazilaId,
    int? unionId,
    bool urgentOnly = false,
    String status = 'active',
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>('GET', '/requests', query: {
      if (bloodGroup != null) 'blood_group': bloodGroup,
      if (districtId != null) 'district_id': districtId,
      if (upazilaId != null) 'upazila_id': upazilaId,
      if (unionId != null) 'union_id': unionId,
      if (urgentOnly) 'is_urgent': 1,
      'status': status,
      'page': page,
      'limit': limit,
    });
    final body = data.data as Map<String, dynamic>;
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => BloodRequest.fromJson(e as Map<String, dynamic>))
        .toList();
    return (items: items, total: (body['total'] as num? ?? 0).toInt());
  }

  Future<({List<BloodRequest> items, int total})> mine({
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>('GET', '/requests/mine',
        query: {'page': page, 'limit': limit});
    final body = data.data as Map<String, dynamic>;
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => BloodRequest.fromJson(e as Map<String, dynamic>))
        .toList();
    return (items: items, total: (body['total'] as num? ?? 0).toInt());
  }

  Future<BloodRequest> detail(int id) async {
    final data =
        await _client.request<Map<String, dynamic>>('GET', '/requests/$id');
    return BloodRequest.fromJson(data);
  }

  Future<BloodRequest> create({
    String? patientName,
    required String bloodGroup,
    required int bags,
    String? hospitalName,
    int? hospitalId,
    required int districtId,
    required int upazilaId,
    int? unionId,
    required String contactPhone,
    String? note,
    bool isUrgent = false,
    required DateTime neededBy,
  }) async {
    final data =
        await _client.request<Map<String, dynamic>>('POST', '/requests', body: {
      if (patientName != null && patientName.trim().isNotEmpty)
        'patient_name': patientName.trim(),
      'blood_group': bloodGroup,
      'bags': bags,
      if (hospitalId != null) 'hospital_id': hospitalId,
      if (hospitalName != null && hospitalName.trim().isNotEmpty)
        'hospital_name': hospitalName.trim(),
      'district_id': districtId,
      'upazila_id': upazilaId,
      if (unionId != null) 'union_id': unionId,
      'contact_phone': PhoneUtils.toE164(contactPhone),
      if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
      'is_urgent': isUrgent,
      'needed_by': neededBy.toIso8601String(),
    });
    return BloodRequest.fromJson(data);
  }

  Future<BloodRequest> update(
    int id, {
    String? patientName,
    String? bloodGroup,
    int? bags,
    String? hospitalName,
    int? districtId,
    int? upazilaId,
    int? unionId,
    String? contactPhone,
    String? note,
    bool? isUrgent,
    DateTime? neededBy,
  }) async {
    final data = await _client
        .request<Map<String, dynamic>>('PATCH', '/requests/$id', body: {
      if (patientName != null) 'patient_name': patientName.trim(),
      if (bloodGroup != null) 'blood_group': bloodGroup,
      if (bags != null) 'bags': bags,
      if (hospitalName != null) 'hospital_name': hospitalName.trim(),
      if (districtId != null) 'district_id': districtId,
      if (upazilaId != null) 'upazila_id': upazilaId,
      if (unionId != null) 'union_id': unionId,
      if (contactPhone != null)
        'contact_phone': PhoneUtils.toE164(contactPhone),
      if (note != null) 'note': note.trim(),
      if (isUrgent != null) 'is_urgent': isUrgent,
      if (neededBy != null) 'needed_by': neededBy.toIso8601String(),
    });
    return BloodRequest.fromJson(data);
  }

  Future<void> respond(int id, {String? message}) async {
    await _client.request<void>('POST', '/requests/$id/respond',
        body: {if (message != null) 'message': message});
  }

  Future<void> cancelRespond(int id) async {
    await _client.request<void>('DELETE', '/requests/$id/respond');
  }

  Future<List<RequestResponder>> responders(int id) async {
    final data = await _client.request<Map<String, dynamic>>(
        'GET', '/requests/$id/responders');
    final items = (data['items'] as List?) ?? const [];
    return items
        .map((e) => RequestResponder.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> fulfill(int id, List<int> donorIds) async {
    await _client.request<void>('POST', '/requests/$id/fulfill',
        body: {'donor_ids': donorIds});
  }

  Future<void> close(int id) async {
    await _client.request<void>('POST', '/requests/$id/close');
  }

  Future<void> report(int id, String reason) async {
    await _client.request<void>('POST', '/requests/$id/report',
        body: {'reason': reason});
  }

  /// Reveals the requester's phone (rate limited + logged server-side).
  Future<String> contactPhone(int id) async {
    final data = await _client.request<Map<String, dynamic>>(
        'POST', '/requests/$id/contact');
    return data['phone'] as String;
  }
}

final requestRepositoryProvider = Provider<RequestRepository>((ref) {
  return RequestRepository(ref.watch(dioClientProvider));
});
