/// Static blood compatibility data (recipient group -> groups they can
/// receive from). Easy to edit; mirrored on the public website.
const Map<String, List<String>> bloodCompatibility = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-'],
};

const List<String> allBloodGroups = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

/// Fallback donation gap used only when /public/app-config is unreachable.
/// The real gap always comes from the config (donation_gap_days).
const int defaultDonationGapDays = 120;

/// Days left before the next donation is allowed; 0 means eligible now.
int daysUntilEligible(
  DateTime? lastDonation,
  DateTime now, {
  int gapDays = defaultDonationGapDays,
}) {
  if (lastDonation == null) return 0;
  final eligible = lastDonation.add(Duration(days: gapDays));
  final left = eligible.difference(now).inDays;
  return left > 0 ? left : 0;
}

/// Resolves the active gap from /public/app-config: female_gap_days wins
/// for female donors when the admin set it, else donation_gap_days,
/// else the built-in fallback.
int gapDaysFor({
  int? donationGapDays,
  int? femaleGapDays,
  String? gender,
}) {
  if (gender == 'female' && femaleGapDays != null && femaleGapDays > 0) {
    return femaleGapDays;
  }
  if (donationGapDays != null && donationGapDays > 0) return donationGapDays;
  return defaultDonationGapDays;
}
