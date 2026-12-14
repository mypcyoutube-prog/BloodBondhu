import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../core/network/dio_client.dart';
import '../core/storage/prefs.dart';
import '../auth/data/auth_repository.dart';
import '../auth/data/user_model.dart';

enum SessionState { unknown, authenticated, unauthenticated }

class SessionController extends StateNotifier<SessionSnapshot> {
  SessionController(this._repo, this._prefs, this._dio) : super(const SessionSnapshot.initial()) {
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
    } on ApiException {
      state = const SessionSnapshot.unauthenticated();
    }
  }

  Future<void> onLoginSuccess(UserModel user) async {
    state = SessionSnapshot.authenticated(user);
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
}

final sessionProvider = StateNotifierProvider<SessionController, SessionSnapshot>(
  (ref) => throw UnimplementedError('Override in main with real dependencies'),
);
