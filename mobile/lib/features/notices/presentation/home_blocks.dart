import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/state_views.dart';
import '../data/notice_models.dart';
import 'notice_card.dart';
import 'notices_providers.dart';
import 'notices_screen.dart' show dateLabel;

Future<void> _safeLaunch(BuildContext context, Uri url) async {
  final l = AppLocalizations.of(context)!;
  try {
    if (await canLaunchUrl(url)) {
      await launchUrl(url, mode: LaunchMode.externalApplication);
    } else {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l.launchFailed)),
        );
      }
    }
  } catch (_) {
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.launchFailed)),
      );
    }
  }
}

Widget _blockHeader(BuildContext context, String title, VoidCallback? onSeeAll,
    [String? seeAllLabel]) {
  final l = AppLocalizations.of(context)!;
  return Padding(
    padding: const EdgeInsets.fromLTRB(16, 0, 8, 8),
    child: Row(
      children: [
        Expanded(
          child: Text(
            title,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
        ),
        if (onSeeAll != null)
          TextButton(
            onPressed: onSeeAll,
            child: Text(seeAllLabel ?? l.homeSeeAll),
          ),
      ],
    ),
  );
}

/* ---------------------------- notice board block --------------------------- */

class HomeNoticesBlock extends ConsumerStatefulWidget {
  const HomeNoticesBlock({super.key});

  @override
  ConsumerState<HomeNoticesBlock> createState() => _HomeNoticesBlockState();
}

class _HomeNoticesBlockState extends ConsumerState<HomeNoticesBlock> {
  Timer? _timer;
  int _index = 0;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _startRotation(int count) {
    _timer?.cancel();
    if (count < 2) return;
    _timer = Timer.periodic(_barRotateDuration, (_) {
      if (!mounted) return;
      setState(() => _index = (_index + 1) % count);
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final async = ref.watch(homeNoticesProvider);
    final unread = ref.watch(unreadNoticesProvider).value ?? 0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _blockHeader(
            context, l.noticeBoardTitle, () => context.push('/notices')),
        async.when(
          loading: () => const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: ShimmerLoader(height: 96, count: 1),
          ),
          error: (_, __) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: ErrorState(
              message: l.errorNetwork,
              onRetry: () => ref.invalidate(homeNoticesProvider),
            ),
          ),
          data: (data) {
            if (data.items.isEmpty) {
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    border: Border.all(color: AppColors.border),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    l.noticesEmpty,
                    style: const TextStyle(color: AppColors.textSecondary),
                  ),
                ),
              );
            }
            final items = data.items;
            WidgetsBinding.instance
                .addPostFrameCallback((_) => _startRotation(items.length));
            final notice = items[_index % items.length];
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Column(
                children: [
                  AnimatedSwitcher(
                    duration: _barSlideDuration,
                    transitionBuilder: (child, animation) {
                      final slide = Tween<Offset>(
                        begin: const Offset(1, 0),
                        end: Offset.zero,
                      ).animate(animation);
                      return SlideTransition(position: slide, child: child);
                    },
                    child: NoticeCard(
                      key: ValueKey(notice.id),
                      notice: notice,
                      showUnreadDot: unread > 0,
                      onTap: () => context.push('/notices/${notice.id}'),
                    ),
                  ),
                  if (items.length > 1)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          for (var i = 0; i < items.length; i++)
                            Container(
                              width: 6,
                              height: 6,
                              margin: const EdgeInsets.symmetric(horizontal: 3),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: i == _index % items.length
                                    ? AppColors.primary
                                    : AppColors.border,
                              ),
                            ),
                        ],
                      ),
                    ),
                ],
              ),
            );
          },
        ),
      ],
    );
  }
}

/* ------------------------- nearby hospitals block -------------------------- */

class HomeHospitalsBlock extends ConsumerWidget {
  const HomeHospitalsBlock({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final async = ref.watch(homeHospitalsProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _blockHeader(
            context, l.hospitalsNearbyTitle, () => context.push('/hospitals')),
        async.when(
          loading: () => const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: ShimmerLoader(height: 72, count: 2),
          ),
          error: (_, __) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: ErrorState(
              message: l.errorNetwork,
              onRetry: () => ref.invalidate(homeHospitalsProvider),
            ),
          ),
          data: (data) {
            if (data.items.isEmpty) {
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: EmptyState(
                    message: l.hospitalsEmpty,
                    icon: Icons.local_hospital_outlined),
              );
            }
            return Column(
              children: [
                for (final hospital in data.items)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    child: _HospitalCard(hospital: hospital),
                  ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class _HospitalCard extends StatelessWidget {
  const _HospitalCard({required this.hospital});

  final HospitalSummary hospital;

  String _typeLabel(AppLocalizations l) {
    switch (hospital.type) {
      case 'blood_bank':
        return l.hospitalTypeBloodBank;
      case 'clinic':
        return l.hospitalTypeClinic;
      default:
        return l.hospitalTypeHospital;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final name = hospital.nameBn.isNotEmpty ? hospital.nameBn : hospital.nameEn;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(Icons.local_hospital_outlined, color: AppColors.primary),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, maxLines: 1, overflow: TextOverflow.ellipsis),
                const SizedBox(height: 2),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppColors.info.withOpacity(0.10),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    _typeLabel(l),
                    style: const TextStyle(fontSize: 11, color: AppColors.info),
                  ),
                ),
                if (hospital.address?.isNotEmpty == true)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      hospital.address!,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Column(
            children: [
              TextButton.icon(
                icon: const Icon(Icons.call, size: 16),
                label: Text(l.call),
                onPressed: hospital.phone?.isNotEmpty == true
                    ? () =>
                        _safeLaunch(context, Uri.parse('tel:${hospital.phone}'))
                    : null,
              ),
              if (hospital.mapLink?.isNotEmpty == true)
                TextButton.icon(
                  icon: const Icon(Icons.map_outlined, size: 16),
                  label: Text(l.map),
                  onPressed: () => _safeLaunch(
                    context,
                    Uri.parse(hospital.mapLink!),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/* --------------------------- upcoming events block ------------------------- */

class HomeEventsBlock extends ConsumerWidget {
  const HomeEventsBlock({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final async = ref.watch(homeEventsProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _blockHeader(
            context, l.eventsUpcomingTitle, () => context.push('/events')),
        async.when(
          loading: () => const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: ShimmerLoader(height: 96, count: 2),
          ),
          error: (_, __) => Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: ErrorState(
              message: l.errorNetwork,
              onRetry: () => ref.invalidate(homeEventsProvider),
            ),
          ),
          data: (data) {
            if (data.items.isEmpty) {
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child:
                    EmptyState(message: l.eventsEmpty, icon: Icons.event_busy),
              );
            }
            return SizedBox(
              height: 108,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: data.items.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (context, index) {
                  final event = data.items[index];
                  return _EventCard(event: event);
                },
              ),
            );
          },
        ),
      ],
    );
  }
}

class _EventCard extends StatelessWidget {
  const _EventCard({required this.event});

  final EventSummary event;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final start = event.startsAt;
    return Container(
      width: 220,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        border: Border.all(color: AppColors.border),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            padding: const EdgeInsets.symmetric(vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.primarySoft,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Column(
              children: [
                Text(
                  start == null ? '—' : '${start.toLocal().day}',
                  style: const TextStyle(
                      fontWeight: FontWeight.bold, color: AppColors.primary),
                ),
                Text(
                  start == null
                      ? ''
                      : dateLabel(start, bangla: l.localeName == 'bn')
                              .split(' ')
                              .elementAtOrNull(1) ??
                          '',
                  style:
                      const TextStyle(fontSize: 11, color: AppColors.primary),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  event.titleBn,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                      fontWeight: FontWeight.w600, fontSize: 13),
                ),
                const SizedBox(height: 2),
                Text(
                  event.venue ?? '',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                      fontSize: 11, color: AppColors.textSecondary),
                ),
                const Spacer(),
                Text(
                  l.details,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppColors.primary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/* ------------------- top banner + ticker (display modes) ------------------- */

const _barRotateDuration = Duration(seconds: 5);
const _barSlideDuration = Duration(milliseconds: 600);

class NoticeBannerBar extends ConsumerStatefulWidget {
  const NoticeBannerBar({super.key});

  @override
  ConsumerState<NoticeBannerBar> createState() => _NoticeBannerBarState();
}

class _NoticeBannerBarState extends ConsumerState<NoticeBannerBar> {
  Timer? _timer;
  int _index = 0;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _startRotation(int count) {
    _timer?.cancel();
    if (count < 2) return;
    _timer = Timer.periodic(_barRotateDuration, (_) {
      if (!mounted) return;
      setState(() => _index = (_index + 1) % count);
    });
  }

  @override
  Widget build(BuildContext context) {
    final bars = ref.watch(homeBarsProvider);
    return bars.when(
      loading: () => const Padding(
        padding: EdgeInsets.symmetric(horizontal: 16),
        child: SizedBox(
          height: 48,
          child: ClipRRect(
            borderRadius: BorderRadius.all(Radius.circular(12)),
            child: LinearProgressIndicator(minHeight: 48),
          ),
        ),
      ),
      error: (_, __) => const SizedBox.shrink(),
      data: (state) {
        final banners = state.banners;
        if (banners.isEmpty) return const SizedBox.shrink();
        WidgetsBinding.instance
            .addPostFrameCallback((_) => _startRotation(banners.length));
        final notice = banners[_index % banners.length];
        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: AnimatedSwitcher(
            duration: _barSlideDuration,
            transitionBuilder: (child, animation) {
              final slide =
                  Tween<Offset>(begin: const Offset(1, 0), end: Offset.zero)
                      .animate(animation);
              return SlideTransition(position: slide, child: child);
            },
            child: _BannerCard(
              key: ValueKey(notice.id),
              title: notice.title,
              onTap: () => context.push('/notices/${notice.id}'),
            ),
          ),
        );
      },
    );
  }
}

class _BannerCard extends StatelessWidget {
  const _BannerCard({super.key, required this.title, required this.onTap});

  final String title;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: const BorderRadius.all(Radius.circular(12)),
      child: Container(
        height: 48,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          color: AppColors.primarySoft,
          borderRadius: const BorderRadius.all(Radius.circular(12)),
          border: Border.all(color: AppColors.primary.withOpacity(0.25)),
        ),
        child: Row(
          children: [
            const Icon(Icons.campaign, size: 20, color: AppColors.primary),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style:
                    const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class NoticeTickerLine extends ConsumerWidget {
  const NoticeTickerLine({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final bars = ref.watch(homeBarsProvider);
    return bars.when(
      loading: () => const SizedBox.shrink(),
      error: (_, __) => const SizedBox.shrink(),
      data: (state) {
        final tickers = state.tickers;
        if (tickers.isEmpty) return const SizedBox.shrink();
        final text = tickers.map((n) => n.title).join('   •   ');
        return Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: ClipRRect(
            borderRadius: const BorderRadius.all(Radius.circular(12)),
            child: SizedBox(
              height: 40,
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    color: AppColors.primary,
                    alignment: Alignment.center,
                    child: Text(
                      AppLocalizations.of(context)!.noticeTickerLabel,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  Expanded(child: _MarqueeText(text: text)),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _MarqueeText extends StatefulWidget {
  const _MarqueeText({required this.text});

  final String text;

  @override
  State<_MarqueeText> createState() => _MarqueeTextState();
}

class _MarqueeTextState extends State<_MarqueeText>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller =
        AnimationController(vsync: this, duration: const Duration(seconds: 25))
          ..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        return Align(
          alignment: Alignment.centerLeft,
          child: FractionalTranslation(
            translation: Offset(1 - 2 * _controller.value, 0),
            child: OverflowBox(
              maxWidth: double.infinity,
              alignment: Alignment.centerLeft,
              child: Text(
                widget.text,
                maxLines: 1,
                style: const TextStyle(fontSize: 13),
              ),
            ),
          ),
        );
      },
    );
  }
}
