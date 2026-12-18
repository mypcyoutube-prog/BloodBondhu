import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';

import '../../session/session_controller.dart';
import '../data/notice_models.dart';
import '../data/notice_repository.dart';

/*
 * Notice board + home preview blocks.
 *
 * The home blocks are lazily-loaded FutureProviders (autoDispose) so they
 * never run before the block scrolls into view, and each keeps a Hive-backed
 * snapshot that is served when the network is unavailable.
 */

const _homeNoticeLimit = 6;
const _homeHospitalLimit = 3;
const _homeEventLimit = 6;

Future<List<T>?> _cached<T>(
    String boxName, Object key, T Function(dynamic json) fromJson) async {
  try {
    final box = await Hive.openBox(boxName);
    final raw = box.get(key);
    if (raw is List && raw.isNotEmpty) {
      return raw.map(fromJson).toList();
    }
  } catch (_) {}
  return null;
}

Future<void> _saveCache(
    String boxName, Object key, List<Map<String, dynamic>> items) async {
  try {
    final box = await Hive.openBox(boxName);
    await box.put(key, items);
  } catch (_) {}
}

final homeNoticesProvider =
    FutureProvider.autoDispose<({List<Notice> items, bool fromCache})>(
        (ref) async {
  final repo = ref.watch(noticeRepositoryProvider);
  try {
    final result = await repo.feed(display: 'none', limit: _homeNoticeLimit);
    final normal = result.items.where((n) => n.displayMode == 'none').toList();
    await _saveCache('notices', 'home', normal.map((n) => n.toJson()).toList());
    return (items: normal, fromCache: false);
  } catch (_) {
    final cached = await _cached<Notice>('notices', 'home',
        (json) => Notice.fromJson(json as Map<String, dynamic>));
    if (cached != null) {
      return (items: cached.take(_homeNoticeLimit).toList(), fromCache: true);
    }
    rethrow;
  }
});

/// Rotating banner + scrolling ticker notices for the very top of Home.
/// Empty lists mean "nothing to show" and the widgets render nothing.
final homeBarsProvider = FutureProvider.autoDispose<
    ({
      List<Notice> banners,
      List<Notice> tickers,
      bool fromCache
    })>((ref) async {
  final repo = ref.watch(noticeRepositoryProvider);
  Future<List<Notice>> load(String display) async {
    final result = await repo.feed(display: display, limit: 10);
    return result.items;
  }

  try {
    final banners = await load('banner');
    final tickers = await load('ticker');
    await _saveCache(
        'notices', 'home_banners', banners.map((n) => n.toJson()).toList());
    await _saveCache(
        'notices', 'home_tickers', tickers.map((n) => n.toJson()).toList());
    return (banners: banners, tickers: tickers, fromCache: false);
  } catch (_) {
    final cachedBanners = await _cached<Notice>('notices', 'home_banners',
        (json) => Notice.fromJson(json as Map<String, dynamic>));
    final cachedTickers = await _cached<Notice>('notices', 'home_tickers',
        (json) => Notice.fromJson(json as Map<String, dynamic>));
    if (cachedBanners != null || cachedTickers != null) {
      return (
        banners: cachedBanners ?? const [],
        tickers: cachedTickers ?? const [],
        fromCache: true
      );
    }
    rethrow;
  }
});

final homeHospitalsProvider =
    FutureProvider.autoDispose<({List<HospitalSummary> items, bool fromCache})>(
        (ref) async {
  final repo = ref.watch(noticeRepositoryProvider);
  final user = ref.watch(sessionProvider).user;
  try {
    final result = await repo.hospitals(
      districtId: user?.districtId,
      upazilaId: user?.upazilaId,
      page: 1,
      limit: _homeHospitalLimit,
    );
    await _saveCache(
        'hospitals', 'home', result.items.map((h) => h.toJson()).toList());
    return (items: result.items, fromCache: false);
  } catch (_) {
    final cached = await _cached<HospitalSummary>('hospitals', 'home',
        (json) => HospitalSummary.fromJson(json as Map<String, dynamic>));
    if (cached != null) {
      return (
        items: cached.take(_homeHospitalLimit).toList(),
        fromCache: true
      );
    }
    rethrow;
  }
});

final homeEventsProvider =
    FutureProvider.autoDispose<({List<EventSummary> items, bool fromCache})>(
        (ref) async {
  final repo = ref.watch(noticeRepositoryProvider);
  final user = ref.watch(sessionProvider).user;
  try {
    final result = await repo.events(
      districtId: user?.districtId,
      upazilaId: user?.upazilaId,
      page: 1,
      limit: _homeEventLimit,
    );
    await _saveCache(
        'events', 'home', result.items.map((e) => e.toJson()).toList());
    return (items: result.items, fromCache: false);
  } catch (_) {
    final cached = await _cached<EventSummary>('events', 'home',
        (json) => EventSummary.fromJson(json as Map<String, dynamic>));
    if (cached != null) {
      return (items: cached.take(_homeEventLimit).toList(), fromCache: true);
    }
    rethrow;
  }
});

final unreadNoticesProvider = FutureProvider.autoDispose<int>((ref) async {
  return ref.watch(noticeRepositoryProvider).unreadCount();
});

/* --------------------------- full notices screen --------------------------- */

class NoticesFilter {
  const NoticesFilter({this.type});

  final String? type;

  @override
  bool operator ==(Object other) =>
      other is NoticesFilter && other.type == type;

  @override
  int get hashCode => type.hashCode;
}

class NoticesState {
  const NoticesState({
    this.items = const [],
    this.loading = false,
    this.loadingMore = false,
    this.error = false,
    this.fromCache = false,
    this.cursor,
  });

  final List<Notice> items;
  final bool loading;
  final bool loadingMore;
  final bool error;
  final bool fromCache;
  final String? cursor;

  bool get hasMore => cursor != null;

  NoticesState copyWith({
    List<Notice>? items,
    bool? loading,
    bool? loadingMore,
    bool? error,
    bool? fromCache,
    String? cursor,
  }) {
    return NoticesState(
      items: items ?? this.items,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      error: error ?? this.error,
      fromCache: fromCache ?? this.fromCache,
      cursor: cursor ?? this.cursor,
    );
  }
}

class NoticesNotifier extends StateNotifier<NoticesState> {
  NoticesNotifier(this._repo, this._filter) : super(const NoticesState()) {
    refresh();
  }

  final NoticeRepository _repo;
  final NoticesFilter _filter;
  static const _pageSize = 20;

  Future<void> refresh() async {
    state = const NoticesState(loading: true);
    try {
      final result = await _repo.feed(type: _filter.type, limit: _pageSize);
      state = NoticesState(
        items: result.items,
        cursor: result.nextCursor,
        fromCache: false,
      );
      _save();
    } catch (_) {
      final cached = await _cached<Notice>(
          'notices',
          'list_${_filter.type ?? 'all'}',
          (json) => Notice.fromJson(json as Map<String, dynamic>));
      if (cached != null) {
        state = NoticesState(items: cached, fromCache: true);
      } else {
        state = state.copyWith(error: true);
      }
    }
  }

  Future<void> loadMore() async {
    if (state.loading || state.loadingMore || !state.hasMore) return;
    state = state.copyWith(loadingMore: true);
    try {
      final result = await _repo.feed(
        type: _filter.type,
        cursor: state.cursor,
        limit: _pageSize,
      );
      final merged = [...state.items, ...result.items];
      state = state.copyWith(
        items: merged,
        cursor: result.nextCursor,
        loadingMore: false,
      );
      _save();
    } catch (_) {
      state = state.copyWith(loadingMore: false, error: true);
    }
  }

  Future<void> _save() async {
    await _saveCache(
      'notices',
      'list_${_filter.type ?? 'all'}',
      state.items.take(_pageSize).map((n) => n.toJson()).toList(),
    );
  }
}

final noticesProvider = StateNotifierProvider.autoDispose
    .family<NoticesNotifier, NoticesState, NoticesFilter>((ref, filter) {
  return NoticesNotifier(ref.watch(noticeRepositoryProvider), filter);
});

/* ------------------------------- hospitals --------------------------------- */

class HospitalsState {
  const HospitalsState({
    this.items = const [],
    this.page = 0,
    this.total = 0,
    this.loading = false,
    this.loadingMore = false,
    this.error = false,
    this.fromCache = false,
    this.type,
  });

  final List<HospitalSummary> items;
  final int page;
  final int total;
  final bool loading;
  final bool loadingMore;
  final bool error;
  final bool fromCache;
  final String? type;

  bool get hasMore => items.length < total;

  HospitalsState copyWith({
    List<HospitalSummary>? items,
    int? page,
    int? total,
    bool? loading,
    bool? loadingMore,
    bool? error,
    bool? fromCache,
    String? type,
  }) {
    return HospitalsState(
      items: items ?? this.items,
      page: page ?? this.page,
      total: total ?? this.total,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      error: error ?? this.error,
      fromCache: fromCache ?? this.fromCache,
      type: type ?? this.type,
    );
  }
}

class HospitalsNotifier extends StateNotifier<HospitalsState> {
  HospitalsNotifier(this._repo,
      {this.districtId, this.upazilaId, String? initialType})
      : super(HospitalsState(type: initialType)) {
    refresh();
  }

  final NoticeRepository _repo;
  final int? districtId;
  final int? upazilaId;

  Future<void> refresh() async {
    state = HospitalsState(loading: true, type: state.type);
    try {
      final result = await _repo.hospitals(
        districtId: districtId,
        upazilaId: upazilaId,
        type: state.type,
        page: 1,
      );
      state = HospitalsState(
        items: result.items,
        page: 1,
        total: result.total,
        type: state.type,
      );
      _save();
    } catch (_) {
      final cached = await _cached<HospitalSummary>(
          'hospitals',
          'list_${state.type ?? 'all'}',
          (json) => HospitalSummary.fromJson(json as Map<String, dynamic>));
      if (cached != null) {
        state = HospitalsState(
          items: cached,
          page: 1,
          total: cached.length,
          fromCache: true,
          type: state.type,
        );
      } else {
        state = state.copyWith(error: true);
      }
    }
  }

  Future<void> loadMore() async {
    if (state.loading || state.loadingMore || !state.hasMore) return;
    state = state.copyWith(loadingMore: true);
    try {
      final result = await _repo.hospitals(
        districtId: districtId,
        upazilaId: upazilaId,
        type: state.type,
        page: state.page + 1,
      );
      state = state.copyWith(
        items: [...state.items, ...result.items],
        page: state.page + 1,
        total: result.total,
        loadingMore: false,
      );
    } catch (_) {
      state = state.copyWith(loadingMore: false, error: true);
    }
  }

  Future<void> _save() async {
    await _saveCache(
      'hospitals',
      'list_${state.type ?? 'all'}',
      state.items.take(20).map((h) => h.toJson()).toList(),
    );
  }
}

/* --------------------------------- events ---------------------------------- */

class EventsState {
  const EventsState({
    this.items = const [],
    this.page = 0,
    this.total = 0,
    this.loading = false,
    this.loadingMore = false,
    this.error = false,
    this.fromCache = false,
  });

  final List<EventSummary> items;
  final int page;
  final int total;
  final bool loading;
  final bool loadingMore;
  final bool error;
  final bool fromCache;

  bool get hasMore => items.length < total;

  EventsState copyWith({
    List<EventSummary>? items,
    int? page,
    int? total,
    bool? loading,
    bool? loadingMore,
    bool? error,
    bool? fromCache,
  }) {
    return EventsState(
      items: items ?? this.items,
      page: page ?? this.page,
      total: total ?? this.total,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      error: error ?? this.error,
      fromCache: fromCache ?? this.fromCache,
    );
  }
}

class EventsNotifier extends StateNotifier<EventsState> {
  EventsNotifier(this._repo, {this.districtId, this.upazilaId})
      : super(const EventsState()) {
    refresh();
  }

  final NoticeRepository _repo;
  final int? districtId;
  final int? upazilaId;

  Future<void> refresh() async {
    state = const EventsState(loading: true);
    try {
      final result = await _repo.events(
        districtId: districtId,
        upazilaId: upazilaId,
        page: 1,
      );
      state = EventsState(items: result.items, page: 1, total: result.total);
      _save();
    } catch (_) {
      final cached = await _cached<EventSummary>('events', 'list',
          (json) => EventSummary.fromJson(json as Map<String, dynamic>));
      if (cached != null) {
        state = EventsState(
            items: cached, page: 1, total: cached.length, fromCache: true);
      } else {
        state = state.copyWith(error: true);
      }
    }
  }

  Future<void> loadMore() async {
    if (state.loading || state.loadingMore || !state.hasMore) return;
    state = state.copyWith(loadingMore: true);
    try {
      final result = await _repo.events(
        districtId: districtId,
        upazilaId: upazilaId,
        page: state.page + 1,
      );
      state = state.copyWith(
        items: [...state.items, ...result.items],
        page: state.page + 1,
        total: result.total,
        loadingMore: false,
      );
    } catch (_) {
      state = state.copyWith(loadingMore: false, error: true);
    }
  }

  Future<void> _save() async {
    await _saveCache(
      'events',
      'list',
      state.items.take(20).map((e) => e.toJson()).toList(),
    );
  }
}

final hospitalsListProvider = StateNotifierProvider.autoDispose
    .family<HospitalsNotifier, HospitalsState, String?>((ref, type) {
  final user = ref.watch(sessionProvider).user;
  return HospitalsNotifier(
    ref.watch(noticeRepositoryProvider),
    districtId: user?.districtId,
    upazilaId: user?.upazilaId,
    initialType: type,
  );
});

final eventsListProvider = StateNotifierProvider.autoDispose
    .family<EventsNotifier, EventsState, void>((ref, _) {
  final user = ref.watch(sessionProvider).user;
  return EventsNotifier(
    ref.watch(noticeRepositoryProvider),
    districtId: user?.districtId,
    upazilaId: user?.upazilaId,
  );
});
