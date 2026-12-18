import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/l10n/app_localizations.dart';
import 'package:bloodbd/features/notices/data/notice_models.dart';
import 'package:bloodbd/features/notices/presentation/home_blocks.dart';
import 'package:bloodbd/features/notices/presentation/notices_providers.dart';

Notice _notice(
    {required int id, required String title, String display = 'banner'}) {
  return Notice(
    id: id,
    title: title,
    body: 'বিস্তারিত',
    type: 'general',
    scopeLevel: 'national',
    displayMode: display,
  );
}

Widget _wrap(Widget child, [List<Override> overrides = const []]) {
  return ProviderScope(
    overrides: overrides,
    child: MaterialApp(
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      supportedLocales: AppLocalizations.supportedLocales,
      locale: const Locale('en'),
      home: Scaffold(body: child),
    ),
  );
}

void main() {
  test('notice parses display_mode from the API payload', () {
    final notice = Notice.fromJson({
      'id': 3,
      'title': 'ব্যানার নোটিশ',
      'body': 'ব্যানারের বিস্তারিত',
      'type': 'general',
      'scope_level': 'national',
      'is_pinned': 0,
      'display_mode': 'banner',
      'starts_at': '2026-01-01T00:00:00.000Z',
    });
    expect(notice.displayMode, 'banner');

    final fallback = Notice.fromJson({
      'id': 4,
      'title': 't',
      'body': 'b',
      'type': 'general',
      'scope_level': 'district',
    });
    expect(fallback.displayMode, 'none');
  });

  test('notice toJson round-trips display_mode', () {
    const notice = Notice(
      id: 5,
      title: 'ticker',
      body: 'body',
      type: 'urgent',
      scopeLevel: 'district',
      displayMode: 'ticker',
    );
    final json = notice.toJson();
    expect(json['display_mode'], 'ticker');
    expect(Notice.fromJson(json).displayMode, 'ticker');
  });

  testWidgets('banner bar shows the banner notice title', (tester) async {
    await tester.pumpWidget(_wrap(
      const NoticeBannerBar(),
      [
        homeBarsProvider.overrideWith(
          (ref) async => (
            banners: [_notice(id: 1, title: 'ব্যানার নোটিশ এক')],
            tickers: const <Notice>[],
            fromCache: false,
          ),
        ),
      ],
    ));
    await tester.pumpAndSettle();
    expect(find.text('ব্যানার নোটিশ এক'), findsOneWidget);
  });

  testWidgets('ticker line shows the Notice label and scrolling titles',
      (tester) async {
    await tester.pumpWidget(_wrap(
      const NoticeTickerLine(),
      [
        homeBarsProvider.overrideWith(
          (ref) async => (
            banners: const <Notice>[],
            tickers: [_notice(id: 2, title: 'চলমান নোটিশ', display: 'ticker')],
            fromCache: false,
          ),
        ),
      ],
    ));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Notice'), findsOneWidget);
    expect(find.textContaining('চলমান নোটিশ'), findsOneWidget);
  });

  testWidgets('banner and ticker render nothing when the lists are empty',
      (tester) async {
    await tester.pumpWidget(_wrap(
      const Column(
        children: [NoticeBannerBar(), NoticeTickerLine()],
      ),
      [
        homeBarsProvider.overrideWith(
          (ref) async => (
            banners: const <Notice>[],
            tickers: const <Notice>[],
            fromCache: false
          ),
        ),
      ],
    ));
    await tester.pumpAndSettle();
    expect(find.text('Notice'), findsNothing);
  });
}
