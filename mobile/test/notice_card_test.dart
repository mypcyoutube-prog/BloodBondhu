import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/l10n/app_localizations.dart';
import 'package:bloodbd/core/theme/colors.dart';
import 'package:bloodbd/features/notices/data/notice_models.dart';
import 'package:bloodbd/features/notices/presentation/notice_card.dart';

Notice _notice({String type = 'general', bool pinned = false}) {
  return Notice(
    id: 7,
    title: 'নোটিশ শিরোনাম',
    body: 'নোটিশের বিস্তারিত লেখা যা দুই লাইনে প্রিভিউ দেখাবে।',
    type: type,
    scopeLevel: 'upazila',
    isPinned: pinned,
    startsAt: DateTime(2026, 12, 15),
  );
}

Widget _wrap(Widget child) {
  return MaterialApp(
    localizationsDelegates: const [
      AppLocalizations.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    locale: const Locale('en'),
    home: Scaffold(body: child),
  );
}

void main() {
  testWidgets('urgent notice uses the primary-soft background and red border',
      (tester) async {
    await tester.pumpWidget(_wrap(NoticeCard(notice: _notice(type: 'urgent'))));

    final container = tester
        .widgetList<Container>(
          find.descendant(
            of: find.byType(NoticeCard),
            matching: find.byType(Container),
          ),
        )
        .first;
    final decoration = container.decoration as BoxDecoration;
    expect(decoration.color, AppColors.primarySoft);
    expect((decoration.border as Border).top.color, AppColors.danger);
  });

  testWidgets('safety notice shows an orange chip, general shows plain border',
      (tester) async {
    await tester.pumpWidget(_wrap(NoticeCard(notice: _notice(type: 'safety'))));
    expect(find.text('Safety'), findsOneWidget);

    await tester
        .pumpWidget(_wrap(NoticeCard(notice: _notice(type: 'general'))));
    final container = tester
        .widgetList<Container>(
          find.descendant(
            of: find.byType(NoticeCard),
            matching: find.byType(Container),
          ),
        )
        .first;
    final decoration = container.decoration as BoxDecoration;
    expect(decoration.color, isNot(AppColors.primarySoft));
    expect((decoration.border as Border).top.color, AppColors.border);
  });

  testWidgets('pinned notice shows the pin icon and tap fires callback',
      (tester) async {
    var tapped = false;
    await tester.pumpWidget(_wrap(NoticeCard(
      notice: _notice(pinned: true),
      onTap: () => tapped = true,
    )));

    expect(find.byIcon(Icons.push_pin), findsOneWidget);
    await tester.tap(find.byType(NoticeCard));
    expect(tapped, isTrue);
  });
}
