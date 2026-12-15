import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/features/notices/data/notice_models.dart';

void main() {
  test('Notice.fromJson maps snake_case fields and flag helpers', () {
    final notice = Notice.fromJson({
      'id': 3,
      'title': 'খবর',
      'body': 'বিস্তারিত',
      'type': 'urgent',
      'scope_level': 'national',
      'district_id': null,
      'upazila_id': null,
      'union_id': null,
      'image_url': null,
      'is_pinned': 1,
      'starts_at': '2026-12-15T03:30:00.000Z',
      'expires_at': null,
      'created_at': '2026-12-14T10:00:00.000Z',
    });

    expect(notice.id, 3);
    expect(notice.scopeLevel, 'national');
    expect(notice.isPinned, isTrue);
    expect(notice.isUrgent, isTrue);
    expect(notice.isSafety, isFalse);
    expect(notice.startsAt, isNotNull);
  });

  test('Notice toJson roundtrip keeps the feed cache usable', () {
    final notice = Notice.fromJson(const {
      'id': 9,
      'title': 'শিরোনাম',
      'body': 'বডি',
      'type': 'event',
      'scope_level': 'union',
      'is_pinned': 0,
    });
    final restored = Notice.fromJson(notice.toJson());
    expect(restored.id, notice.id);
    expect(restored.title, notice.title);
    expect(restored.type, notice.type);
    expect(restored.scopeLevel, notice.scopeLevel);
    expect(restored.isPinned, isFalse);
  });

  test('HospitalSummary and EventSummary parse the block payloads', () {
    final hospital = HospitalSummary.fromJson({
      'id': 4,
      'name_bn': 'উপজেলা স্বাস্থ্য কমপ্লেক্স',
      'name_en': 'Upazila Health Complex',
      'type': 'hospital',
      'phone': '+8801712345678',
      'map_link': null,
      'address': 'পাবনা',
    });
    expect(hospital.phone, '+8801712345678');
    expect(hospital.mapLink, isNull);

    final event = EventSummary.fromJson({
      'id': 5,
      'title_bn': 'রক্তদান কর্মসূচি',
      'event_type': 'blood_camp',
      'venue': 'ইউনিয়ন পরিষদ',
      'starts_at': '2026-12-20T09:00:00.000Z',
      'ends_at': null,
    });
    expect(event.titleBn, 'রক্তদান কর্মসূচি');
    expect(event.startsAt, isNotNull);
    expect(event.endsAt, isNull);
  });
}
