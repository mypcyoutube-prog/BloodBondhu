import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:bloodbd/core/widgets/blood_group_selector.dart';

void main() {
  Widget host({String? selected, ValueChanged<String>? onSelected}) {
    return MaterialApp(
      home: Scaffold(
        body: BloodGroupSelector(
          selected: selected,
          onSelected: onSelected ?? (_) {},
        ),
      ),
    );
  }

  testWidgets('renders exactly 8 blood group chips', (tester) async {
    await tester.pumpWidget(host());
    expect(find.byType(ChoiceChip), findsNWidgets(8));
    for (final g in bloodGroups) {
      expect(find.text(g), findsOneWidget);
    }
  });

  testWidgets('tapping a chip selects it and fires the callback',
      (tester) async {
    String? picked;
    await tester.pumpWidget(host(onSelected: (g) => picked = g));

    await tester.tap(find.text('O-'));
    await tester.pump();
    expect(picked, 'O-');
  });

  testWidgets('marks the given group as selected', (tester) async {
    await tester.pumpWidget(host(selected: 'B+'));
    final chip = tester.widget<ChoiceChip>(
      find.ancestor(of: find.text('B+'), matching: find.byType(ChoiceChip)),
    );
    expect(chip.selected, isTrue);
  });
}
