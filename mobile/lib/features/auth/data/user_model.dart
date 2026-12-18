class UserModel {
  const UserModel({
    required this.id,
    required this.phone,
    required this.name,
    required this.bloodGroup,
    required this.gender,
    required this.birthDate,
    this.photoUrl,
    this.email,
    required this.language,
    required this.districtId,
    required this.upazilaId,
    this.unionId,
    this.villageWard,
    this.healthNotes,
    this.exercisesRegularly,
    this.lastDonationDate,
    required this.isAvailable,
    required this.isVerified,
    this.status = 'active',
    this.hasPassword = true,
    this.deletionRequestedAt,
    this.requiresPolicyReconsent = false,
  });

  final int id;
  final String phone;
  final String name;
  final String bloodGroup;
  final String gender;
  final DateTime birthDate;
  final String? photoUrl;
  final String? email;
  final String language;
  final int districtId;
  final int upazilaId;
  final int? unionId;
  final String? villageWard;
  final String? healthNotes;
  final bool? exercisesRegularly;
  final DateTime? lastDonationDate;
  final bool isAvailable;
  final bool isVerified;

  /// 'active' | 'suspended' — suspended users are blocked app-wide.
  final String status;

  /// False for OTP-registered accounts: deletion confirms with a code, not
  /// a password. Defaults to true so cached sessions stay password-first.
  final bool hasPassword;

  /// Non-null while the 30-day deletion window is running; the profile
  /// screen shows the pending-deletion banner with a cancel action.
  final DateTime? deletionRequestedAt;

  /// True when the account has not accepted the current policy version yet;
  /// the app shows the re-consent flow before continuing.
  final bool requiresPolicyReconsent;

  factory UserModel.fromJson(Map<String, dynamic> json) => UserModel(
        id: (json['id'] as num).toInt(),
        phone: json['phone'] as String,
        name: json['name'] as String,
        bloodGroup: json['blood_group'] as String,
        gender: json['gender'] as String,
        birthDate: DateTime.parse(json['birth_date'] as String),
        photoUrl: json['photo_url'] as String?,
        email: json['email'] as String?,
        language: (json['language'] as String?) ?? 'bn',
        districtId: (json['district_id'] as num).toInt(),
        upazilaId: (json['upazila_id'] as num).toInt(),
        unionId:
            json['union_id'] == null ? null : (json['union_id'] as num).toInt(),
        villageWard: json['village_ward'] as String?,
        healthNotes: json['health_notes'] as String?,
        exercisesRegularly: json['exercises_regularly'] == null
            ? null
            : _asBool(json['exercises_regularly']),
        lastDonationDate: json['last_donation_date'] == null
            ? null
            : DateTime.parse(json['last_donation_date'] as String),
        isAvailable: _asBool(json['is_available'], fallback: true),
        isVerified: _asBool(json['is_verified']),
        status: (json['status'] as String?) ?? 'active',
        hasPassword: json['has_password'] == null
            ? true
            : _asBool(json['has_password'], fallback: true),
        deletionRequestedAt: json['deletion_requested_at'] == null
            ? null
            : DateTime.tryParse(json['deletion_requested_at'].toString()),
        requiresPolicyReconsent: _asBool(json['requires_policy_reconsent']),
      );

  /// The API sends booleans for these flags; accept numbers/strings too so a
  /// `true` from the backend never crashes parsing with a `as num` cast.
  static bool _asBool(dynamic value, {bool fallback = false}) {
    if (value == null) return fallback;
    if (value is bool) return value;
    if (value is num) return value != 0;
    if (value is String) return value == '1' || value.toLowerCase() == 'true';
    return fallback;
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'id': id,
        'phone': phone,
        'name': name,
        'blood_group': bloodGroup,
        'gender': gender,
        'birth_date': birthDate.toIso8601String(),
        'photo_url': photoUrl,
        'email': email,
        'language': language,
        'district_id': districtId,
        'upazila_id': upazilaId,
        'union_id': unionId,
        'last_donation_date': lastDonationDate?.toIso8601String(),
        'is_available': isAvailable ? 1 : 0,
        'is_verified': isVerified ? 1 : 0,
        'has_password': hasPassword ? 1 : 0,
        'deletion_requested_at': deletionRequestedAt?.toIso8601String(),
      };
}

class RoleSnapshot {
  const RoleSnapshot(
      {required this.role, required this.scopeType, this.scopeId});

  final String role;
  final String scopeType;
  final int? scopeId;

  factory RoleSnapshot.fromJson(Map<String, dynamic> json) => RoleSnapshot(
        role: json['role'] as String,
        scopeType: json['scope_type'] as String,
        scopeId:
            json['scope_id'] == null ? null : (json['scope_id'] as num).toInt(),
      );
}
