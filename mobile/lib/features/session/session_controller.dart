import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_exception.dart';
import '../../core/network/dio_client.dart';
import '../../core/storage/prefs.dart';
import '../auth/data/auth_repository.dart';
import '../auth/data/user_model.dart';

enum SessionState { unknown, authenticated, unauthenticated }

class SessionController extends StateNotifier<SessionSnapshot> {
  SessionController(this._repo, this._prefs, this._dio)
      : super(const SessionSnapshot.initial()) {
    _dio.onRefresh = _refreshTokens;
  }

  final AuthRepository _repo;
  final Prefs _prefs;
  final DioClient _dio;

  UserModel? get user => state.user;
  bool get isBangla => _prefs.isBangla;

  Future<void> restoreSession() async {
    try {
      final user = await _repo.me();
      state = SessionSnapshot.authenticated(user);
      await loadRoles();
    } on ApiException {
      state = const SessionSnapshot.unauthenticated();
    }
  }

  Future<void> onLoginSuccess(UserModel user) async {
    state = SessionSnapshot.authenticated(user);
    await loadRoles();
  }

  Future<void> loadRoles() async {
    try {
      final data = await _dio.request<PagedData>('GET', '/roles/my');
      final raw = data.data;
      final rows = raw is List
          ? raw
          : raw is Map<String, dynamic>
              ? ((raw['roles'] as List?) ?? (raw['items'] as List?) ?? const [])
              : const [];
      state = SessionSnapshot.authenticated(
        state.user,
        rows
            .map((e) => RoleSnapshot.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
    } on ApiException {
      // Roles are auxiliary; keep the session without them.
    }
  }

  Future<bool> _refreshTokens(Dio dio) async {
    final token = await _repo.refreshTokens();
    if (token == null) {
      state = const SessionSnapshot.unauthenticated();
      return false;
    }
    return true;
  }

  Future<void> refreshUser() async {
    try {
      final user = await _repo.me();
      state = SessionSnapshot.authenticated(user, state.roles);
    } on ApiException {
      // Keep the last known profile (e.g. brief network failure).
    }
  }

  Future<void> refreshRoles() => loadRoles();

  Future<void> logout() async {
    await _repo.logout();
    state = const SessionSnapshot.unauthenticated();
  }
}

class SessionSnapshot {
  const SessionSnapshot.initial()
      : state = SessionState.unknown,
        user = null,
        roles = const [];

  const SessionSnapshot.authenticated(this.user, [this.roles = const []])
      : state = SessionState.authenticated;

  const SessionSnapshot.unauthenticated()
      : state = SessionState.unauthenticated,
        user = null,
        roles = const [];

  final SessionState state;
  final UserModel? user;
  final List<RoleSnapshot> roles;

  bool get isAuthenticated => state == SessionState.authenticated;

  /// Active moderator roles only (pending ones are separate).
  List<RoleSnapshot> get activeRoles =>
      roles.where((r) => r.status == 'active').toList();

  RoleSnapshot? get pendingRole {
    for (final r in roles) {
      if (r.status == 'pending') return r;
    }
    return null;
  }

  bool get isModerator =>
      activeRoles.any((r) => Permissions.isModeratorRole(r.role));
}

class RoleSnapshot {
  const RoleSnapshot({
    required this.id,
    required this.role,
    required this.scopeType,
    required this.scopeId,
    this.status = 'active',
    this.districtBn,
    this.districtEn,
    this.upazilaBn,
    this.upazilaEn,
    this.unionBn,
    this.unionEn,
  });

  factory RoleSnapshot.fromJson(Map<String, dynamic> json) => RoleSnapshot(
        id: (json['id'] as num?)?.toInt() ?? 0,
        role: (json['role'] as String?) ?? 'user',
        scopeType: (json['scope_type'] as String?) ?? 'country',
        scopeId: (json['scope_id'] as num?)?.toInt(),
        status: (json['status'] as String?) ?? 'active',
        districtBn: json['district_bn'] as String?,
        districtEn: json['district_en'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        upazilaEn: json['upazila_en'] as String?,
        unionBn: json['union_bn'] as String?,
        unionEn: json['union_en'] as String?,
      );

  final int id;
  final String role;
  final String scopeType;
  final int? scopeId;
  final String status;
  final String? districtBn;
  final String? districtEn;
  final String? upazilaBn;
  final String? upazilaEn;
  final String? unionBn;
  final String? unionEn;

  /// Short area label, e.g. "Paba, Rajshahi" (Bangla names preferred).
  String get areaLabel {
    final parts = <String>[
      if (unionBn != null && unionBn!.isNotEmpty) unionBn!,
      if (upazilaBn != null && upazilaBn!.isNotEmpty) upazilaBn!,
      if (districtBn != null && districtBn!.isNotEmpty) districtBn!,
    ];
    if (parts.isEmpty) return '';
    return parts.join(', ');
  }
}

class Permissions {
  const Permissions._();

  static const moderatorRoles = {
    'owner',
    'district_moderator',
    'volunteer',
    'upazila_moderator',
    'union_mod',
  };

  static bool isModeratorRole(String role) => moderatorRoles.contains(role);
}

final sessionProvider =
    StateNotifierProvider<SessionController, SessionSnapshot>(
  (ref) => throw UnimplementedError('Override in main with real dependencies'),
);
