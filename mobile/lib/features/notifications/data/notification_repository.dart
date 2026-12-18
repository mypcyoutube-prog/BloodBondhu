import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/dio_client.dart';
import 'notification_models.dart';

class NotificationRepository {
  NotificationRepository(this._client);

  final DioClient _client;

  Future<({List<AppNotification> items, int total, int unread})> list({
    required int page,
    int limit = 20,
    bool unreadOnly = false,
    String? type,
  }) async {
    final data = await _client.request<PagedData>('GET', '/notifications',
        query: {
          'page': page,
          'limit': limit,
          if (unreadOnly) 'unread': 'true',
          if (type != null) 'type': type,
        });
    final body = data.data as Map<String, dynamic>;
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => AppNotification.fromJson(e as Map<String, dynamic>))
        .toList();
    return (
      items: items,
      total: (body['total'] as num? ?? 0).toInt(),
      unread: (body['unread'] as num? ?? 0).toInt(),
    );
  }

  Future<void> markRead(int id) async {
    await _client.request<void>('POST', '/notifications/$id/read');
  }

  Future<void> markAllRead() async {
    await _client.request<void>('POST', '/notifications/read-all');
  }

  Future<void> remove(int id) async {
    await _client.request<void>('DELETE', '/notifications/$id');
  }
}

final notificationRepositoryProvider = Provider<NotificationRepository>((ref) {
  return NotificationRepository(ref.watch(dioClientProvider));
});
