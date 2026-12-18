import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/dio_client.dart';
import 'notice_models.dart';

class NoticeRepository {
  NoticeRepository(this._client);

  final DioClient _client;

  /// Cursor-paginated, scope-aware notice feed for the signed-in user.
  Future<({List<Notice> items, String? nextCursor})> feed({
    String? type,
    String? display,
    String? cursor,
    int limit = 20,
  }) async {
    final data =
        await _client.request<Map<String, dynamic>>('GET', '/notices', query: {
      if (type != null) 'type': type,
      if (display != null) 'display': display,
      if (cursor != null) 'cursor': cursor,
      'limit': limit,
    });
    final items = ((data['items'] as List?) ?? const [])
        .map((e) => Notice.fromJson(e as Map<String, dynamic>))
        .toList();
    return (items: items, nextCursor: data['next_cursor'] as String?);
  }

  Future<Notice> detail(int id) async {
    final data =
        await _client.request<Map<String, dynamic>>('GET', '/notices/$id');
    return Notice.fromJson(data);
  }

  Future<void> markRead(int id) async {
    await _client.request<Map<String, dynamic>>('POST', '/notices/$id/read');
  }

  /// Marks the current user interested in an event. Server-side this is
  /// idempotent (unique user+event); the UI disables the button after the
  /// first successful call.
  Future<void> eventInterest(int id) async {
    await _client.request<Map<String, dynamic>>('POST', '/events/$id/interest');
  }

  Future<int> unreadCount() async {
    final data = await _client.request<Map<String, dynamic>>(
        'GET', '/notices/unread-count');
    return (data['unread'] as num? ?? 0).toInt();
  }

  /// Institution list for the "Nearby hospitals / blood banks" block.
  Future<({List<HospitalSummary> items, int total})> hospitals({
    int? districtId,
    int? upazilaId,
    String? type,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>('GET', '/hospitals', query: {
      if (districtId != null) 'district_id': districtId,
      if (upazilaId != null) 'upazila_id': upazilaId,
      if (type != null) 'type': type,
      'page': page,
      'limit': limit,
    });
    final body = data.data as Map<String, dynamic>;
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => HospitalSummary.fromJson(e as Map<String, dynamic>))
        .toList();
    return (items: items, total: (body['total'] as num? ?? 0).toInt());
  }

  /// Upcoming events/camps for the home block and the events list.
  Future<({List<EventSummary> items, int total})> events({
    int? districtId,
    int? upazilaId,
    int days = 60,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>('GET', '/events', query: {
      if (districtId != null) 'district_id': districtId,
      if (upazilaId != null) 'upazila_id': upazilaId,
      'days': days,
      'page': page,
      'limit': limit,
    });
    final body = data.data as Map<String, dynamic>;
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => EventSummary.fromJson(e as Map<String, dynamic>))
        .toList();
    return (items: items, total: (body['total'] as num? ?? 0).toInt());
  }
}

final noticeRepositoryProvider = Provider<NoticeRepository>((ref) {
  return NoticeRepository(ref.watch(dioClientProvider));
});
