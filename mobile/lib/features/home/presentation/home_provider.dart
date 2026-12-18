import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../profile/data/profile_models.dart';
import '../../profile/data/profile_repository.dart';
import '../../requests/presentation/requests_providers.dart';

final publicStatsProvider =
    FutureProvider.autoDispose<PublicStats>((ref) async {
  return ref.watch(profileRepositoryProvider).publicStats();
});

final myBadgesProvider = FutureProvider.autoDispose<BadgeSummary>((ref) async {
  return ref.watch(profileRepositoryProvider).myBadges();
});

final homeFilterProvider =
    StateProvider<FeedFilter>((ref) => const FeedFilter());
