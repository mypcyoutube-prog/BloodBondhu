import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/features/moderation/domain/permissions.dart';

void main() {
  group('RolePermissions.can', () {
    test('every role x permission matrix', () {
      final matrix = <String, Map<String, bool>>{
        'super_admin': {
          'viewUsers': true,
          'hideRequest': true,
          'requestDelete': true,
          'createBroadcast': true,
          'createEvent': true,
          'manageHospital': true,
          'verifyUser': true,
          'suspendUser': true,
          'viewAudit': true,
          'viewReports': true,
          'proposeAssignment': false,
        },
        'district_leader': {
          'viewUsers': true,
          'hideRequest': true,
          'requestDelete': true,
          'proposeAssignment': true,
          'createBroadcast': true,
          'createEvent': true,
          'manageHospital': true,
          'verifyUser': true,
          'suspendUser': true,
          'viewAudit': true,
          'viewReports': true,
        },
        'district_assistant': {
          'viewUsers': true,
          'hideRequest': true,
          'requestDelete': true,
          'proposeAssignment': false,
          'createBroadcast': true,
          'createEvent': true,
          'manageHospital': true,
          'verifyUser': true,
          'suspendUser': true,
          'viewAudit': true,
          'viewReports': true,
        },
        'upazila_mod': {
          'viewUsers': true,
          'hideRequest': true,
          'requestDelete': true,
          'proposeAssignment': true,
          'createBroadcast': true,
          'createEvent': true,
          'manageHospital': false,
          'verifyUser': true,
          'suspendUser': true,
          'viewAudit': true,
          'viewReports': true,
        },
        'union_mod': {
          'viewUsers': true,
          'hideRequest': true,
          'requestDelete': true,
          'proposeAssignment': false,
          'createBroadcast': true,
          'createEvent': true,
          'manageHospital': false,
          'verifyUser': true,
          'suspendUser': true,
          'viewAudit': true,
          'viewReports': true,
        },
        'user': {
          'viewUsers': false,
          'hideRequest': false,
          'requestDelete': false,
          'proposeAssignment': false,
          'createBroadcast': false,
          'createEvent': false,
          'manageHospital': false,
          'verifyUser': false,
          'suspendUser': false,
          'viewAudit': false,
          'viewReports': false,
        },
      };

      for (final entry in matrix.entries) {
        for (final permission in RolePermissions.allPermissions) {
          final expected = entry.value[permission] ?? false;
          expect(
            RolePermissions.can(entry.key, permission),
            expected,
            reason:
                '${entry.key} should ${expected ? '' : 'NOT '}have $permission',
          );
        }
      }
    });

    test('unknown roles have no permissions', () {
      for (final permission in RolePermissions.allPermissions) {
        expect(RolePermissions.can('guest', permission), isFalse);
      }
    });
  });

  group('proposableRoles', () {
    test('district_leader proposes assistant and upazila_mod only', () {
      expect(
        RolePermissions.proposableRoles('district_leader'),
        ['district_assistant', 'upazila_mod'],
      );
    });

    test('upazila_mod proposes union_mod only', () {
      expect(RolePermissions.proposableRoles('upazila_mod'), ['union_mod']);
    });

    test('assistant, union_mod, super_admin and user cannot propose', () {
      expect(RolePermissions.proposableRoles('district_assistant'), isEmpty);
      expect(RolePermissions.proposableRoles('union_mod'), isEmpty);
      expect(RolePermissions.proposableRoles('super_admin'), isEmpty);
      expect(RolePermissions.proposableRoles('user'), isEmpty);
    });
  });

  group('broadcastAudiences', () {
    test('union_mod can only reach own union', () {
      expect(RolePermissions.broadcastAudiences('union_mod'), ['union']);
    });

    test('upazila_mod reaches upazila and below', () {
      expect(RolePermissions.broadcastAudiences('upazila_mod'),
          ['upazila', 'union']);
    });

    test('leader and assistant reach district level', () {
      for (final role in ['district_leader', 'district_assistant']) {
        expect(RolePermissions.broadcastAudiences(role),
            ['district', 'upazila', 'union']);
      }
    });

    test('super_admin can reach the whole country', () {
      expect(RolePermissions.broadcastAudiences('super_admin'),
          ['country', 'district', 'upazila', 'union']);
    });
  });

  group('helpers', () {
    test('isModerator distinguishes moderator roles', () {
      expect(RolePermissions.isModerator('union_mod'), isTrue);
      expect(RolePermissions.isModerator('user'), isFalse);
    });

    test('highestRole returns the widest role', () {
      expect(RolePermissions.highestRole(['user', 'union_mod']), 'union_mod');
      expect(
        RolePermissions.highestRole(['district_assistant', 'upazila_mod']),
        'district_assistant',
      );
      expect(RolePermissions.highestRole(['user']), isNull);
    });
  });
}
