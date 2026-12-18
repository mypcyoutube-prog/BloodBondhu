class District {
  const District(
      {required this.id, required this.nameBn, required this.nameEn});

  final int id;
  final String nameBn;
  final String nameEn;

  factory District.fromJson(Map<String, dynamic> json) => District(
        id: (json['id'] as num).toInt(),
        nameBn: (json['name_bn'] as String?) ?? '',
        nameEn: (json['name_en'] as String?) ?? '',
      );

  Map<String, dynamic> toJson() =>
      {'id': id, 'name_bn': nameBn, 'name_en': nameEn};
}

class Upazila {
  const Upazila({
    required this.id,
    required this.districtId,
    required this.nameBn,
    required this.nameEn,
    required this.isDistrictSadar,
  });

  final int id;
  final int districtId;
  final String nameBn;
  final String nameEn;
  final bool isDistrictSadar;

  factory Upazila.fromJson(Map<String, dynamic> json) => Upazila(
        id: (json['id'] as num).toInt(),
        districtId: (json['district_id'] as num).toInt(),
        nameBn: (json['name_bn'] as String?) ?? '',
        nameEn: (json['name_en'] as String?) ?? '',
        isDistrictSadar: (json['is_district_sadar'] as num? ?? 0) == 1,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'district_id': districtId,
        'name_bn': nameBn,
        'name_en': nameEn,
        'is_district_sadar': isDistrictSadar ? 1 : 0,
      };
}

class UnionArea {
  const UnionArea({
    required this.id,
    required this.upazilaId,
    required this.nameBn,
    required this.nameEn,
    required this.isPourashava,
  });

  final int id;
  final int upazilaId;
  final String nameBn;
  final String nameEn;
  final bool isPourashava;

  factory UnionArea.fromJson(Map<String, dynamic> json) => UnionArea(
        id: (json['id'] as num).toInt(),
        upazilaId: (json['upazila_id'] as num).toInt(),
        nameBn: (json['name_bn'] as String?) ?? '',
        nameEn: (json['name_en'] as String?) ?? '',
        isPourashava: (json['is_pourashava'] as num? ?? 0) == 1,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'upazila_id': upazilaId,
        'name_bn': nameBn,
        'name_en': nameEn,
        'is_pourashava': isPourashava ? 1 : 0,
      };
}
