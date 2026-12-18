import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/flag_circle.dart';
import '../../../core/widgets/pressable.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../core/widgets/splash_graphics.dart';

/// Screen 02 — Language Selection (ref 1000807761.png).
///
/// Brand header (logo mark + wordmark + tagline + ECG divider), translate
/// icon + heading + subtext, two language cards (bn preselected with red
/// border + check, en idle with hollow radio), the hands-drop illustration
/// with handwritten slogan and the red-gradient pill CTA.
class LanguageScreen extends ConsumerStatefulWidget {
  const LanguageScreen({super.key});

  @override
  ConsumerState<LanguageScreen> createState() => _LanguageScreenState();
}

class _LanguageScreenState extends ConsumerState<LanguageScreen> {
  String _selected = 'bn';

  void _confirm() {
    ref.read(prefsProvider).setLanguage(_selected);
    ref.read(localeIsBanglaProvider.notifier).state = _selected == 'bn';
    context.go('/intro');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      body: Stack(
        children: [
          const Positioned.fill(
            child: ColoredBox(color: Color(0xFFFDF9F8)),
          ),
          const Positioned(
            left: -18,
            top: 240,
            child: SplashEdgeDrop(size: 72),
          ),
          const Positioned(
            right: -14,
            top: 880,
            child: SplashEdgeDrop(size: 68),
          ),
          const Positioned.fill(child: SplashCornerWave()),
          const Positioned.fill(
            child: SplashCornerWave(mirrorX: true),
          ),
          const Positioned.fill(
            child: SplashCornerWave(mirrorX: true, mirrorY: true),
          ),
          SafeArea(
            child: LayoutBuilder(
              builder: (context, constraints) {
                final compact = constraints.maxHeight < 680;
                return Column(
                  children: [
                    const SizedBox(height: 8),
                    const SplashHeartHandsLogo(size: 84),
                    const SizedBox(height: 8),
                    const Text.rich(
                      TextSpan(
                        text: 'রক্ত',
                        style: TextStyle(
                          color: AppColors.brand,
                          fontSize: 30,
                          fontWeight: FontWeight.w800,
                        ),
                        children: [
                          TextSpan(
                            text: 'বন্ধু',
                            style: TextStyle(color: AppColors.textPrimary),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      l.splashTagline1,
                      style: const TextStyle(
                        color: AppColors.languageSubtitle,
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    const SizedBox(height: 10),
                    const SplashEcgDivider(width: 130, height: 18),
                    const SizedBox(height: compact ? 16 : 30),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 44,
                          height: 44,
                          decoration: const BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [AppColors.brand, AppColors.brandDark],
                            ),
                            borderRadius: BorderRadius.all(
                              Radius.circular(12),
                            ),
                          ),
                          child: const Icon(
                            Icons.g_translate,
                            color: Colors.white,
                            size: 24,
                          ),
                        ),
                        const SizedBox(width: 14),
                        Text(
                          l.languageSelectTitle,
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 26,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 32),
                      child: Text(
                        l.languageSelectSubtitle,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: AppColors.languageSubtitle,
                          fontSize: 15,
                          fontWeight: FontWeight.w500,
                          height: 1.45,
                        ),
                      ),
                    ),
                    const SizedBox(height: 24),
                    _LanguageCard(
                      code: 'bn',
                      title: l.bangla,
                      subtitle: l.langBnSubtitle,
                      selected: _selected == 'bn',
                      onTap: () => setState(() => _selected = 'bn'),
                    ),
                    const SizedBox(height: 14),
                    _LanguageCard(
                      code: 'en',
                      title: l.english,
                      subtitle: l.langEnSubtitle,
                      selected: _selected == 'en',
                      onTap: () => setState(() => _selected = 'en'),
                    ),
                    const Spacer(),
                    Stack(
                      alignment: Alignment.center,
                      children: [
                        Container(
                          width: 320,
                          height: 150,
                          decoration: const BoxDecoration(
                            gradient: RadialGradient(
                              radius: 0.9,
                              colors: [Color(0xFFFEF0F0), Color(0x00FEF0F0)],
                            ),
                          ),
                        ),
                        Image.asset(
                          'assets/onboarding/language_illustration.png',
                          width: 330,
                          fit: BoxFit.contain,
                          errorBuilder: (_, __, ___) =>
                              const SplashHeroIllustration(size: 150),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
                      child: PrimaryButton(
                        label: l.next,
                        icon: Icons.arrow_forward,
                        borderRadius: 28,
                        onPressed: _confirm,
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _LanguageCard extends StatelessWidget {  const _LanguageCard({
    required this.code,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  final String code;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Pressable(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(
            color: selected
                ? AppColors.languageSelectedBg
                : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: selected
                  ? AppColors.brand
                  : AppColors.languageCardBorder,
              width: selected ? 2 : 1,
            ),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF152830).withValues(alpha: 0.05),
                blurRadius: 10,
                offset: const Offset(0, 3),
              ),
            ],
          ),
          child: Row(
            children: [
              FlagCircle(code: code, size: 56),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 19,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        color: AppColors.languageSubtitle,
                        fontSize: 14,
                        fontWeight: FontWeight.w400,
                      ),
                    ),
                  ],
                ),
              ),
              selected
                  ? Container(
                      width: 30,
                      height: 30,
                      decoration: const BoxDecoration(
                        color: AppColors.brand,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.check,
                        color: Colors.white,
                        size: 18,
                      ),
                    )
                  : Container(
                      width: 28,
                      height: 28,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: AppColors.languageDotIdle,
                          width: 2,
                        ),
                      ),
                    ),
            ],
          ),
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
