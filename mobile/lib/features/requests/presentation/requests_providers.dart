import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/paged_notifier.dart';
import '../data/request_models.dart';
import '../data/request_repository.dart';

class FeedFilter {
  const FeedFilter({
    this.bloodGroup,
    this.districtId,
    this.upazilaId,
    this.unionId,
    this.urgentOnly = false,
  });

  final String? bloodGroup;
  final int? districtId;
  final int? upazilaId;
  final int? unionId;
  final bool urgentOnly;

  @override
  bool operator ==(Object other) =>
      other is FeedFilter &&
      other.bloodGroup == bloodGroup &&
      other.districtId == districtId &&
      other.upazilaId == upazilaId &&
      other.unionId == unionId &&
      other.urgentOnly == urgentOnly;

  @override
  int get hashCode =>
      Object.hash(bloodGroup, districtId, upazilaId, unionId, urgentOnly);

  FeedFilter copyWith({
    String? bloodGroup,
    bool clearBloodGroup = false,
    bool? urgentOnly,
  }) =>
      FeedFilter(
        bloodGroup: clearBloodGroup ? null : (bloodGroup ?? this.bloodGroup),
        districtId: districtId,
        upazilaId: upazilaId,
        unionId: unionId,
        urgentOnly: urgentOnly ?? this.urgentOnly,
      );

  FeedFilter withArea({int? districtId, int? upazilaId, int? unionId}) {
    if (districtId != null && districtId != this.districtId) {
      return FeedFilter(
        bloodGroup: bloodGroup,
        districtId: districtId,
        upazilaId: upazilaId,
        unionId: unionId,
        urgentOnly: urgentOnly,
      );
    }
    return FeedFilter(
      bloodGroup: bloodGroup,
      districtId: districtId ?? this.districtId,
      upazilaId: upazilaId ?? this.upazilaId,
      unionId: unionId ?? this.unionId,
      urgentOnly: urgentOnly,
    );
  }
}

final feedProvider = StateNotifierProvider.autoDispose
    .family<PagedNotifier<BloodRequest>, PagedState<BloodRequest>, FeedFilter>(
        (ref, filter) {
  final repo = ref.watch(requestRepositoryProvider);
  final notifier = PagedNotifier<BloodRequest>(
    fetchPage: (page, limit) => repo.feed(
      bloodGroup: filter.bloodGroup,
      districtId: filter.districtId,
      upazilaId: filter.upazilaId,
      unionId: filter.unionId,
      urgentOnly: filter.urgentOnly,
      page: page,
      limit: limit,
    ),
    fromJsonOf: (json) => BloodRequest.fromJson(json as Map<String, dynamic>),
    toJsonOf: (item) => item.toJson(),
    cacheBoxName: 'requests',
    cacheKey: 'feed_${filter.hashCode}',
  );
  notifier.refresh();
  return notifier;
});

final myRequestsProvider = StateNotifierProvider.autoDispose
    .family<PagedNotifier<BloodRequest>, PagedState<BloodRequest>, String>(
        (ref, status) {
  final repo = ref.watch(requestRepositoryProvider);
  final notifier = PagedNotifier<BloodRequest>(
    fetchPage: (page, limit) async {
      final result = await repo.mine(page: page, limit: limit);
      if (status != 'all') {
        final filtered = result.items.where((r) => r.status == status).toList();
        return (items: filtered, total: filtered.length);
      }
      return result;
    },
    fromJsonOf: (json) => BloodRequest.fromJson(json as Map<String, dynamic>),
  );
  notifier.refresh();
  return notifier;
});
