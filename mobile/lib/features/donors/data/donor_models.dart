class DonorArea {
  const DonorArea({
    this.unionBn,
    this.unionEn,
    required this.upazilaBn,
    required this.upazilaEn,
    required this.districtBn,
    required this.districtEn,
  });

  final String? unionBn;
  final String? unionEn;
  final String upazilaBn;
  final String upazilaEn;
  final String districtBn;
  final String districtEn;

  factory DonorArea.fromJson(Map<String, dynamic> json) => DonorArea(
        unionBn: json['union_bn'] as String?,
        unionEn: json['union_en'] as String?,
        upazilaBn: (json['upazila_bn'] as String?) ?? '',
        upazilaEn: (json['upazila_en'] as String?) ?? '',
        districtBn: (json['district_bn'] as String?) ?? '',
        districtEn: (json['district_en'] as String?) ?? '',
      );
}

class DonorSummary {
  const DonorSummary({
    required this.id,
    required this.name,
    required this.bloodGroup,
    required this.isVerified,
    required this.area,
    required this.lastActiveLabel,
    required this.badgeCount,
    this.photoUrl,
  });

  final int id;
  final String name;
  final String bloodGroup;
  final String? photoUrl;
  final bool isVerified;
  final DonorArea area;
  final String lastActiveLabel;
  final int badgeCount;

  factory DonorSummary.fromJson(Map<String, dynamic> json) => DonorSummary(
        id: (json['id'] as num).toInt(),
        name: (json['name'] as String?) ?? '',
        bloodGroup: (json['blood_group'] as String?) ?? '',
        photoUrl: json['photo_url'] as String?,
        isVerified: json['is_verified'] == true,
        area: DonorArea.fromJson(json['area'] as Map<String, dynamic>),
        lastActiveLabel: (json['last_active_label'] as String?) ?? '',
        badgeCount: (json['badge_count'] as num? ?? 0).toInt(),
      );
}

class DonorSearchMeta {
  const DonorSearchMeta({
    required this.searchedLevel,
    required this.widened,
    required this.total,
  });

  final String searchedLevel;
  final bool widened;
  final int total;

  factory DonorSearchMeta.fromJson(Map<String, dynamic> json) =>
      DonorSearchMeta(
        searchedLevel: (json['searched_level'] as String?) ?? 'district',
        widened: json['widened'] == true,
        total: (json['total'] as num? ?? 0).toInt(),
      );
}

class DonorSearchResult {
  const DonorSearchResult({required this.items, required this.meta});

  final List<DonorSummary> items;
  final DonorSearchMeta meta;
}

class PublicUser {
  const PublicUser({
    required this.id,
    required this.name,
    required this.bloodGroup,
    required this.isVerified,
    required this.area,
    required this.badges,
    this.photoUrl,
    this.gender,
    this.isAvailable = false,
    this.lastDonationDate,
  });

  final int id;
  final String name;
  final String bloodGroup;
  final String? photoUrl;
  final bool isVerified;
  final DonorArea area;
  final int badges;
  final String? gender;
  final bool isAvailable;
  final String? lastDonationDate;

  factory PublicUser.fromJson(Map<String, dynamic> json) => PublicUser(
        id: (json['id'] as num).toInt(),
        name: (json['name'] as String?) ?? '',
        bloodGroup: (json['blood_group'] as String?) ?? '',
        photoUrl: json['photo_url'] as String?,
        isVerified: json['is_verified'] == true,
        area: DonorArea.fromJson(json['area'] as Map<String, dynamic>),
        badges: (json['badges'] as num? ?? 0).toInt(),
        gender: json['gender'] as String?,
        isAvailable: json['is_available'] == true,
        lastDonationDate: json['last_donation_date'] as String?,
      );
}
