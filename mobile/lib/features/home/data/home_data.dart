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

/// Donation gap used across the app (same as the profile screen).
const int donationGapDays = 120;

/// Days left before the next donation is allowed; 0 means eligible now.
int daysUntilEligible(DateTime? lastDonation, DateTime now) {
  if (lastDonation == null) return 0;
  final eligible = lastDonation.add(const Duration(days: donationGapDays));
  final left = eligible.difference(now).inDays;
  return left > 0 ? left : 0;
}
