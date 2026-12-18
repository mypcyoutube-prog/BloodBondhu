/*
 * Pure Dart permission logic for the moderator area.
 * No Flutter imports so it is unit-testable in isolation.
 *
 * The SERVER is the real security layer: these helpers only decide which
 * UI actions are visible. owner-only actions (approve delete, approve
 * assignment, purge) never get a permission here because they must NOT be
 * offered in the mobile app at all — show "approve on the web admin" instead.
 */

class RolePermissions {
  const RolePermissions._();

  static const ownerRole = 'owner';
  static const districtModeratorRole = 'district_moderator';
  static const volunteerRole = 'volunteer';
  static const upazilaModeratorRole = 'upazila_moderator';
  static const unionMod = 'union_mod';

  static const moderatorRoles = <String>[
    ownerRole,
    districtModeratorRole,
    volunteerRole,
    upazilaModeratorRole,
    unionMod,
  ];

  /// Every permission the mobile UI knows about.
  static const allPermissions = <String>[
    'viewUsers',
    'hideRequest',
    'requestDelete',
    'proposeAssignment',
    'createBroadcast',
    'createEvent',
    'manageHospital',
    'verifyUser',
    'suspendUser',
    'viewAudit',
    'viewReports',
  ];

  /// Which permissions each role holds in the mobile UI.
  static const Map<String, Set<String>> _grants = {
    ownerRole: {
      'viewUsers', 'hideRequest', 'requestDelete', 'createBroadcast',
      'createEvent', 'manageHospital', 'verifyUser', 'suspendUser',
      'viewAudit', 'viewReports',
      // proposeAssignment intentionally omitted: owner approves
      // proposals on the web admin, the mobile app does not propose.
    },
    districtModeratorRole: {
      'viewUsers',
      'hideRequest',
      'requestDelete',
      'proposeAssignment',
      'createBroadcast',
      'createEvent',
      'manageHospital',
      'verifyUser',
      'suspendUser',
      'viewAudit',
      'viewReports',
    },
    volunteerRole: {
      'viewUsers', 'hideRequest', 'requestDelete', 'createBroadcast',
      'createEvent', 'manageHospital', 'verifyUser', 'suspendUser',
      'viewAudit', 'viewReports',
      // volunteer CANNOT propose appointments (master rule 5).
    },
    upazilaModeratorRole: {
      'viewUsers',
      'hideRequest',
      'requestDelete',
      'proposeAssignment',
      'createBroadcast',
      'createEvent',
      'verifyUser',
      'suspendUser',
      'viewAudit',
      'viewReports',
    },
    unionMod: {
      'viewUsers',
      'hideRequest',
      'requestDelete',
      'createBroadcast',
      'createEvent',
      'verifyUser',
      'suspendUser',
      'viewAudit',
      'viewReports',
    },
  };

  static bool isModerator(String role) => _grants.containsKey(role);

  static bool can(String role, String permission) =>
      _grants[role]?.contains(permission) ?? false;

  /// Roles this role may propose, in the order they should appear in the UI.
  /// owner is excluded: appointments are proposed from the web admin.
  /// The legacy volunteer role (formerly district_assistant) is no longer
  /// proposable — volunteers are managed by the volunteers module.
  static List<String> proposableRoles(String role) {
    switch (role) {
      case districtModeratorRole:
        return const [upazilaModeratorRole];
      case upazilaModeratorRole:
        return const [unionMod];
      default:
        return const [];
    }
  }

  /// Audiences this role may broadcast to, widest first.
  static List<String> broadcastAudiences(String role) {
    switch (role) {
      case ownerRole:
        return const ['country', 'district', 'upazila', 'union'];
      case districtModeratorRole:
      case volunteerRole:
        return const ['district', 'upazila', 'union'];
      case upazilaModeratorRole:
        return const ['upazila', 'union'];
      case unionMod:
        return const ['union'];
      default:
        return const [];
    }
  }

  /// The widest (highest-ranking) moderator role held by the user, or null.
  static String? highestRole(Iterable<String> roles) {
    String? best;
    var bestRank = -1;
    for (final role in roles) {
      if (!isModerator(role)) continue;
      final r = _rankOf(role);
      if (r > bestRank) {
        bestRank = r;
        best = role;
      }
    }
    return best;
  }

  static int _rankOf(String role) {
    switch (role) {
      case ownerRole:
        return 100;
      case districtModeratorRole:
        return 80;
      case volunteerRole:
        return 60;
      case upazilaModeratorRole:
        return 40;
      case unionMod:
        return 20;
      default:
        return 0;
    }
  }
}
