import 'package:flutter_test/flutter_test.dart';

import 'package:bloodbd/features/home/data/home_data.dart';

void main() {
  test('eligibility is immediate when the user never donated', () {
    expect(daysUntilEligible(null, DateTime(2026, 1, 1)), 0);
  });

  test('eligibility counts down from the 120-day gap', () {
    final last = DateTime(2025, 12, 1);
    expect(
      daysUntilEligible(last, DateTime(2025, 12, 20), gapDays: 120),
      101,
    );
    expect(daysUntilEligible(last, DateTime(2026, 3, 31), gapDays: 120), 0);
  });

  test('gap comes from app-config values, not a hardcoded 90', () {
    expect(
      gapDaysFor(donationGapDays: 90, femaleGapDays: null, gender: 'male'),
      90,
    );
    expect(
      gapDaysFor(donationGapDays: 90, femaleGapDays: 180, gender: 'female'),
      180,
    );
    expect(
      gapDaysFor(donationGapDays: 90, femaleGapDays: 180, gender: 'male'),
      90,
    );
    expect(gapDaysFor(), defaultDonationGapDays);
    expect(defaultDonationGapDays, isNot(90));
  });

  test('custom gap changes the countdown', () {
    final last = DateTime(2025, 12, 1);
    expect(
      daysUntilEligible(last, DateTime(2025, 12, 20), gapDays: 90),
      71,
    );
    expect(
      daysUntilEligible(last, DateTime(2025, 12, 20), gapDays: 180),
      161,
    );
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
