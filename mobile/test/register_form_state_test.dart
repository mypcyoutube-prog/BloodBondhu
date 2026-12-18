import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/features/auth/presentation/register_form_state.dart';
import 'package:bloodbd/features/location/data/location_models.dart';

void main() {
  final district = District.fromJson({
    'id': 5,
    'name_bn': 'রাজশাহী',
    'name_en': 'Rajshahi',
  });
  final upazila1 = Upazila.fromJson({
    'id': 50,
    'district_id': 5,
    'name_bn': 'পবা',
    'name_en': 'Paba',
    'is_district_sadar': 1,
  });
  final upazila2 = Upazila.fromJson({
    'id': 51,
    'district_id': 5,
    'name_bn': 'মোহনপুর',
    'name_en': 'Mohanpur',
    'is_district_sadar': 0,
  });
  final union1 = UnionArea.fromJson({
    'id': 500,
    'upazila_id': 50,
    'name_bn': 'হরগ্রাম',
    'name_en': 'Horogram',
    'is_pourashava': 0,
  });

  group('location cascade reset', () {
    test('changing district clears upazila and union', () {
      final form = RegisterFormState();
      form.selectDistrict(district);
      form.selectUpazila(upazila1);
      form.selectUnion(union1);
      expect(form.upazila, isNotNull);
      expect(form.unionArea, isNotNull);

      form.selectDistrict(district); // same id: no reset
      expect(form.upazila, isNotNull);

      form.selectDistrict(District.fromJson(
          {'id': 6, 'name_bn': 'বগুড়া', 'name_en': 'Bogura'}));
      expect(form.upazila, isNull);
      expect(form.unionArea, isNull);
    });

    test('changing upazila clears union only', () {
      final form = RegisterFormState();
      form.selectDistrict(district);
      form.selectUpazila(upazila1);
      form.selectUnion(union1);

      form.selectUpazila(upazila2);
      expect(form.district, isNotNull);
      expect(form.unionArea, isNull);
    });
  });

  group('step validation', () {
    final now = DateTime(2025, 6, 15);

    test('step 2 requires name, gender and 18+ birth date', () {
      final form = RegisterFormState();
      expect(form.validateStep(1, now: now), isFalse);
      form.name = 'Rahim Uddin';
      expect(form.validateStep(1, now: now), isFalse);
      form.email = 'rahim@gmail.com';
      expect(form.validateStep(1, now: now), isFalse);
      form.birthDate = DateTime(2000, 1, 1);
      expect(form.validateStep(1, now: now), isFalse);
      form.gender = 'male';
      expect(form.validateStep(1, now: now), isTrue);
    });

    test('step 2 requires a blood group', () {
      final form = RegisterFormState();
      expect(form.validateStep(2), isFalse);
      form.bloodGroup = 'O+';
      expect(form.validateStep(2), isTrue);
    });

    test('step 3 requires district and upazila, union optional', () {
      final form = RegisterFormState();
      form.selectDistrict(district);
      expect(form.validateStep(3), isFalse);
      form.selectUpazila(upazila1);
      expect(form.validateStep(3), isTrue);
    });

    test('step 4 requires a date when not "never donated"', () {
      final form = RegisterFormState();
      expect(form.validateStep(4), isTrue);
      form.neverDonated = false;
      expect(form.validateStep(4), isFalse);
      form.lastDonationDate = DateTime(2025, 1, 1);
      expect(form.validateStep(4), isTrue);
      form.weightKg = '300';
      expect(form.validateStep(4), isFalse);
      form.weightKg = '70';
      expect(form.validateStep(4), isTrue);
    });

    test('step 5 requires privacy and 18+ consents', () {
      final form = RegisterFormState();
      expect(form.validateStep(5), isFalse);
      form.consentPrivacy = true;
      expect(form.validateStep(5), isFalse);
      form.consentAge18 = true;
      expect(form.validateStep(5), isTrue);
    });
  });

  test('toPayload builds the exact /auth/register body', () {
    final form = RegisterFormState();
    form.email = ' Rahim@Gmail.com ';
    form.name = ' Rahim Uddin ';
    form.gender = 'male';
    form.birthDate = DateTime(2000, 3, 5);
    form.bloodGroup = 'O+';
    form.selectDistrict(district);
    form.selectUpazila(upazila1);
    form.selectUnion(union1);
    form.neverDonated = false;
    form.lastDonationDate = DateTime(2025, 1, 10);
    form.weightKg = '70';
    form.consentDonorListing = true;
    form.consentAge18 = true;

    final payload = form.toPayload();
    expect(payload['email'], 'rahim@gmail.com');
    expect(payload['name'], 'Rahim Uddin');
    expect(payload['birth_date'], '2000-03-05');
    expect(payload['district_id'], 5);
    expect(payload['upazila_id'], 50);
    expect(payload['union_id'], 500);
    expect(payload['last_donation_date'], '2025-01-10');
    expect(payload['is_available'], isTrue);
    expect(payload['weight_kg'], 70);
    expect((payload['consents'] as Map)['privacy'], isTrue);
    expect((payload['consents'] as Map)['donor_listing'], isTrue);
    expect((payload['consents'] as Map)['notifications'], isFalse);
    expect((payload['consents'] as Map)['age18'], isTrue);
  });

  test('toPayload omits optional fields', () {
    final form = RegisterFormState();
    form.email = 'rahim@gmail.com';
    form.name = 'Rahim';
    form.birthDate = DateTime(2000, 3, 5);
    form.bloodGroup = 'A+';
    form.selectDistrict(district);
    form.selectUpazila(upazila1);

    final payload = form.toPayload();
    expect(payload.containsKey('union_id'), isFalse);
    expect(payload.containsKey('weight_kg'), isFalse);
    expect(payload['last_donation_date'], isNull);
  });

  test('password mode validates step 0 and sends phone + password', () {
    final form = RegisterFormState(passwordMode: true);

    expect(form.validateStep(0), isFalse);

    form.phone = '01700000000';
    form.email = 'rahim@gmail.com';
    form.password = 'short';
    form.passwordConfirm = 'short';
    expect(form.validateStep(0), isFalse);
    expect(form.passwordError, 'errorPasswordShort');

    form.password = 'longenough1';
    form.passwordConfirm = 'different1';
    expect(form.validateStep(0), isFalse);
    expect(form.passwordError, 'errorPasswordMismatch');

    form.passwordConfirm = 'longenough1';
    expect(form.validateStep(0), isTrue);

    form.name = 'Rahim';
    form.birthDate = DateTime(2000, 3, 5);
    form.bloodGroup = 'A+';
    form.selectDistrict(district);
    form.selectUpazila(upazila1);

    final payload = form.toPayload();
    expect(payload['phone'], '+8801700000000');
    expect(payload['email'], 'rahim@gmail.com');
    expect(payload['password'], 'longenough1');
  });
}
