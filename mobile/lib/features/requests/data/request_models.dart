class RequestArea {
  const RequestArea({
    required this.districtId,
    required this.upazilaId,
    this.unionId,
  });

  final int districtId;
  final int upazilaId;
  final int? unionId;

  factory RequestArea.fromJson(Map<String, dynamic> json) => RequestArea(
        districtId: (json['district_id'] as num).toInt(),
        upazilaId: (json['upazila_id'] as num).toInt(),
        unionId:
            json['union_id'] == null ? null : (json['union_id'] as num).toInt(),
      );

  Map<String, dynamic> toJson() => {
        'district_id': districtId,
        'upazila_id': upazilaId,
        'union_id': unionId,
      };
}

class BloodRequest {
  const BloodRequest({
    required this.id,
    required this.requesterId,
    required this.isMine,
    required this.bloodGroup,
    required this.bagsNeeded,
    required this.area,
    required this.isUrgent,
    required this.status,
    required this.createdAt,
    required this.hasContact,
    this.patientName,
    this.hospitalName,
    this.note,
    this.neededBy,
    this.escalatedLevel,
  });

  final int id;
  final int requesterId;
  final bool isMine;
  final String? patientName;
  final String bloodGroup;
  final int bagsNeeded;
  final String? hospitalName;
  final RequestArea area;
  final String? note;
  final bool isUrgent;
  final DateTime? neededBy;
  final String status;
  final String? escalatedLevel;
  final DateTime createdAt;
  final bool hasContact;

  bool get isActive => status == 'active';
  bool get isFulfilled => status == 'fulfilled';
  bool get isClosed => status == 'closed';

  factory BloodRequest.fromJson(Map<String, dynamic> json) => BloodRequest(
        id: (json['id'] as num).toInt(),
        requesterId: (json['requester_id'] as num).toInt(),
        isMine: json['is_mine'] == true,
        patientName: json['patient_name'] as String?,
        bloodGroup: (json['blood_group'] as String?) ?? '',
        bagsNeeded: (json['bags_needed'] as num? ?? 1).toInt(),
        hospitalName: json['hospital_name'] as String?,
        area: RequestArea.fromJson(json['area'] as Map<String, dynamic>),
        note: json['note'] as String?,
        isUrgent: json['is_urgent'] == true,
        neededBy: _parseDate(json['needed_by']),
        status: (json['status'] as String?) ?? 'active',
        escalatedLevel: json['escalated_level'] as String?,
        createdAt: _parseDate(json['created_at']) ?? DateTime.now(),
        hasContact: json['has_contact'] == true,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'requester_id': requesterId,
        'is_mine': isMine,
        'patient_name': patientName,
        'blood_group': bloodGroup,
        'bags_needed': bagsNeeded,
        'hospital_name': hospitalName,
        'area': area.toJson(),
        'note': note,
        'is_urgent': isUrgent,
        'needed_by': neededBy?.toIso8601String(),
        'status': status,
        'escalated_level': escalatedLevel,
        'created_at': createdAt.toIso8601String(),
        'has_contact': hasContact,
      };

  static DateTime? _parseDate(dynamic value) {
    if (value == null) return null;
    return DateTime.tryParse(value.toString());
  }
}

class RequestResponder {
  const RequestResponder({
    required this.userId,
    required this.name,
    required this.bloodGroup,
    required this.status,
    this.message,
  });

  final int userId;
  final String name;
  final String bloodGroup;
  final String status;
  final String? message;

  factory RequestResponder.fromJson(Map<String, dynamic> json) =>
      RequestResponder(
        userId: (json['user_id'] as num).toInt(),
        name: (json['name'] as String?) ?? '',
        bloodGroup: (json['blood_group'] as String?) ?? '',
        status: (json['status'] as String?) ?? 'responded',
        message: json['message'] as String?,
      );
}
