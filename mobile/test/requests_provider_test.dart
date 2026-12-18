import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/utils/paged_notifier.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('PagedNotifier', () {
    test('refresh loads the first page and tracks hasMore', () async {
      final notifier = PagedNotifier<int>(fetchPage: (page, limit) async {
        return (items: [1, 2, 3], total: 5);
      });
      await notifier.refresh();
      expect(notifier.state.items, [1, 2, 3]);
      expect(notifier.state.page, 1);
      expect(notifier.state.total, 5);
      expect(notifier.state.hasMore, isTrue);
      expect(notifier.state.error, isFalse);
    });

    test('loadMore appends the next page and stops at total', () async {
      final pages = {
        1: [1, 2],
        2: [3, 4]
      };
      final notifier = PagedNotifier<int>(fetchPage: (page, limit) async {
        return (items: pages[page] ?? <int>[], total: 4);
      });
      await notifier.refresh();
      await notifier.loadMore();
      expect(notifier.state.items, [1, 2, 3, 4]);
      expect(notifier.state.hasMore, isFalse);
      final before = notifier.state;
      await notifier.loadMore();
      expect(notifier.state.items, before.items);
    });

    test('refresh failure without cache sets the error flag', () async {
      final notifier = PagedNotifier<int>(fetchPage: (page, limit) async {
        throw Exception('boom');
      });
      await notifier.refresh();
      expect(notifier.state.error, isTrue);
      expect(notifier.state.items, isEmpty);
      expect(notifier.state.loading, isFalse);
    });

    test('loadMore failure keeps existing items', () async {
      var fail = false;
      final notifier = PagedNotifier<int>(fetchPage: (page, limit) async {
        if (fail) throw Exception('boom');
        return (items: [1], total: 3);
      });
      await notifier.refresh();
      fail = true;
      await notifier.loadMore();
      expect(notifier.state.items, [1]);
      expect(notifier.state.loadingMore, isFalse);
    });

    test('works inside a ProviderContainer', () async {
      final container = ProviderContainer();
      addTearDown(container.dispose);
      final notifier = PagedNotifier<String>(fetchPage: (page, limit) async {
        return (items: ['a'], total: 1);
      });
      await notifier.refresh();
      expect(notifier.state.items.first, 'a');
      final state =
          container.read(Provider<PagedState<String>>((ref) => notifier.state));
      expect(state.items, ['a']);
    });
  });
}
