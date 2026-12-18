import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';

class PagedState<T> {
  const PagedState({
    this.items = const [],
    this.page = 0,
    this.total = 0,
    this.loading = false,
    this.loadingMore = false,
    this.error = false,
    this.fromCache = false,
  });

  final List<T> items;
  final int page;
  final int total;
  final bool loading;
  final bool loadingMore;
  final bool error;
  final bool fromCache;

  bool get hasMore => items.length < total;
  bool get isEmpty => !loading && items.isEmpty;

  PagedState<T> copyWith({
    List<T>? items,
    int? page,
    int? total,
    bool? loading,
    bool? loadingMore,
    bool? error,
    bool? fromCache,
  }) {
    return PagedState<T>(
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

/// Generic paginated list controller: refresh() + loadMore() with error and
/// cache-backed offline fallback (first page only).
class PagedNotifier<T> extends StateNotifier<PagedState<T>> {
  PagedNotifier({
    required this.fetchPage,
    this.fromJsonOf,
    this.toJsonOf,
    this.cacheBoxName,
    this.cacheKey,
  }) : super(PagedState<T>());

  final Future<({List<T> items, int total})> Function(int page, int limit)
      fetchPage;
  final T Function(dynamic json)? fromJsonOf;
  final dynamic Function(T item)? toJsonOf;
  final String? cacheBoxName;
  final String? cacheKey;

  static const pageSize = 20;

  Future<void> refresh() async {
    state = PagedState<T>(loading: true);
    try {
      final result = await fetchPage(1, pageSize);
      state = PagedState<T>(items: result.items, page: 1, total: result.total);
      await _saveCache(result.items);
    } catch (_) {
      final cached = await _loadCache();
      if (cached != null) {
        state = PagedState<T>(
          items: cached,
          page: 1,
          total: cached.length,
          fromCache: true,
        );
      } else {
        state = state.copyWith(loading: false, error: true);
      }
    }
  }

  Future<void> loadMore() async {
    if (state.loading || state.loadingMore || !state.hasMore) return;
    state = state.copyWith(loadingMore: true, error: false);
    try {
      final result = await fetchPage(state.page + 1, pageSize);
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

  Future<void> _saveCache(List<T> items) async {
    if (cacheBoxName == null || cacheKey == null || toJsonOf == null) return;
    try {
      final box = await Hive.openBox(cacheBoxName!);
      await box.put(
        cacheKey,
        items.take(pageSize).map((e) => toJsonOf!(e)).toList(),
      );
    } catch (_) {
      // Cache failures must never break the UI.
    }
  }

  Future<List<T>?> _loadCache() async {
    if (cacheBoxName == null || cacheKey == null || fromJsonOf == null) {
      return null;
    }
    try {
      final box = await Hive.openBox(cacheBoxName!);
      final raw = box.get(cacheKey);
      if (raw is List && raw.isNotEmpty) {
        return raw.map((e) => fromJsonOf!(e)).toList();
      }
    } catch (_) {}
    return null;
  }
}
