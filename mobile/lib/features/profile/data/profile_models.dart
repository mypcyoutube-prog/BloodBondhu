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
  });

  final int donors;
  final int fulfilledRequests;
  final int districtsCovered;

  factory PublicStats.fromJson(Map<String, dynamic> json) => PublicStats(
        donors: (json['donors'] as num? ?? 0).toInt(),
        fulfilledRequests: (json['fulfilled_requests'] as num? ?? 0).toInt(),
        districtsCovered: (json['districts_covered'] as num? ?? 0).toInt(),
      );
}
