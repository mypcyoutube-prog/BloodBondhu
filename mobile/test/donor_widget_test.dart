import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:bloodbd/core/l10n/app_localizations.dart';
import 'package:bloodbd/core/widgets/blood_group_badge.dart';
import 'package:bloodbd/features/donors/data/donor_models.dart';

Widget _l10nWrap(Widget child) {
  return MaterialApp(
    localizationsDelegates: const [
      AppLocalizations.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    locale: const Locale('bn'),
    home: child,
  );
}

void main() {
  test('blood group badge hero tags are unique per entity', () {
    expect(
      BloodGroupBadge.tag('donor', 5),
      isNot(BloodGroupBadge.tag('donor', 6)),
    );
    expect(
      BloodGroupBadge.tag('donor', 5),
      isNot(BloodGroupBadge.tag('request', 5)),
    );
  });

  testWidgets('blood group badge renders the group and urgent icon',
      (tester) async {
    await tester.pumpWidget(_l10nWrap(
      const Directionality(
        textDirection: TextDirection.ltr,
        child: Scaffold(
          body: Center(child: BloodGroupBadge(group: 'O-', urgent: true)),
        ),
      ),
    ));
    expect(find.text('O-'), findsOneWidget);
    expect(find.byIcon(Icons.emergency), findsOneWidget);
  });

  test('donor list model never exposes a phone number', () {
    final donor = DonorSummary.fromJson(const {
      'id': 1,
      'name': 'ডোনার',
      'blood_group': 'O+',
      'is_verified': 1,
      'phone': '01712345678',
      'last_active_label': '২ দিন আগে',
      'badge_count': 0,
      'area': {
        'district_bn': 'রাজশাহী',
        'district_en': 'Rajshahi',
        'upazila_bn': 'পবা',
        'upazila_en': 'Paba',
      },
    });
    final rendered = <String>[
      donor.name,
      donor.bloodGroup,
      donor.area.districtBn,
      donor.area.upazilaBn,
    ];
    for (final text in rendered) {
      expect(
        text.contains('+880') || text.contains('017'),
        isFalse,
        reason: 'donor card must not render phone numbers',
      );
    }
  });
}
