/*
 * Server-driven models for the notice board and the home preview blocks.
 * Keys are snake_case exactly as the backend returns them.
 */

class Notice {
  const Notice({
    required this.id,
    required this.title,
    required this.body,
    required this.type,
    required this.scopeLevel,
    this.districtId,
    this.upazilaId,
    this.unionId,
    this.imageUrl,
    this.isPinned = false,
    this.displayMode = 'none',
    this.startsAt,
    this.expiresAt,
    this.createdAt,
  });

  final int id;
  final String title;
  final String body;
  final String type;
  final String scopeLevel;
  final int? districtId;
  final int? upazilaId;
  final int? unionId;
  final String? imageUrl;
  final bool isPinned;
  final String displayMode;
  final DateTime? startsAt;
  final DateTime? expiresAt;
  final DateTime? createdAt;

  bool get isUrgent => type == 'urgent';
  bool get isSafety => type == 'safety';

  factory Notice.fromJson(Map<String, dynamic> json) => Notice(
        id: (json['id'] as num).toInt(),
        title: (json['title'] as String?) ?? '',
        body: (json['body'] as String?) ?? '',
        type: (json['type'] as String?) ?? 'general',
        scopeLevel: (json['scope_level'] as String?) ?? 'district',
        districtId: json['district_id'] == null
            ? null
            : (json['district_id'] as num).toInt(),
        upazilaId: json['upazila_id'] == null
            ? null
            : (json['upazila_id'] as num).toInt(),
        unionId:
            json['union_id'] == null ? null : (json['union_id'] as num).toInt(),
        imageUrl: json['image_url'] as String?,
        isPinned: (json['is_pinned'] as num? ?? 0).toInt() == 1,
        displayMode: (json['display_mode'] as String?) ?? 'none',
        startsAt: json['starts_at'] == null
            ? null
            : DateTime.tryParse(json['starts_at'].toString()),
        expiresAt: json['expires_at'] == null
            ? null
            : DateTime.tryParse(json['expires_at'].toString()),
        createdAt: json['created_at'] == null
            ? null
            : DateTime.tryParse(json['created_at'].toString()),
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'body': body,
        'type': type,
        'scope_level': scopeLevel,
        'district_id': districtId,
        'upazila_id': upazilaId,
        'union_id': unionId,
        'image_url': imageUrl,
        'is_pinned': isPinned ? 1 : 0,
        'display_mode': displayMode,
        'starts_at': startsAt?.toIso8601String(),
        'expires_at': expiresAt?.toIso8601String(),
        'created_at': createdAt?.toIso8601String(),
      };
}

class HospitalSummary {
  const HospitalSummary({
    required this.id,
    required this.nameBn,
    required this.nameEn,
    required this.type,
    this.phone,
    this.mapLink,
    this.address,
    this.districtBn,
    this.districtEn,
    this.upazilaBn,
    this.upazilaEn,
  });

  final int id;
  final String nameBn;
  final String nameEn;
  final String type;
  final String? phone;
  final String? mapLink;
  final String? address;
  final String? districtBn;
  final String? districtEn;
  final String? upazilaBn;
  final String? upazilaEn;

  factory HospitalSummary.fromJson(Map<String, dynamic> json) =>
      HospitalSummary(
        id: (json['id'] as num).toInt(),
        nameBn: (json['name_bn'] as String?) ?? '',
        nameEn: (json['name_en'] as String?) ?? '',
        type: (json['type'] as String?) ?? 'hospital',
        phone: json['phone'] as String?,
        mapLink: json['map_link'] as String?,
        address: json['address'] as String?,
        districtBn: json['district_bn'] as String?,
        districtEn: json['district_en'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        upazilaEn: json['upazila_en'] as String?,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name_bn': nameBn,
        'name_en': nameEn,
        'type': type,
        'phone': phone,
        'map_link': mapLink,
        'address': address,
        'district_bn': districtBn,
        'district_en': districtEn,
        'upazila_bn': upazilaBn,
        'upazila_en': upazilaEn,
      };
}

class EventSummary {
  const EventSummary({
    required this.id,
    required this.titleBn,
    required this.eventType,
    this.titleEn,
    this.description,
    this.venue,
    this.startsAt,
    this.endsAt,
    this.districtBn,
    this.districtEn,
    this.upazilaBn,
    this.upazilaEn,
    this.interestCount = 0,
  });

  final int id;
  final String titleBn;
  final String? titleEn;
  final String? description;
  final String eventType;
  final String? venue;
  final DateTime? startsAt;
  final DateTime? endsAt;
  final String? districtBn;
  final String? districtEn;
  final String? upazilaBn;
  final String? upazilaEn;
  final int interestCount;

  factory EventSummary.fromJson(Map<String, dynamic> json) => EventSummary(
        id: (json['id'] as num).toInt(),
        titleBn: (json['title_bn'] as String?) ?? '',
        titleEn: json['title_en'] as String?,
        description: json['description'] as String?,
        eventType: (json['event_type'] as String?) ?? 'blood_camp',
        venue: json['venue'] as String?,
        startsAt: json['starts_at'] == null
            ? null
            : DateTime.tryParse(json['starts_at'].toString()),
        endsAt: json['ends_at'] == null
            ? null
            : DateTime.tryParse(json['ends_at'].toString()),
        districtBn: json['district_bn'] as String?,
        districtEn: json['district_en'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        upazilaEn: json['upazila_en'] as String?,
        interestCount: (json['interest_count'] as num?)?.toInt() ?? 0,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'title_bn': titleBn,
        'title_en': titleEn,
        'description': description,
        'event_type': eventType,
        'venue': venue,
        'starts_at': startsAt?.toIso8601String(),
        'ends_at': endsAt?.toIso8601String(),
        'district_bn': districtBn,
        'district_en': districtEn,
        'upazila_bn': upazilaBn,
        'upazila_en': upazilaEn,
        'interest_count': interestCount,
      };
}
