class DonationEntry {
  const DonationEntry({
    required this.id,
    required this.donatedAt,
    required this.confirmed,
    this.requestId,
    this.notes,
  });

  final int id;
  final DateTime donatedAt;
  final bool confirmed;
  final int? requestId;
  final String? notes;

  factory DonationEntry.fromJson(Map<String, dynamic> json) => DonationEntry(
        id: (json['id'] as num).toInt(),
        donatedAt:
            DateTime.tryParse(json['donated_at'].toString()) ?? DateTime.now(),
        confirmed: json['confirmed'] == true || json['confirmed'] == 1,
        requestId: json['request_id'] == null
            ? null
            : (json['request_id'] as num).toInt(),
        notes: json['notes'] as String?,
      );
}

class Badge {
  const Badge({
    required this.id,
    required this.donationCount,
    required this.titleBn,
    required this.titleEn,
    required this.earned,
    this.awardedAt,
  });

  final int id;
  final int donationCount;
  final String titleBn;
  final String titleEn;
  final bool earned;
  final DateTime? awardedAt;

  String title(bool bangla) => bangla ? titleBn : titleEn;

  factory Badge.fromJson(Map<String, dynamic> json) => Badge(
        id: (json['id'] as num).toInt(),
        donationCount: (json['donation_count'] as num).toInt(),
        titleBn: (json['title_bn'] as String?) ?? '',
        titleEn: (json['title_en'] as String?) ?? '',
        earned: json['earned'] == true,
        awardedAt: json['awarded_at'] == null
            ? null
            : DateTime.tryParse(json['awarded_at'].toString()),
      );
}

class BadgeSummary {
  const BadgeSummary({
    required this.badges,
    required this.donationCount,
    required this.nextBadge,
  });

  final List<Badge> badges;
  final int donationCount;
  final NextBadge? nextBadge;

  factory BadgeSummary.fromJson(Map<String, dynamic> json) => BadgeSummary(
        badges: ((json['badges'] as List?) ?? const [])
            .map((e) => Badge.fromJson(e as Map<String, dynamic>))
            .toList(),
        donationCount: (json['donation_count'] as num? ?? 0).toInt(),
        nextBadge: json['next_badge'] == null
            ? null
            : NextBadge.fromJson(json['next_badge'] as Map<String, dynamic>),
      );
}

class NextBadge {
  const NextBadge(
      {required this.donationCount, required this.donationsRemaining});

  final int donationCount;
  final int donationsRemaining;

  factory NextBadge.fromJson(Map<String, dynamic> json) => NextBadge(
        donationCount: (json['donation_count'] as num).toInt(),
        donationsRemaining: (json['donations_remaining'] as num).toInt(),
      );
}

class PublicStats {
  const PublicStats({
    required this.donors,
    required this.fulfilledRequests,
    required this.districtsCovered,
    this.activeDonors = 0,
    this.urgentRequests = 0,
    this.newDonorsThisMonth = 0,
    this.fulfilledRequestsThisMonth = 0,
  });

  final int donors;
  final int fulfilledRequests;
  final int districtsCovered;
  final int activeDonors;
  final int urgentRequests;
  final int newDonorsThisMonth;
  final int fulfilledRequestsThisMonth;

  factory PublicStats.fromJson(Map<String, dynamic> json) => PublicStats(
        donors: (json['donors'] as num? ?? 0).toInt(),
        fulfilledRequests: (json['fulfilled_requests'] as num? ?? 0).toInt(),
        districtsCovered: (json['districts_covered'] as num? ?? 0).toInt(),
        activeDonors: (json['active_donors'] as num? ?? 0).toInt(),
        urgentRequests: (json['urgent_requests'] as num? ?? 0).toInt(),
        newDonorsThisMonth: (json['new_donors_this_month'] as num? ?? 0).toInt(),
        fulfilledRequestsThisMonth:
            (json['fulfilled_requests_this_month'] as num? ?? 0).toInt(),
      );
}

/// One slide of the admin-managed home banner carousel (Screen 11).
class HomeBanner {
  const HomeBanner({
    required this.id,
    required this.titleBn,
    required this.titleEn,
    this.subtitleBn,
    this.subtitleEn,
    this.ctaLabelBn,
    this.ctaLabelEn,
    this.imageUrl,
    this.linkUrl,
  });

  final int id;
  final String titleBn;
  final String titleEn;
  final String? subtitleBn;
  final String? subtitleEn;
  final String? ctaLabelBn;
  final String? ctaLabelEn;
  final String? imageUrl;
  final String? linkUrl;

  factory HomeBanner.fromJson(Map<String, dynamic> json) => HomeBanner(
        id: (json['id'] as num).toInt(),
        titleBn: (json['title_bn'] as String?) ?? '',
        titleEn: (json['title_en'] as String?) ?? '',
        subtitleBn: json['subtitle_bn'] as String?,
        subtitleEn: json['subtitle_en'] as String?,
        ctaLabelBn: json['cta_label_bn'] as String?,
        ctaLabelEn: json['cta_label_en'] as String?,
        imageUrl: json['image_url'] as String?,
        linkUrl: json['link_url'] as String?,
      );
}

/// A verified donor pinned by the owner for the home dashboard (Screen 11).
class FeaturedDonor {
  const FeaturedDonor({
    required this.id,
    required this.name,
    required this.bloodGroup,
    required this.verified,
    this.photoUrl,
    this.districtBn,
    this.districtEn,
    this.upazilaBn,
    this.upazilaEn,
  });

  final int id;
  final String name;
  final String bloodGroup;
  final bool verified;
  final String? photoUrl;
  final String? districtBn;
  final String? districtEn;
  final String? upazilaBn;
  final String? upazilaEn;

  factory FeaturedDonor.fromJson(Map<String, dynamic> json) => FeaturedDonor(
        id: (json['id'] as num).toInt(),
        name: (json['name'] as String?) ?? '',
        bloodGroup: (json['blood_group'] as String?) ?? '',
        verified: json['is_verified'] == true || json['is_verified'] == 1,
        photoUrl: json['photo_url'] as String?,
        districtBn: json['district_name_bn'] as String?,
        districtEn: json['district_name_en'] as String?,
        upazilaBn: json['upazila_name_bn'] as String?,
        upazilaEn: json['upazila_name_en'] as String?,
      );
}
