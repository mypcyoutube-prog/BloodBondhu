import '../../session/session_controller.dart';

/*
 * Server-driven models for the moderator area.
 * Keys are snake_case exactly as the backend returns them (Parts 4-7).
 */

class StatsOverview {
  const StatsOverview({
    required this.donors,
    required this.verifiedDonors,
    required this.openRequests,
    required this.fulfilledThisMonth,
    required this.pendingAssignmentApprovals,
    required this.pendingDeleteRequests,
    required this.openReports,
  });

  factory StatsOverview.fromJson(Map<String, dynamic> json) => StatsOverview(
        donors: (json['donors'] as num?)?.toInt() ?? 0,
        verifiedDonors: (json['verified_donors'] as num?)?.toInt() ?? 0,
        openRequests: (json['open_requests'] as num?)?.toInt() ?? 0,
        fulfilledThisMonth:
            (json['fulfilled_this_month'] as num?)?.toInt() ?? 0,
        pendingAssignmentApprovals:
            (json['pending_assignment_approvals'] as num?)?.toInt() ?? 0,
        pendingDeleteRequests:
            (json['pending_delete_requests'] as num?)?.toInt() ?? 0,
        openReports: (json['open_reports'] as num?)?.toInt() ?? 0,
      );

  final int donors;
  final int verifiedDonors;
  final int openRequests;
  final int fulfilledThisMonth;
  final int pendingAssignmentApprovals;
  final int pendingDeleteRequests;
  final int openReports;
}

class AdminRequest {
  const AdminRequest({
    required this.id,
    this.patientName,
    required this.bloodGroup,
    required this.bagsNeeded,
    this.hospitalName,
    this.districtBn,
    this.upazilaBn,
    this.unionBn,
    this.isUrgent = false,
    this.neededBy,
    required this.status,
    this.escalatedLevel,
    this.reportedCount = 0,
    this.createdAt,
  });

  factory AdminRequest.fromJson(Map<String, dynamic> json) => AdminRequest(
        id: (json['id'] as num).toInt(),
        patientName: json['patient_name'] as String?,
        bloodGroup: (json['blood_group'] as String?) ?? '',
        bagsNeeded: (json['bags_needed'] as num?)?.toInt() ?? 1,
        hospitalName: json['hospital_name'] as String?,
        districtBn: json['district_bn'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        unionBn: json['union_bn'] as String?,
        isUrgent: json['is_urgent'] == 1 || json['is_urgent'] == true,
        neededBy: json['needed_by'] as String?,
        status: (json['status'] as String?) ?? 'active',
        escalatedLevel: json['escalated_level'] as String?,
        reportedCount: (json['reported_count'] as num?)?.toInt() ?? 0,
        createdAt: json['created_at'] as String?,
      );

  final int id;
  final String? patientName;
  final String bloodGroup;
  final int bagsNeeded;
  final String? hospitalName;
  final String? districtBn;
  final String? upazilaBn;
  final String? unionBn;
  final bool isUrgent;
  final String? neededBy;
  final String status;
  final String? escalatedLevel;
  final int reportedCount;
  final String? createdAt;

  String get areaLabel => <String>[
        if (unionBn != null && unionBn!.isNotEmpty) unionBn!,
        if (upazilaBn != null && upazilaBn!.isNotEmpty) upazilaBn!,
        if (districtBn != null && districtBn!.isNotEmpty) districtBn!,
      ].join(', ');
}

class AdminUser {
  const AdminUser({
    required this.id,
    required this.name,
    this.phone,
    required this.bloodGroup,
    this.gender,
    required this.status,
    this.isVerified = false,
    this.isAvailable = false,
    this.districtBn,
    this.upazilaBn,
    this.unionBn,
  });

  factory AdminUser.fromJson(Map<String, dynamic> json) => AdminUser(
        id: (json['id'] as num).toInt(),
        name: (json['name'] as String?) ?? '',
        phone: json['phone'] as String?,
        bloodGroup: (json['blood_group'] as String?) ?? '',
        gender: json['gender'] as String?,
        status: (json['status'] as String?) ?? 'active',
        isVerified: json['is_verified'] == 1 || json['is_verified'] == true,
        isAvailable: json['is_available'] == 1 || json['is_available'] == true,
        districtBn: json['district_bn'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        unionBn: json['union_bn'] as String?,
      );

  final int id;
  final String name;
  final String? phone;
  final String bloodGroup;
  final String? gender;
  final String status;
  final bool isVerified;
  final bool isAvailable;
  final String? districtBn;
  final String? upazilaBn;
  final String? unionBn;

  String get areaLabel => <String>[
        if (unionBn != null && unionBn!.isNotEmpty) unionBn!,
        if (upazilaBn != null && upazilaBn!.isNotEmpty) upazilaBn!,
        if (districtBn != null && districtBn!.isNotEmpty) districtBn!,
      ].join(', ');
}

class AdminUserDetail {
  const AdminUserDetail({
    required this.user,
    this.donationCount = 0,
    this.openReports = 0,
    this.activeRoles = const [],
  });

  factory AdminUserDetail.fromJson(Map<String, dynamic> json) {
    final roles = ((json['active_roles'] as List?) ?? const [])
        .map((e) => RoleSnapshot.fromJson(e as Map<String, dynamic>))
        .toList();
    return AdminUserDetail(
      user: AdminUser.fromJson(json),
      donationCount: (json['donation_count'] as num?)?.toInt() ?? 0,
      openReports: (json['open_reports'] as num?)?.toInt() ?? 0,
      activeRoles: roles,
    );
  }

  final AdminUser user;
  final int donationCount;
  final int openReports;
  final List<RoleSnapshot> activeRoles;
}

class AssignmentItem {
  const AssignmentItem({
    required this.id,
    required this.userId,
    required this.role,
    required this.scopeType,
    this.scopeId,
    required this.status,
    this.removalRequested = false,
    this.candidateName,
    this.proposerName,
    this.districtBn,
    this.upazilaBn,
    this.unionBn,
    this.createdAt,
  });

  factory AssignmentItem.fromJson(Map<String, dynamic> json) =>
      AssignmentItem(
        id: (json['id'] as num).toInt(),
        userId: (json['user_id'] as num?)?.toInt() ?? 0,
        role: (json['role'] as String?) ?? '',
        scopeType: (json['scope_type'] as String?) ?? '',
        scopeId: (json['scope_id'] as num?)?.toInt(),
        status: (json['status'] as String?) ?? 'pending',
        removalRequested:
            json['removal_requested'] == 1 || json['removal_requested'] == true,
        candidateName: json['candidate_name'] as String?,
        proposerName: json['proposer_name'] as String?,
        districtBn: json['district_bn'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        unionBn: json['union_bn'] as String?,
        createdAt: json['created_at'] as String?,
      );

  final int id;
  final int userId;
  final String role;
  final String scopeType;
  final int? scopeId;
  final String status;
  final bool removalRequested;
  final String? candidateName;
  final String? proposerName;
  final String? districtBn;
  final String? upazilaBn;
  final String? unionBn;
  final String? createdAt;

  String get areaLabel => <String>[
        if (unionBn != null && unionBn!.isNotEmpty) unionBn!,
        if (upazilaBn != null && upazilaBn!.isNotEmpty) upazilaBn!,
        if (districtBn != null && districtBn!.isNotEmpty) districtBn!,
      ].join(', ');
}

class Candidate {
  const Candidate({
    required this.id,
    required this.name,
    this.phone,
    required this.bloodGroup,
    this.districtBn,
    this.upazilaBn,
    this.unionBn,
    this.hasActiveRole = false,
  });

  factory Candidate.fromJson(Map<String, dynamic> json) => Candidate(
        id: (json['id'] as num).toInt(),
        name: (json['name'] as String?) ?? '',
        phone: json['phone'] as String?,
        bloodGroup: (json['blood_group'] as String?) ?? '',
        districtBn: json['district_bn'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        unionBn: json['union_bn'] as String?,
        hasActiveRole:
            json['has_active_role'] == 1 || json['has_active_role'] == true,
      );

  final int id;
  final String name;
  final String? phone;
  final String bloodGroup;
  final String? districtBn;
  final String? upazilaBn;
  final String? unionBn;
  final bool hasActiveRole;
}

class AuditLog {
  const AuditLog({
    required this.id,
    required this.action,
    this.actorId,
    this.actorType,
    this.targetType,
    this.targetId,
    this.details,
    this.createdAt,
  });

  factory AuditLog.fromJson(Map<String, dynamic> json) => AuditLog(
        id: (json['id'] as num).toInt(),
        action: (json['action'] as String?) ?? '',
        actorId: (json['actor_id'] as num?)?.toInt(),
        actorType: json['actor_type'] as String?,
        targetType: json['target_type'] as String?,
        targetId: (json['target_id'] as num?)?.toInt(),
        details: json['details'] is Map<String, dynamic>
            ? json['details'] as Map<String, dynamic>
            : null,
        createdAt: json['created_at'] as String?,
      );

  final int id;
  final String action;
  final int? actorId;
  final String? actorType;
  final String? targetType;
  final int? targetId;
  final Map<String, dynamic>? details;
  final String? createdAt;
}

class BroadcastItem {
  const BroadcastItem({
    required this.id,
    required this.title,
    required this.body,
    required this.status,
    this.recipientCount = 0,
    this.senderName,
    this.createdAt,
  });

  factory BroadcastItem.fromJson(Map<String, dynamic> json) =>
      BroadcastItem(
        id: (json['id'] as num).toInt(),
        title: (json['title'] as String?) ?? '',
        body: (json['body'] as String?) ?? '',
        status: (json['status'] as String?) ?? 'pending',
        recipientCount: (json['recipient_count'] as num?)?.toInt() ?? 0,
        senderName: json['sender_name'] as String?,
        createdAt: json['created_at'] as String?,
      );

  final int id;
  final String title;
  final String body;
  final String status;
  final int recipientCount;
  final String? senderName;
  final String? createdAt;
}

class EventItem {
  const EventItem({
    required this.id,
    required this.titleBn,
    this.titleEn,
    this.description,
    this.eventType,
    this.venue,
    this.districtBn,
    this.upazilaBn,
    this.startsAt,
    this.endsAt,
    this.status,
    this.interestCount = 0,
  });

  factory EventItem.fromJson(Map<String, dynamic> json) => EventItem(
        id: (json['id'] as num).toInt(),
        titleBn: (json['title_bn'] as String?) ?? '',
        titleEn: json['title_en'] as String?,
        description: json['description'] as String?,
        eventType: json['event_type'] as String?,
        venue: json['venue'] as String?,
        districtBn: json['district_bn'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        startsAt: json['starts_at'] as String?,
        endsAt: json['ends_at'] as String?,
        status: json['status'] as String?,
        interestCount: (json['interest_count'] as num?)?.toInt() ?? 0,
      );

  final int id;
  final String titleBn;
  final String? titleEn;
  final String? description;
  final String? eventType;
  final String? venue;
  final String? districtBn;
  final String? upazilaBn;
  final String? startsAt;
  final String? endsAt;
  final String? status;
  final int interestCount;
}

class HospitalItem {
  const HospitalItem({
    required this.id,
    required this.nameBn,
    this.nameEn,
    required this.type,
    this.districtBn,
    this.upazilaBn,
    this.address,
    this.phone,
    this.mapLink,
  });

  factory HospitalItem.fromJson(Map<String, dynamic> json) => HospitalItem(
        id: (json['id'] as num).toInt(),
        nameBn: (json['name_bn'] as String?) ?? '',
        nameEn: json['name_en'] as String?,
        type: (json['type'] as String?) ?? 'hospital',
        districtBn: json['district_bn'] as String?,
        upazilaBn: json['upazila_bn'] as String?,
        address: json['address'] as String?,
        phone: json['phone'] as String?,
        mapLink: json['map_link'] as String?,
      );

  final int id;
  final String nameBn;
  final String? nameEn;
  final String type;
  final String? districtBn;
  final String? upazilaBn;
  final String? address;
  final String? phone;
  final String? mapLink;
}

class ReportItem {
  const ReportItem({
    required this.id,
    this.reporterId,
    required this.targetType,
    required this.targetId,
    required this.reason,
    required this.status,
    this.createdAt,
  });

  factory ReportItem.fromJson(Map<String, dynamic> json) => ReportItem(
        id: (json['id'] as num).toInt(),
        reporterId: (json['reporter_id'] as num?)?.toInt(),
        targetType: (json['target_type'] as String?) ?? '',
        targetId: (json['target_id'] as num?)?.toInt() ?? 0,
        reason: (json['reason'] as String?) ?? '',
        status: (json['status'] as String?) ?? 'open',
        createdAt: json['created_at'] as String?,
      );

  final int id;
  final int? reporterId;
  final String targetType;
  final int targetId;
  final String reason;
  final String status;
  final String? createdAt;
}

class AppInfo {
  const AppInfo({
    required this.minVersion,
    required this.maintenance,
    this.message,
    this.otpEnabled = false,
    this.donationGapDays,
    this.femaleGapDays,
  });

  factory AppInfo.fromJson(Map<String, dynamic> json) => AppInfo(
        minVersion: (json['min_version'] as String?) ?? '1.0.0',
        maintenance: json['maintenance'] == true || json['maintenance'] == 1,
        message: json['message'] as String?,
        otpEnabled: json['otp_enabled'] == true ||
            json['otp_enabled'] == 1 ||
            json['otp_enabled'] == 'true',
        donationGapDays: json['donation_gap_days'] == null
            ? null
            : (json['donation_gap_days'] as num).toInt(),
        femaleGapDays: json['female_gap_days'] == null
            ? null
            : (json['female_gap_days'] as num).toInt(),
      );

  final String minVersion;
  final bool maintenance;
  final String? message;

  /// When false the whole app runs on phone + password login/registration
  /// (gateway OTP is off in the admin panel Settings).
  final bool otpEnabled;
  final int? donationGapDays;

  /// Optional shorter gap for female donors (admin settings).
  final int? femaleGapDays;

  Map<String, dynamic> toJson() => {
        'min_version': minVersion,
        'maintenance': maintenance,
        'message': message,
        'otp_enabled': otpEnabled,
        'donation_gap_days': donationGapDays,
        'female_gap_days': femaleGapDays,
      };
}
