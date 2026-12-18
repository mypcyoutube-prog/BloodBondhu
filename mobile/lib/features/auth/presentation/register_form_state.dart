import '../../../core/utils/validators.dart';
import '../../location/data/location_models.dart';

/// Pure registration form logic (no widgets) so step validation and the
/// location cascade reset can be unit-tested without the Flutter SDK.
class RegisterFormState {
  RegisterFormState({this.passwordMode = false});

  /// True when gateway OTP is disabled: the user signs up with phone +
  /// password directly instead of a verified registration token.
  final bool passwordMode;

  // Step 0 (password mode only)
  String phone = '';
  String email = '';
  String password = '';
  String passwordConfirm = '';

  String? phoneError;
  String? emailError;
  String? passwordError;

  // Step 1
  String name = '';
  String? gender;
  DateTime? birthDate;

  // Step 2
  String? bloodGroup;

  // Step 3
  District? district;
  Upazila? upazila;
  UnionArea? unionArea;

  /// Step 3 optional: village / ward free text.
  String villageWard = '';

  // Step 4
  bool neverDonated = true;
  DateTime? lastDonationDate;
  bool isAvailable = true;
  String weightKg = '';

  /// Step 4 optional: 350 or 450 ml, null when not chosen / first time.
  int? donationVolumeMl;

  /// Step 4 optional: disease / medication notes.
  String healthNotes = '';

  /// Step 4 optional: regular exercise yes/no, null when unanswered.
  bool? exercisesRegularly;

  // Step 5
  bool consentPrivacy = false;
  bool consentDonorListing = false;
  bool consentNotifications = false;
  bool consentAge18 = false;

  String? nameError;
  String? birthDateError;
  String? genderError;
  String? weightError;

  /// Changing the parent always resets the children.
  void selectDistrict(District? value) {
    if (district?.id == value?.id) return;
    district = value;
    upazila = null;
    unionArea = null;
  }

  void selectUpazila(Upazila? value) {
    if (upazila?.id == value?.id) return;
    upazila = value;
    unionArea = null;
  }

  void selectUnion(UnionArea? value) {
    unionArea = value;
  }

  /// Email is optional at registration: validate the format only when
  /// the user typed one.
  String? _optionalEmail() =>
      email.trim().isEmpty ? null : Validators.email(email);

  /// Returns true when the step can be left; fills *Error fields.
  bool validateStep(int step, {DateTime? now}) {
    switch (step) {
      case 0:
        if (!passwordMode) return true;
        phoneError = Validators.phone(phone);
        emailError = _optionalEmail();
        passwordError = null;
        if (password.length < 8) {
          passwordError = 'errorPasswordShort';
        } else if (!RegExp(r'^(?=.*[A-Za-z])(?=.*\d)').hasMatch(password)) {
          passwordError = 'errorPasswordWeak';
        } else if (password != passwordConfirm) {
          passwordError = 'errorPasswordMismatch';
        }
        return phoneError == null &&
            emailError == null &&
            passwordError == null;
      case 1:
        emailError = passwordMode ? null : _optionalEmail();
        nameError = Validators.name(name);
        birthDateError = Validators.birthDate(birthDate, now: now);
        genderError = gender == null ? 'gender_required' : null;
        return emailError == null &&
            nameError == null &&
            birthDateError == null &&
            genderError == null;
      case 2:
        return bloodGroup != null;
      case 3:
        return district != null && upazila != null;
      case 4:
        weightError = Validators.weight(weightKg);
        if (!neverDonated && lastDonationDate == null) return false;
        return weightError == null;
      case 5:
        return consentPrivacy && consentAge18;
      default:
        return false;
    }
  }

  Map<String, dynamic> toPayload() {
    final hasDonated = !neverDonated && lastDonationDate != null;
    final weight = int.tryParse(weightKg.trim());
    final digits = phone.trim();
    final emailTrimmed = email.trim();
    return {
      if (passwordMode) ...{
        if (digits.isNotEmpty) 'phone': '+88$digits',
        'password': password,
      },
      if (emailTrimmed.isNotEmpty) 'email': emailTrimmed.toLowerCase(),
      'name': name.trim(),
      'blood_group': bloodGroup,
      'gender': gender,
      'birth_date': birthDate!.toIso8601String().substring(0, 10),
      'district_id': district!.id,
      'upazila_id': upazila!.id,
      if (unionArea != null) 'union_id': unionArea!.id,
      if (villageWard.trim().isNotEmpty) 'village_ward': villageWard.trim(),
      'last_donation_date': hasDonated
          ? lastDonationDate!.toIso8601String().substring(0, 10)
          : null,
      if (hasDonated && donationVolumeMl != null)
        'last_donation_volume_ml': donationVolumeMl,
      if (healthNotes.trim().isNotEmpty) 'health_notes': healthNotes.trim(),
      if (exercisesRegularly != null) 'exercises_regularly': exercisesRegularly,
      'is_available': isAvailable,
      if (weight != null) 'weight_kg': weight,
      'consents': {
        'privacy': true,
        'donor_listing': consentDonorListing,
        'notifications': consentNotifications,
        'age18': consentAge18,
        'policy_version': '2026-01',
      },
    };
  }
}
