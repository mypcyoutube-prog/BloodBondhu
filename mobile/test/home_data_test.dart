import 'package:flutter_test/flutter_test.dart';

import 'package:bloodbd/features/home/data/home_data.dart';

void main() {
  test('eligibility is immediate when the user never donated', () {
    expect(daysUntilEligible(null, DateTime(2026, 1, 1)), 0);
  });

  test('eligibility counts down from the 120-day gap', () {
    final last = DateTime(2025, 12, 1);
    expect(daysUntilEligible(last, DateTime(2025, 12, 20)), 101);
    expect(daysUntilEligible(last, DateTime(2026, 3, 31)), 0);
  });

  test('compatibility covers all 8 groups', () {
    for (final g in allBloodGroups) {
      expect(bloodCompatibility.containsKey(g), isTrue, reason: g);
      expect(bloodCompatibility[g], isNotEmpty);
    }
    expect(bloodCompatibility['AB-'], contains('O-'));
    expect(bloodCompatibility['AB+'], contains('O+'));
    expect(bloodCompatibility['O-'], ['O-']);
  });
}
