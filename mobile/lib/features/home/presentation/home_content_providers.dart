import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../profile/data/profile_models.dart';
import '../../profile/data/profile_repository.dart';

/// Admin-managed banner carousel for the home screen (Screen 11).
/// An empty list means the UI falls back to the built-in campaign card.
final homeBannersProvider =
    FutureProvider.autoDispose<List<HomeBanner>>((ref) {
  return ref.watch(profileRepositoryProvider).homeBanners();
});

/// Verified donors pinned by the owner (Screen 11 "নির্বাচিত রক্তদাতা").
final featuredDonorsProvider =
    FutureProvider.autoDispose<List<FeaturedDonor>>((ref) {
  return ref.watch(profileRepositoryProvider).featuredDonors();
});
