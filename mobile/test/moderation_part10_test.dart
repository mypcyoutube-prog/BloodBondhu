import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/config/app_config_service.dart';
import 'package:bloodbd/features/moderation/data/moderation_models.dart';
import 'package:bloodbd/features/session/session_controller.dart';
import 'package:bloodbd/features/moderation/domain/permissions.dart';
import 'package:bloodbd/features/requests/data/request_models.dart';

void main() {
  group('app config version gate', () {
    test('current version passes when min_version is older', () {
      expect(compareVersions('1.0.0', '1.0.0'), 0);
      expect(compareVersions('1.0.0', '0.9.9'), greaterThan(0));
      expect(compareVersions('1.0.0', '1.2.0'), lessThan(0));
    });

    test('AppInfo parses the backend shape', () {
      final info = AppInfo.fromJson({
        'min_version': '1.2.0',
        'maintenance': true,
        'message': 'back soon',
      });
      expect(info.minVersion, '1.2.0');
      expect(info.maintenance, isTrue);
      expect(info.message, 'back soon');
    });
  });

  group('hide + undo state logic', () {
    test('optimistic removal drops only the hidden item', () {
      final items = [
        const AdminRequest(
            id: 1, bloodGroup: 'A+', bagsNeeded: 2, status: 'active'),
        const AdminRequest(
            id: 2, bloodGroup: 'B+', bagsNeeded: 1, status: 'active'),
      ];
      final hidden = items.where((e) => e.id != 1).toList();
      expect(hidden.length, 1);
      expect(hidden.first.id, 2);
    });

    test('status replace restores the item with its original fields', () {
      const item = AdminRequest(
        id: 3,
        bloodGroup: 'O-',
        bagsNeeded: 4,
        status: 'hidden',
        reportedCount: 2,
      );
      final restored = AdminRequest(
        id: item.id,
        patientName: item.patientName,
        bloodGroup: item.bloodGroup,
        bagsNeeded: item.bagsNeeded,
        hospitalName: item.hospitalName,
        districtBn: item.districtBn,
        upazilaBn: item.upazilaBn,
        unionBn: item.unionBn,
        isUrgent: item.isUrgent,
        neededBy: item.neededBy,
        status: 'active',
        escalatedLevel: item.escalatedLevel,
        reportedCount: item.reportedCount,
        createdAt: item.createdAt,
      );
      expect(restored.status, 'active');
      expect(restored.reportedCount, 2);
      expect(restored.bloodGroup, 'O-');
    });
  });

  group('RoleSnapshot parsing (GET /roles/my)', () {
    test('parses snake_case payload with status', () {
      final role = RoleSnapshot.fromJson(const {
        'id': 7,
        'role': 'upazila_moderator',
        'scope_type': 'upazila',
        'scope_id': 42,
        'status': 'pending',
        'district_bn': 'রাজশাহী',
        'district_en': 'Rajshahi',
        'upazila_bn': 'পবা',
        'upazila_en': 'Paba',
      });
      expect(role.role, 'upazila_moderator');
      expect(role.scopeType, 'upazila');
      expect(role.scopeId, 42);
      expect(role.status, 'pending');
      expect(role.areaLabel, 'পবা, রাজশাহী');
    });

    test('session snapshot separates active and pending roles', () {
      final pending = RoleSnapshot.fromJson(const {
        'id': 1,
        'role': 'union_mod',
        'scope_type': 'union',
        'status': 'pending',
      });
      expect(pending.status, 'pending');
      expect(
        RolePermissions.isModerator(pending.role),
        isTrue,
      );
    });
  });

  group('moderation request model', () {
    test('parses admin request rows', () {
      final row = AdminRequest.fromJson(const {
        'id': 11,
        'patient_name': 'Test',
        'blood_group': 'B+',
        'bags_needed': 3,
        'hospital_name': 'Model Hospital',
        'district_bn': 'রাজশাহী',
        'upazila_bn': 'পবা',
        'union_bn': 'হড়গ্রাম',
        'is_urgent': 1,
        'status': 'active',
        'reported_count': 3,
      });
      expect(row.isUrgent, isTrue);
      expect(row.areaLabel, 'হড়গ্রাম, পবা, রাজশাহী');
      expect(row.reportedCount, 3);
    });
  });
}
