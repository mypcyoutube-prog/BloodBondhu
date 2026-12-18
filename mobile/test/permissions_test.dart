import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/features/moderation/domain/permissions.dart';

void main() {
  group('RolePermissions.can', () {
    test('every role x permission matrix', () {
      final matrix = <String, Map<String, bool>>{
        'owner': {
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
        'district_moderator': {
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
        'volunteer': {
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
        'upazila_moderator': {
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
    test(
        'district_moderator proposes upazila_moderator only (legacy volunteer closed)',
        () {
      expect(
        RolePermissions.proposableRoles('district_moderator'),
        ['upazila_moderator'],
      );
    });

    test('upazila_moderator proposes union_mod only', () {
      expect(
          RolePermissions.proposableRoles('upazila_moderator'), ['union_mod']);
    });

    test('assistant, union_mod, owner and user cannot propose', () {
      expect(RolePermissions.proposableRoles('volunteer'), isEmpty);
      expect(RolePermissions.proposableRoles('union_mod'), isEmpty);
      expect(RolePermissions.proposableRoles('owner'), isEmpty);
      expect(RolePermissions.proposableRoles('user'), isEmpty);
    });
  });

  group('broadcastAudiences', () {
    test('union_mod can only reach own union', () {
      expect(RolePermissions.broadcastAudiences('union_mod'), ['union']);
    });

    test('upazila_moderator reaches upazila and below', () {
      expect(RolePermissions.broadcastAudiences('upazila_moderator'),
          ['upazila', 'union']);
    });

    test('leader and assistant reach district level', () {
      for (final role in ['district_moderator', 'volunteer']) {
        expect(RolePermissions.broadcastAudiences(role),
            ['district', 'upazila', 'union']);
      }
    });

    test('owner can reach the whole country', () {
      expect(RolePermissions.broadcastAudiences('owner'),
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
        RolePermissions.highestRole(['volunteer', 'upazila_moderator']),
        'volunteer',
      );
      expect(RolePermissions.highestRole(['user']), isNull);
    });
  });
}
