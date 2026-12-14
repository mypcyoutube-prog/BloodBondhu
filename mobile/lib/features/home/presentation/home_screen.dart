import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/storage/providers.dart';
import '../../session/session_controller.dart';

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final dark = ref.watch(darkModeProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l.homeTitle)),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.favorite, size: 64),
              const SizedBox(height: 16),
              Text(l.homePlaceholder,
                  style: Theme.of(context).textTheme.bodyLarge,
                  textAlign: TextAlign.center),
              const SizedBox(height: 24),
              SwitchListTile(
                title: Text(l.darkMode),
                value: dark,
                onChanged: (v) {
                  ref.read(darkModeProvider.notifier).state = v;
                  ref.read(prefsProvider).setDarkMode(v);
                },
              ),
              TextButton(
                onPressed: () => ref.read(sessionProvider.notifier).logout(),
                child: Text(l.logout),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
