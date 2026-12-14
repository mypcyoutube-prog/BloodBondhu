import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/storage/providers.dart';
import '../../../core/widgets/primary_button.dart';

class LanguageScreen extends ConsumerStatefulWidget {
  const LanguageScreen({super.key});

  @override
  ConsumerState<LanguageScreen> createState() => _LanguageScreenState();
}

class _LanguageScreenState extends ConsumerState<LanguageScreen> {
  String? _selected;

  void _confirm() {
    if (_selected == null) return;
    ref.read(prefsProvider).setLanguage(_selected!);
    ref.read(localeIsBanglaProvider.notifier).state = _selected == 'bn';
    context.go('/intro');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              const Spacer(),
              Text(l.languageSelectTitle,
                  style: Theme.of(context).textTheme.headlineSmall,
                  textAlign: TextAlign.center),
              const SizedBox(height: 8),
              Text(l.languageSelectSubtitle,
                  style: Theme.of(context).textTheme.bodyMedium),
              const SizedBox(height: 32),
              _languageCard(context, 'bn', l.bangla),
              const SizedBox(height: 12),
              _languageCard(context, 'en', l.english),
              const Spacer(),
              SizedBox(
                width: double.infinity,
                child: PrimaryButton(
                  label: l.continueText,
                  onPressed: _selected == null ? null : _confirm,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _languageCard(BuildContext context, String code, String label) {
    final selected = _selected == code;
    return Card(
      child: ListTile(
        onTap: () => setState(() => _selected = code),
        title: Text(label, style: Theme.of(context).textTheme.titleMedium),
        trailing: selected
            ? const Icon(Icons.check_circle)
            : const Icon(Icons.radio_button_unchecked),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: selected
              ? BorderSide(color: Theme.of(context).colorScheme.primary)
              : BorderSide.none,
        ),
      ),
    );
  }
}

class IntroScreen extends ConsumerStatefulWidget {
  const IntroScreen({super.key});

  @override
  ConsumerState<IntroScreen> createState() => _IntroScreenState();
}

class _IntroScreenState extends ConsumerState<IntroScreen> {
  final _controller = PageController();
  int _page = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final pages = [
      (l.introTitle1, l.introBody1),
      (l.introTitle2, l.introBody2),
      (l.introTitle3, l.introBody3),
    ];
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Align(
              alignment: Alignment.topRight,
              child: TextButton(
                onPressed: () {
                  ref.read(prefsProvider).setIntroSeen(true);
                  context.go('/login');
                },
                child: Text(l.skip),
              ),
            ),
            Expanded(
              child: PageView(
                controller: _controller,
                onPageChanged: (i) => setState(() => _page = i),
                children: [
                  for (final p in pages)
                    Padding(
                      padding: const EdgeInsets.all(32),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const FlutterLogo(size: 96),
                          const SizedBox(height: 24),
                          Text(p.$1,
                              style: Theme.of(context).textTheme.headlineSmall,
                              textAlign: TextAlign.center),
                          const SizedBox(height: 12),
                          Text(p.$2,
                              style: Theme.of(context).textTheme.bodyLarge,
                              textAlign: TextAlign.center),
                        ],
                      ),
                    ),
                ],
              ),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var i = 0; i < pages.length; i++)
                  Container(
                    width: 8,
                    height: 8,
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: i == _page
                          ? Theme.of(context).colorScheme.primary
                          : Theme.of(context).dividerColor,
                    ),
                  ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.all(24),
              child: SizedBox(
                width: double.infinity,
                child: PrimaryButton(
                  label: _page == pages.length - 1 ? l.getStarted : l.next,
                  onPressed: () {
                    if (_page == pages.length - 1) {
                      ref.read(prefsProvider).setIntroSeen(true);
                      context.go('/login');
                    } else {
                      _controller.nextPage(
                          duration: const Duration(milliseconds: 250),
                          curve: Curves.easeOut);
                    }
                  },
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
