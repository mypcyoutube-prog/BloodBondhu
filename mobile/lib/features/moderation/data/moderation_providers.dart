import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/dio_client.dart';
import '../../session/session_controller.dart';
import '../domain/permissions.dart';
import 'moderation_models.dart';
import 'moderation_repository.dart';

final moderationRepositoryProvider = Provider<ModerationRepository>((ref) {
  return ModerationRepository(ref.watch(dioClientProvider));
});

/// Active moderator role of the signed-in user (widest one), or null.
String? myRole(Iterable<RoleSnapshot> roles) {
  for (final r in roles) {
    if (r.status != 'active') continue;
    if (RolePermissions.isModerator(r.role)) return r.role;
  }
  return null;
}

/// Primary (widest) active moderator role for the current session.
final myRoleProvider = Provider<String?>((ref) {
  final session = ref.watch(sessionProvider);
  return myRole(session.activeRoles.map((r) => r.role));
});

final isModeratorProvider = Provider<bool>((ref) {
  return ref.watch(myRoleProvider) != null;
});

final pendingRoleProvider = Provider<RoleSnapshot?>((ref) {
  return ref.watch(sessionProvider).pendingRole;
});

/// The primary active RoleSnapshot (area names included).
final myActiveRoleProvider = Provider<RoleSnapshot?>((ref) {
  final session = ref.watch(sessionProvider);
  final role = ref.watch(myRoleProvider);
  if (role == null) return null;
  for (final r in session.activeRoles) {
    if (r.role == role) return r;
  }
  return null;
});

final canProvider = Provider<bool Function(String)>((ref) {
  final role = ref.watch(myRoleProvider);
  return (String permission) =>
      role != null && RolePermissions.can(role, permission);
});

final statsOverviewProvider =
    FutureProvider.autoDispose<StatsOverview>((ref) async {
  return ref.watch(moderationRepositoryProvider).overview();
});
