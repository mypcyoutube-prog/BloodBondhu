import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/features/auth/data/user_model.dart';

void main() {
  group('UserModel.fromJson', () {
    test('parses the boolean flags the API sends', () {
      final user = UserModel.fromJson(const {
        'id': 1,
        'phone': '+8801700000000',
        'name': 'Rahim',
        'blood_group': 'O+',
        'gender': 'male',
        'birth_date': '1995-01-15',
        'email': 'rahim@gmail.com',
        'language': 'bn',
        'district_id': 1,
        'upazila_id': 1,
        'union_id': null,
        'last_donation_date': null,
        'is_available': true,
        'is_verified': false,
      });
      expect(user.isAvailable, isTrue);
      expect(user.isVerified, isFalse);
      expect(user.email, 'rahim@gmail.com');
    });

    test('still accepts numeric 1/0 flags', () {
      final user = UserModel.fromJson(const {
        'id': 2,
        'phone': '+8801700000001',
        'name': 'Karim',
        'blood_group': 'A+',
        'gender': 'male',
        'birth_date': '1990-05-05',
        'language': 'bn',
        'district_id': 2,
        'upazila_id': 3,
        'is_available': 0,
        'is_verified': 1,
      });
      expect(user.isAvailable, isFalse);
      expect(user.isVerified, isTrue);
    });
  });
}
