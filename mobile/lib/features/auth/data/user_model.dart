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
    this.lastDonationDate,
    required this.isAvailable,
    required this.isVerified,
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
  final DateTime? lastDonationDate;
  final bool isAvailable;
  final bool isVerified;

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
        unionId: json['union_id'] == null ? null : (json['union_id'] as num).toInt(),
        lastDonationDate: json['last_donation_date'] == null
            ? null
            : DateTime.parse(json['last_donation_date'] as String),
        isAvailable: (json['is_available'] as num? ?? 1) == 1,
        isVerified: (json['is_verified'] as num? ?? 0) == 1,
      );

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
      };
}

class RoleSnapshot {
  const RoleSnapshot({required this.role, required this.scopeType, this.scopeId});

  final String role;
  final String scopeType;
  final int? scopeId;

  factory RoleSnapshot.fromJson(Map<String, dynamic> json) => RoleSnapshot(
        role: json['role'] as String,
        scopeType: json['scope_type'] as String,
        scopeId: json['scope_id'] == null ? null : (json['scope_id'] as num).toInt(),
      );
}
