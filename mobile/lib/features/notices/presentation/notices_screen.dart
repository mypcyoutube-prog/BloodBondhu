import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/widgets/offline_banner.dart';
import '../../../core/widgets/state_views.dart';
import '../../../features/session/session_controller.dart';
import '../data/notice_models.dart';
import '../data/notice_repository.dart';
import 'notice_card.dart';
import 'notices_providers.dart';

/// Full notice list: pull-to-refresh, filter chips, infinite scroll.
class NoticesScreen extends ConsumerStatefulWidget {
  const NoticesScreen({super.key});

  @override
  ConsumerState<NoticesScreen> createState() => _NoticesScreenState();
}

class _NoticesScreenState extends ConsumerState<NoticesScreen> {
  String? _type;
  final _scrollController = ScrollController();

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final state = ref.watch(noticesProvider(NoticesFilter(type: _type)));
    final notifier =
        ref.read(noticesProvider(NoticesFilter(type: _type)).notifier);

    return Scaffold(
      appBar: AppBar(title: Text(l.noticesTitle)),
      body: Column(
        children: [
          if (state.fromCache) const OfflineBanner(),
          SizedBox(
            height: 44,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              children: [
                for (final entry in <String?, String>{
                  null: l.all,
                  'urgent': l.noticeTypeUrgent,
                  'event': l.noticeTypeEvent,
                  'safety': l.noticeTypeSafety,
                }.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilterChip(
                      label: Text(entry.value),
                      selected: _type == entry.key,
                      onSelected: (_) => setState(() => _type = entry.key),
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => notifier.refresh(),
              child: state.loading && state.items.isEmpty
                  ? ListView(
                      controller: _scrollController,
                      children: const [ShimmerLoader(height: 96, count: 5)],
                    )
                  : state.error && state.items.isEmpty
                      ? ListView(
                          controller: _scrollController,
                          children: [
                            SizedBox(
                              height: MediaQuery.of(context).size.height * 0.6,
                              child: ErrorState(
                                message: l.errorNetwork,
                                onRetry: notifier.refresh,
                              ),
                            ),
                          ],
                        )
                      : state.items.isEmpty
                          ? ListView(
                              controller: _scrollController,
                              children: [
                                SizedBox(
                                  height:
                                      MediaQuery.of(context).size.height * 0.6,
                                  child: EmptyState(
                                    message: l.noticesEmpty,
                                    icon: Icons.campaign_outlined,
                                  ),
                                ),
                              ],
                            )
                          : NotificationListener<ScrollEndNotification>(
                              onNotification: (n) {
                                if (n.metrics.extentAfter < 200) {
                                  notifier.loadMore();
                                }
                                return false;
                              },
                              child: ListView.separated(
                                controller: _scrollController,
                                padding: const EdgeInsets.all(12),
                                itemCount: state.items.length +
                                    (state.loadingMore ? 1 : 0),
                                separatorBuilder: (_, __) =>
                                    const SizedBox(height: 8),
                                itemBuilder: (context, index) {
                                  if (index >= state.items.length) {
                                    return const Padding(
                                      padding: EdgeInsets.all(12),
                                      child: Center(
                                        child: SizedBox(
                                          width: 24,
                                          height: 24,
                                          child: CircularProgressIndicator(
                                              strokeWidth: 2),
                                        ),
                                      ),
                                    );
                                  }
                                  final notice = state.items[index];
                                  return NoticeCard(
                                    notice: notice,
                                    onTap: () =>
                                        context.push('/notices/${notice.id}'),
                                  );
                                },
                              ),
                            ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Detail screen: full text, image, scope label and share.
class NoticeDetailScreen extends ConsumerStatefulWidget {
  const NoticeDetailScreen({super.key, required this.noticeId});

  final int noticeId;

  @override
  ConsumerState<NoticeDetailScreen> createState() => _NoticeDetailScreenState();
}

class _NoticeDetailScreenState extends ConsumerState<NoticeDetailScreen> {
  late Future<Notice> _future;
  bool _readMarked = false;

  @override
  void initState() {
    super.initState();
    _future = ref.read(noticeRepositoryProvider).detail(widget.noticeId);
  }

  void _reload() {
    setState(() {
      _future = ref.read(noticeRepositoryProvider).detail(widget.noticeId);
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(title: Text(l.noticesTitle)),
      body: FutureBuilder<Notice>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const ShimmerLoader(height: 160, count: 3);
          }
          if (snap.hasError || !snap.hasData) {
            final guest = !ref.read(sessionProvider).isAuthenticated;
            return ErrorState(
              message: l.errorNetwork,
              onRetry: _reload,
              actionLabel: l.openFromList,
              onAction: () => context.pushReplacement('/notices'),
              extraMessage: guest ? l.noticeDetailLoginHint : null,
            );
          }
          final notice = snap.data!;
          if (!_readMarked) {
            _readMarked = true;
            ref
                .read(noticeRepositoryProvider)
                .markRead(notice.id)
                .then((_) {}, onError: (_) {});
          }
          final date = notice.startsAt ?? notice.createdAt;
          final (icon, color) = NoticeCard.metaFor(notice.type);
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (notice.imageUrl != null && notice.imageUrl!.isNotEmpty) ...[
                ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: Image.network(
                    notice.imageUrl!,
                    fit: BoxFit.cover,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  ),
                ),
                const SizedBox(height: 12),
              ],
              Row(
                children: [
                  Icon(icon, size: 16, color: color),
                  const SizedBox(width: 6),
                  Text(
                    scopeLabel(notice, l),
                    style: const TextStyle(
                        fontSize: 12, color: AppColors.textSecondary),
                  ),
                  const Spacer(),
                  if (date != null)
                    Text(
                      dateLabel(date, bangla: l.localeName == 'bn'),
                      style: const TextStyle(
                          fontSize: 12, color: AppColors.textSecondary),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                notice.title,
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.bold,
                  color: AppColors.textPrimary,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                notice.body,
                style: const TextStyle(
                    fontSize: 15, height: 1.5, color: AppColors.textPrimary),
              ),
              const SizedBox(height: 24),
              OutlinedButton.icon(
                icon: const Icon(Icons.share),
                label: Text(l.share),
                onPressed: () =>
                    Share.share('${notice.title}\n\n${notice.body}'),
              ),
            ],
          );
        },
      ),
    );
  }
}

String scopeLabel(Notice notice, AppLocalizations l) {
  switch (notice.scopeLevel) {
    case 'national':
      return l.noticeScopeNational;
    case 'district':
      return l.noticeScopeDistrict;
    case 'upazila':
      return l.noticeScopeUpazila;
    case 'union':
      return l.noticeScopeUnion;
    default:
      return notice.scopeLevel;
  }
}

const _monthsBn = [
  'জানু',
  'ফেব',
  'মার্চ',
  'এপ্রি',
  'মে',
  'জুন',
  'জুলা',
  'আগ',
  'সেপ',
  'অক্টো',
  'নভে',
  'ডিসে'
];

const _monthsEn = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

String dateLabel(DateTime date, {bool bangla = false}) {
  final local = date.toLocal();
  final months = bangla ? _monthsBn : _monthsEn;
  return '${local.day} ${months[local.month - 1]} ${local.year}';
}
