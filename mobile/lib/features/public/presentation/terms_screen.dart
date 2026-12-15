import 'package:flutter/material.dart';

import '../../../core/l10n/app_localizations.dart';

class TermsScreen extends StatelessWidget {
  const TermsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.termsTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(l.termsIntro, style: theme.textTheme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.termsMisuse, style: theme.textTheme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.termsFree, style: theme.textTheme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.termsAccount, style: theme.textTheme.bodyMedium),
          const SizedBox(height: 12),
          Text(l.termsModeration, style: theme.textTheme.bodyMedium),
        ],
      ),
    );
  }
}
