import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(l.aboutTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(l.aboutBody, style: theme.textTheme.bodyMedium),
                  const SizedBox(height: 12),
                  ListTile(
                    leading: const Icon(Icons.email_outlined),
                    title: const Text('support@bloodbd.example'),
                    onTap: () =>
                        launchUrl(Uri.parse('mailto:support@bloodbd.example')),
                  ),
                  ListTile(
                    leading: const Icon(Icons.public),
                    title: const Text('BloodBD — Facebook'),
                    onTap: () => launchUrl(Uri.parse('https://facebook.com/')),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Text(l.aboutRights,
              textAlign: TextAlign.center,
              style: theme.textTheme.bodySmall
                  ?.copyWith(color: theme.colorScheme.outline)),
        ],
      ),
    );
  }
}
