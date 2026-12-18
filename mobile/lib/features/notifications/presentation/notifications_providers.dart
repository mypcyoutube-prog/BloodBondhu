import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/utils/paged_notifier.dart';
import '../data/notification_models.dart';
import '../data/notification_repository.dart';

class NotificationsState extends PagedState<AppNotification> {
  const NotificationsState({
    super.items,
    super.page,
    super.total,
    super.loading,
    super.loadingMore,
    super.error,
    super.fromCache,
    this.unread = 0,
    this.allTotal = 0,
    this.unreadOnly = false,
    this.type,
  });

  final int unread;

  /// Total notifications regardless of the Unread filter (All-tab count).
  final int allTotal;

  /// Screen 13 filters: the All/Unread tab and the category chip.
  final bool unreadOnly;
  final String? type;

  @override
  NotificationsState copyWith({
    List<AppNotification>? items,
    int? page,
    int? total,
    bool? loading,
    bool? loadingMore,
    bool? error,
    bool? fromCache,
    int? unread,
    int? allTotal,
    bool? unreadOnly,
    String? type,
  }) {
    return NotificationsState(
      items: items ?? this.items,
      page: page ?? this.page,
      total: total ?? this.total,
      loading: loading ?? this.loading,
      loadingMore: loadingMore ?? this.loadingMore,
      error: error ?? this.error,
      fromCache: fromCache ?? this.fromCache,
      unread: unread ?? this.unread,
      allTotal: allTotal ?? this.allTotal,
      unreadOnly: unreadOnly ?? this.unreadOnly,
      type: type ?? this.type,
    );
  }
}

class NotificationsNotifier extends StateNotifier<NotificationsState> {
  NotificationsNotifier(this._repo) : super(const NotificationsState());

  final NotificationRepository _repo;

  Future<void> refresh() async {
    state = NotificationsState(
      loading: true,
      unread: state.unread,
      allTotal: state.allTotal,
      unreadOnly: state.unreadOnly,
      type: state.type,
    );
    try {
      final result = await _repo.list(
        page: 1,
        unreadOnly: state.unreadOnly,
        type: state.type,
      );
      state = NotificationsState(
        items: result.items,
        page: 1,
        total: result.total,
        unread: result.unread,
        allTotal: state.unreadOnly ? state.allTotal : result.total,
      );
    } catch (_) {
      state = state.copyWith(loading: false, error: true);
    }
  }

  Future<void> loadMore() async {
    if (state.loading ||
        state.loadingMore ||
        state.items.length >= state.total) {
      return;
    }
    state = state.copyWith(loadingMore: true);
    try {
      final result = await _repo.list(
        page: state.page + 1,
        unreadOnly: state.unreadOnly,
        type: state.type,
      );
      state = state.copyWith(
        items: [...state.items, ...result.items],
        page: state.page + 1,
        total: result.total,
        loadingMore: false,
        unread: result.unread,
      );
    } catch (_) {
      state = state.copyWith(loadingMore: false);
    }
  }

  /// Switches the All/Unread tab or category chip and reloads page 1.
  Future<void> setFilter({bool? unreadOnly, String? type}) async {
    state = NotificationsState(
      unread: state.unread,
      allTotal: state.allTotal,
      unreadOnly: unreadOnly ?? state.unreadOnly,
      type: type ?? state.type,
    );
    await refresh();
  }

  Future<void> markRead(int id) async {
    await _repo.markRead(id);
    final unread = (state.unread - 1).clamp(0, state.unread);
    state = state.copyWith(
      unread: unread,
      items: [
        for (final n in state.items)
          if (n.id == id) _withRead(n) else n,
      ],
    );
  }

  AppNotification _withRead(AppNotification n) => AppNotification(
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        refType: n.refType,
        refId: n.refId,
        isRead: true,
        createdAt: n.createdAt,
      );

  Future<void> markAllRead() async {
    await _repo.markAllRead();
    state = state.copyWith(
      unread: 0,
      items: [for (final n in state.items) _withRead(n)],
    );
  }

  Future<void> remove(int id) async {
    await _repo.remove(id);
    state = state.copyWith(
      items: state.items.where((n) => n.id != id).toList(),
    );
  }
}

final notificationsProvider = StateNotifierProvider.autoDispose<
    NotificationsNotifier, NotificationsState>((ref) {
  final notifier =
      NotificationsNotifier(ref.watch(notificationRepositoryProvider));
  notifier.refresh();
  return notifier;
});

/// Lightweight unread counter for the shell badge.
class UnreadCountNotifier extends StateNotifier<int> {
  UnreadCountNotifier(this._repo) : super(0);

  final NotificationRepository _repo;

  Future<void> refresh() async {
    try {
      final result = await _repo.list(page: 1, limit: 1);
      state = result.unread;
    } catch (_) {
      // Keep the last known value when offline.
    }
  }

  void clear() => state = 0;
}

final unreadCountProvider =
    StateNotifierProvider<UnreadCountNotifier, int>((ref) {
  final notifier =
      UnreadCountNotifier(ref.watch(notificationRepositoryProvider));
  notifier.refresh();
  return notifier;
});
