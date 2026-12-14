/*
 * Pure Dart permission logic for the moderator area.
 * No Flutter imports so it is unit-testable in isolation.
 *
 * The SERVER is the real security layer: these helpers only decide which
 * UI actions are visible. super_admin-only actions (approve delete, approve
 * assignment, purge) never get a permission here because they must NOT be
 * offered in the mobile app at all — show "approve on the web admin" instead.
 */

class RolePermissions {
  const RolePermissions._();

  static const superAdmin = 'super_admin';
  static const districtLeader = 'district_leader';
  static const districtAssistant = 'district_assistant';
  static const upazilaMod = 'upazila_mod';
  static const unionMod = 'union_mod';

  static const moderatorRoles = <String>[
    superAdmin,
    districtLeader,
    districtAssistant,
    upazilaMod,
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
    superAdmin: {
      'viewUsers', 'hideRequest', 'requestDelete', 'createBroadcast',
      'createEvent', 'manageHospital', 'verifyUser', 'suspendUser',
      'viewAudit', 'viewReports',
      // proposeAssignment intentionally omitted: super_admin approves
      // proposals on the web admin, the mobile app does not propose.
    },
    districtLeader: {
      'viewUsers', 'hideRequest', 'requestDelete', 'proposeAssignment',
      'createBroadcast', 'createEvent', 'manageHospital', 'verifyUser',
      'suspendUser', 'viewAudit', 'viewReports',
    },
    districtAssistant: {
      'viewUsers', 'hideRequest', 'requestDelete', 'createBroadcast',
      'createEvent', 'manageHospital', 'verifyUser', 'suspendUser',
      'viewAudit', 'viewReports',
      // district_assistant CANNOT propose appointments (master rule 5).
    },
    upazilaMod: {
      'viewUsers', 'hideRequest', 'requestDelete', 'proposeAssignment',
      'createBroadcast', 'createEvent', 'verifyUser', 'suspendUser',
      'viewAudit', 'viewReports',
    },
    unionMod: {
      'viewUsers', 'hideRequest', 'requestDelete', 'createBroadcast',
      'createEvent', 'verifyUser', 'suspendUser', 'viewAudit',
      'viewReports',
    },
  };

  static bool isModerator(String role) => _grants.containsKey(role);

  static bool can(String role, String permission) =>
      _grants[role]?.contains(permission) ?? false;

  /// Roles this role may propose, in the order they should appear in the UI.
  /// super_admin is excluded: appointments are proposed from the web admin.
  static List<String> proposableRoles(String role) {
    switch (role) {
      case districtLeader:
        return const [districtAssistant, upazilaMod];
      case upazilaMod:
        return const [unionMod];
      default:
        return const [];
    }
  }

  /// Audiences this role may broadcast to, widest first.
  static List<String> broadcastAudiences(String role) {
    switch (role) {
      case superAdmin:
        return const ['country', 'district', 'upazila', 'union'];
      case districtLeader:
      case districtAssistant:
        return const ['district', 'upazila', 'union'];
      case upazilaMod:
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
      case superAdmin:
        return 100;
      case districtLeader:
        return 80;
      case districtAssistant:
        return 60;
      case upazilaMod:
        return 40;
      case unionMod:
        return 20;
      default:
        return 0;
    }
  }
}
