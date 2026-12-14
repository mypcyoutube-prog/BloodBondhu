import '../../../core/network/dio_client.dart';
import 'moderation_models.dart';

class ModerationRepository {
  ModerationRepository(this._client);

  final DioClient _client;

  static Map<String, dynamic> _list(Map<String, dynamic> body) {
    final items = ((body['items'] as List?) ?? const [])
        .map((e) => e as Map<String, dynamic>)
        .toList();
    return {'items': items, 'total': (body['total'] as num?)?.toInt() ?? 0};
  }

  static List<Map<String, dynamic>> _rows(dynamic data) {
    if (data is List) {
      return data.whereType<Map<String, dynamic>>().toList();
    }
    if (data is Map<String, dynamic>) {
      final raw = (data['items'] as List?) ?? (data['roles'] as List?) ?? const [];
      return raw.whereType<Map<String, dynamic>>().toList();
    }
    return const [];
  }

  // ---- App config (public) ----

  Future<AppInfo> appConfig() async {
    final data = await _client.request<Map<String, dynamic>>(
        'GET', '/public/app-config');
    return AppInfo.fromJson(data);
  }

  // ---- Stats ----

  Future<StatsOverview> overview() async {
    final data = await _client
        .request<Map<String, dynamic>>('GET', '/admin/stats/overview');
    return StatsOverview.fromJson(data);
  }

  // ---- Request moderation ----

  Future<({List<AdminRequest> items, int total})> adminRequests({
    String? status,
    String? bloodGroup,
    int? districtId,
    int? upazilaId,
    int? unionId,
    bool reportedOnly = false,
    String? escalatedLevel,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/admin/requests',
        query: {
          if (status != null) 'status': status,
          if (bloodGroup != null) 'blood_group': bloodGroup,
          if (districtId != null) 'district_id': districtId,
          if (upazilaId != null) 'upazila_id': upazilaId,
          if (unionId != null) 'union_id': unionId,
          if (reportedOnly) 'reported': 1,
          if (escalatedLevel != null) 'escalated_level': escalatedLevel,
          'page': page,
          'limit': limit,
        });
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(AdminRequest.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  Future<void> hideRequest(int id, String reason) =>
      _client.request<void>('POST', '/admin/requests/$id/hide',
          body: {'reason': reason});

  Future<void> restoreRequest(int id) =>
      _client.request<void>('POST', '/admin/requests/$id/restore');

  Future<void> requestRequestDelete(int id, String reason) =>
      _client.request<void>('POST', '/admin/requests/$id/delete-request',
          body: {'reason': reason});

  // ---- User management ----

  Future<({List<AdminUser> items, int total})> adminUsers({
    String? q,
    String? bloodGroup,
    String? status,
    bool? verified,
    int? districtId,
    int? upazilaId,
    int? unionId,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/admin/users',
        query: {
          if (q != null && q.isNotEmpty) 'q': q,
          if (bloodGroup != null) 'blood_group': bloodGroup,
          if (status != null) 'status': status,
          if (verified != null) 'is_verified': verified ? 1 : 0,
          if (districtId != null) 'district_id': districtId,
          if (upazilaId != null) 'upazila_id': upazilaId,
          if (unionId != null) 'union_id': unionId,
          'page': page,
          'limit': limit,
        });
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(AdminUser.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  Future<AdminUserDetail> adminUserDetail(int id) async {
    final data =
        await _client.request<Map<String, dynamic>>('GET', '/admin/users/$id');
    return AdminUserDetail.fromJson(data);
  }

  Future<void> verifyUser(int id) =>
      _client.request<void>('POST', '/admin/users/$id/verify');

  Future<void> suspendUser(int id, String reason) =>
      _client.request<void>('POST', '/admin/users/$id/suspend',
          body: {'reason': reason});

  Future<void> unsuspendUser(int id) =>
      _client.request<void>('POST', '/admin/users/$id/unsuspend');

  Future<void> requestUserDelete(int id, String reason) =>
      _client.request<void>('POST', '/admin/users/$id/delete-request',
          body: {'reason': reason});

  // ---- Appointments ----

  Future<({List<AssignmentItem> items, int total})> assignments({
    String? status,
    String? role,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/assignments',
        query: {
          if (status != null) 'status': status,
          if (role != null) 'role': role,
          'page': page,
          'limit': limit,
        });
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(AssignmentItem.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  Future<void> proposeAssignment({
    int? userId,
    String? phone,
    required String role,
    required String scopeType,
    int? scopeId,
  }) =>
      _client.request<void>('POST', '/assignments', body: {
        if (userId != null) 'user_id': userId,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
        'role': role,
        'scope_type': scopeType,
        if (scopeId != null) 'scope_id': scopeId,
      });

  Future<void> removeAssignment(int id, String reason) =>
      _client.request<void>('POST', '/assignments/$id/remove',
          body: {'reason': reason});

  Future<List<Candidate>> searchCandidates(String q,
      {int limit = 20}) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/users/search-candidates',
        query: {'q': q, 'limit': limit});
    return _rows(data.data)
        .map((e) => Candidate.fromJson(e))
        .toList();
  }

  // ---- Broadcasts ----

  Future<({List<BroadcastItem> items, int total})> broadcasts({
    String? status,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/admin/broadcasts',
        query: {
          if (status != null) 'status': status,
          'page': page,
          'limit': limit,
        });
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(BroadcastItem.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  Future<void> createBroadcast({
    required String title,
    required String body,
    required String scopeType,
    int? scopeId,
    String? bloodGroup,
  }) =>
      _client.request<void>('POST', '/admin/broadcasts', body: {
        'title': title,
        'body': body,
        'scope_type': scopeType,
        if (scopeId != null) 'scope_id': scopeId,
        if (bloodGroup != null) 'blood_group': bloodGroup,
      });

  // ---- Events ----

  Future<({List<EventItem> items, int total})> events({
    int? districtId,
    int? upazilaId,
    int days = 60,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/events',
        query: {
          if (districtId != null) 'district_id': districtId,
          if (upazilaId != null) 'upazila_id': upazilaId,
          'days': days,
          'page': page,
          'limit': limit,
        });
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(EventItem.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  Future<void> createEvent({
    required String titleBn,
    String? titleEn,
    String? description,
    required String eventType,
    String? venue,
    required int districtId,
    required int upazilaId,
    int? unionId,
    required DateTime startsAt,
    DateTime? endsAt,
  }) =>
      _client.request<void>('POST', '/admin/events', body: {
        'title_bn': titleBn,
        if (titleEn != null && titleEn.isNotEmpty) 'title_en': titleEn,
        if (description != null && description.isNotEmpty)
          'description': description,
        'event_type': eventType,
        if (venue != null && venue.isNotEmpty) 'venue': venue,
        'district_id': districtId,
        'upazila_id': upazilaId,
        if (unionId != null) 'union_id': unionId,
        'starts_at': startsAt.toIso8601String(),
        if (endsAt != null) 'ends_at': endsAt.toIso8601String(),
      });

  Future<void> markInterested(int eventId) =>
      _client.request<void>('POST', '/events/$eventId/interest');

  // ---- Hospitals ----

  Future<({List<HospitalItem> items, int total})> hospitals({
    int? districtId,
    int? upazilaId,
    String? type,
    String? q,
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/hospitals',
        query: {
          if (districtId != null) 'district_id': districtId,
          if (upazilaId != null) 'upazila_id': upazilaId,
          if (type != null) 'type': type,
          if (q != null && q.isNotEmpty) 'q': q,
          'page': page,
          'limit': limit,
        });
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(HospitalItem.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  Future<void> createHospital({
    required String nameBn,
    String? nameEn,
    required String type,
    required int districtId,
    required int upazilaId,
    int? unionId,
    String? address,
    String? phone,
    String? mapLink,
  }) =>
      _client.request<void>('POST', '/admin/hospitals', body: {
        'name_bn': nameBn,
        if (nameEn != null && nameEn.isNotEmpty) 'name_en': nameEn,
        'type': type,
        'district_id': districtId,
        'upazila_id': upazilaId,
        if (unionId != null) 'union_id': unionId,
        if (address != null && address.isNotEmpty) 'address': address,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
        if (mapLink != null && mapLink.isNotEmpty) 'map_link': mapLink,
      });

  Future<void> updateHospital(
    int id, {
    String? nameBn,
    String? nameEn,
    String? type,
    String? address,
    String? phone,
    String? mapLink,
  }) =>
      _client.request<void>('PATCH', '/admin/hospitals/$id', body: {
        if (nameBn != null) 'name_bn': nameBn,
        if (nameEn != null) 'name_en': nameEn,
        if (type != null) 'type': type,
        if (address != null) 'address': address,
        if (phone != null) 'phone': phone,
        if (mapLink != null) 'map_link': mapLink,
      });

  Future<void> reportHospital(int id, String reason) =>
      _client.request<void>('POST', '/hospitals/$id/report',
          body: {'reason': reason});

  // ---- Audit log ----

  Future<({List<AuditLog> items, int total})> auditLogs({
    String? action,
    String? from,
    String? to,
    required int page,
    int limit = 30,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/admin/audit-logs',
        query: {
          if (action != null && action.isNotEmpty) 'action': action,
          if (from != null) 'from': from,
          if (to != null) 'to': to,
          'page': page,
          'limit': limit,
        });
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(AuditLog.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  // ---- Reports ----

  Future<({List<ReportItem> items, int total})> reports({
    String status = 'open',
    required int page,
    int limit = 20,
  }) async {
    final data = await _client.request<PagedData>(
        'GET',
        '/admin/reports',
        query: {'status': status, 'page': page, 'limit': limit});
    final body = _list(data.data as Map<String, dynamic>);
    return (
      items: (body['items'] as List<Map<String, dynamic>>)
          .map(ReportItem.fromJson)
          .toList(),
      total: body['total'] as int,
    );
  }

  Future<void> reviewReport(
    int id, {
    required String action,
    String? note,
  }) =>
      _client.request<void>('POST', '/admin/reports/$id/review',
          body: {'action': action, if (note != null) 'note': note});
}
