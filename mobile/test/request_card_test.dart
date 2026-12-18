import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/l10n/app_localizations.dart';
import 'package:bloodbd/features/requests/data/request_models.dart';
import 'package:bloodbd/features/requests/presentation/request_card.dart';

BloodRequest _request({bool isMine = false, bool isUrgent = false}) {
  final now = DateTime.now();
  return BloodRequest(
    id: 1,
    requesterId: isMine ? 7 : 99,
    isMine: isMine,
    patientName: 'Rahim',
    bloodGroup: 'O+',
    bagsNeeded: 2,
    hospitalName: 'Rajshahi Medical',
    area: const RequestArea(districtId: 55, upazilaId: 1),
    note: null,
    isUrgent: isUrgent,
    neededBy: now.add(const Duration(hours: 20)),
    status: 'active',
    createdAt: now,
    hasContact: true,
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
  testWidgets('own request disables the respond button with a reason',
      (tester) async {
    var tapped = false;
    await tester.pumpWidget(_wrap(RequestCard(
      request: _request(isMine: true),
      respondDisabledReason: 'This is your own request',
      onRespond: () => tapped = true,
    )));
    final button = tester.widget<OutlinedButton>(
      find.widgetWithText(OutlinedButton, 'This is your own request'),
    );
    expect(button.onPressed, isNull);
    await tester.tap(find.byType(OutlinedButton).first, warnIfMissed: false);
    expect(tapped, isFalse);
  });

  testWidgets('other requests enable the respond button', (tester) async {
    var tapped = false;
    await tester.pumpWidget(_wrap(RequestCard(
      request: _request(),
      onRespond: () => tapped = true,
    )));
    final button = tester.widget<OutlinedButton>(
      find.widgetWithText(OutlinedButton, 'I will come'),
    );
    expect(button.onPressed, isNotNull);
    await tester.tap(find.byType(OutlinedButton).first);
    expect(tapped, isTrue);
  });

  testWidgets('urgent requests show the urgent label', (tester) async {
    await tester
        .pumpWidget(_wrap(RequestCard(request: _request(isUrgent: true))));
    expect(find.text('Urgent'), findsOneWidget);
  });

  testWidgets('status chip reflects the request status', (tester) async {
    await tester.pumpWidget(_wrap(RequestCard(
      request: BloodRequest(
        id: 2,
        requesterId: 1,
        isMine: false,
        bloodGroup: 'A+',
        bagsNeeded: 1,
        area: const RequestArea(districtId: 55, upazilaId: 1),
        isUrgent: false,
        status: 'fulfilled',
        createdAt: DateTime.now(),
        hasContact: false,
      ),
    )));
    expect(find.text('Fulfilled'), findsOneWidget);
  });
}
