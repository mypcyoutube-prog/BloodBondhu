import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/config/app_config_service.dart';
import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/bangla_numerals.dart';
import '../../../core/utils/date_utils.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/blood_drop_logo.dart';
import '../../../core/widgets/state_views.dart';
import '../../../core/widgets/stats_tile.dart';
import '../../auth/data/user_model.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';
import '../../moderation/data/moderation_providers.dart';
import '../../notices/presentation/home_blocks.dart';
import '../../notifications/presentation/notifications_providers.dart';
import '../../profile/data/profile_models.dart';
import '../../profile/data/profile_repository.dart';
import '../../requests/data/request_models.dart';
import '../../requests/data/request_repository.dart';
import '../../requests/presentation/requests_providers.dart';
import '../../session/session_controller.dart';
import '../data/home_data.dart';
import 'home_content_providers.dart';
import 'home_provider.dart';

class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  final _scrollController = ScrollController();
  final _requestsKey = GlobalKey();

  String? _searchGroup;
  int? _searchDistrict;
  bool _showMore = false;

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    final user = ref.watch(sessionProvider).user;
    final isModerator = ref.watch(isModeratorProvider);
    final filter = ref.watch(homeFilterProvider).withArea(
          districtId: user?.districtId,
          upazilaId: user?.upazilaId,
          unionId: user?.unionId,
        );
    final feed = ref.watch(feedProvider(filter));
    final urgent = feed.items.where((r) => r.isUrgent && !r.isMine).toList();
    final mine =
        feed.items.where((r) => r.isMine && r.status == 'active').toList();
    final matching = user == null
        ? const <BloodRequest>[]
        : feed.items
            .where((r) => !r.isMine && r.bloodGroup == user.bloodGroup)
            .toList();

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: () async {
          await ref.read(feedProvider(filter).notifier).refresh();
          await ref.read(publicStatsProvider.future);
        },
        child: ListView(
          controller: _scrollController,
          padding: EdgeInsets.zero,
          children: [
            _header(context, l, ref, user?.name),
            _greetingBanner(context, l, ref, user),
            _bannerCarousel(context, l),
            if (feed.fromCache) _offlineBanner(l),
            if (mine.isNotEmpty) _myRequestCard(context, l, mine.first),
            const NoticeBannerBar(),
            _sectionHeader(context, l.homePlatformStats, null),
            _platformStats(context, l, bangla),
            _sectionHeader(context, l.homeQuickAccess, null),
            _quickAccess(context, l, bangla),
            _featuredSection(context, l),
            _sectionHeader(
                context, l.homeUrgentNear, () => context.push('/requests')),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
              child: Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  l.homeUrgentSubtitle,
                  style: const TextStyle(
                      color: AppColors.textSecondary, fontSize: 12),
                ),
              ),
            ),
            if (feed.loading && feed.items.isEmpty)
              const _SkeletonCard(height: 150)
            else if (feed.error && feed.items.isEmpty)
              ErrorState(
                message: l.errorNetwork,
                onRetry: () =>
                    ref.read(feedProvider(filter).notifier).refresh(),
              )
            else if (urgent.isEmpty)
              _urgentEmpty(context, l)
            else
              _urgentCarousel(context, l, urgent),
            _respondStrip(context, l),
            const SizedBox(height: 8),
            _donateCtaStrip(context, l),
            const SizedBox(height: 16),
            const HomeNoticesBlock(),
            const SizedBox(height: 16),
            const HomeHospitalsBlock(),
            const SizedBox(height: 16),
            const HomeEventsBlock(),
            const SizedBox(height: 16),
            _sectionHeader(
              context,
              user == null ? l.homeRequestsInArea : l.homeMatchGroup,
              null,
            ),
            Container(
              key: _requestsKey,
              child: feed.loading && feed.items.isEmpty
                  ? const _SkeletonCard(height: 220)
                  : feed.error && feed.items.isEmpty
                      ? ErrorState(
                          message: l.errorNetwork,
                          onRetry: () =>
                              ref.read(feedProvider(filter).notifier).refresh(),
                        )
                      : (user == null ? feed.items : matching).isEmpty
                          ? EmptyState(
                              message: user == null
                                  ? l.noRequestsSubtitle
                                  : l.homeNoMatch,
                              icon: Icons.volunteer_activism,
                            )
                          : Column(
                              children: [
                                for (final r
                                    in (user == null ? feed.items : matching)
                                        .take(3))
                                  _matchTile(context, l, r),
                                TextButton(
                                  onPressed: () =>
                                      context.push('/home/my-requests'),
                                  child: Text(l.homeView),
                                ),
                              ],
                            ),
            ),
            const SizedBox(height: 16),
            _impactCard(context, l, bangla, user?.lastDonationDate),
            _compatibilityCard(context, l),
            TextButton(
              onPressed: () => setState(() => _showMore = !_showMore),
              child: Text(_showMore ? l.homeSeeLess : l.homeSeeMore),
            ),
            if (_showMore) ...[
              _quickSearch(context, l, bangla),
              _tipsCarousel(context, l),
              _warningCard(context, l),
              _inviteCard(context, l),
              if (!isModerator) _volunteerCard(context, l),
            ],
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  /// Screen 11 header: white bar with brand wordmark + tagline on the left,
  /// notification bell (red count badge) and avatar (chevron) on the right.
  Widget _header(
      BuildContext context, AppLocalizations l, WidgetRef ref, String? name) {
    final unread = ref.watch(unreadCountProvider);
    return Container(
      color: AppColors.surfaceLight,
      padding: const EdgeInsets.fromLTRB(16, 48, 16, 12),
      child: Row(
        children: [
          const BloodDropLogo(size: 40),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(l.appBrandName, style: const TextStyle(fontSize: 20)),
                Text(
                  l.appTagline,
                  style: const TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 10,
                  ),
                ),
              ],
            ),
          ),
          Stack(
            children: [
              IconButton(
                tooltip: l.tabNotifications,
                icon: const Icon(Icons.notifications_none,
                    color: AppColors.textPrimary, size: 26),
                onPressed: () => context.push('/notifications'),
              ),
              if (unread > 0)
                Positioned(
                  right: 6,
                  top: 6,
                  child: Container(
                    padding: const EdgeInsets.all(3),
                    decoration: const BoxDecoration(
                      color: AppColors.brand,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      '$unread',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(width: 4),
          InkWell(
            onTap: () => context.push('/profile'),
            borderRadius: BorderRadius.circular(24),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 18,
                  backgroundColor: AppColors.primarySoft,
                  child: const Icon(Icons.person,
                      color: AppColors.primary, size: 20),
                ),
                const Icon(Icons.keyboard_arrow_down,
                    color: AppColors.textSecondary),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Screen 11 greeting banner: mint gradient card with the avatar,
  /// welcome title/subtitle and the red script slogan + drop illustration.
  Widget _greetingBanner(BuildContext context, AppLocalizations l,
      WidgetRef ref, UserModel? user) {
    final firstName = (user?.name ?? '').trim().split(' ').first;
    final hour = DateTime.now().hour;
    final greeting = hour < 12
        ? l.homeGreetingMorning
        : hour < 16
            ? l.homeGreetingAfternoon
            : hour < 20
                ? l.homeGreetingEvening
                : l.homeGreetingNight;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.centerLeft,
            end: Alignment.centerRight,
            colors: [AppColors.primarySoft, AppColors.mintSoft],
          ),
          borderRadius: BorderRadius.circular(AppColors.r16),
        ),
        child: Row(
          children: [
            const CircleAvatar(
              radius: 28,
              backgroundColor: AppColors.surfaceLight,
              child:
                  Icon(Icons.person, color: AppColors.primary, size: 30),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    firstName.isEmpty
                        ? greeting
                        : '$greeting, $firstName! 👋',
                    style: const TextStyle(
                      color: AppColors.primaryDark,
                      fontSize: 15,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    l.homeWelcomeSubtitle,
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 11,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: const BoxDecoration(
                    color: AppColors.surfaceLight,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.volunteer_activism,
                      color: AppColors.brand, size: 26),
                ),
                const SizedBox(height: 4),
                Text(
                  l.homeSlogan,
                  style: const TextStyle(
                    color: AppColors.brand,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// Admin-managed campaign banners (Screen 11). Hidden entirely when the
  /// owner has not published any banners or the request fails.
  Widget _bannerCarousel(BuildContext context, AppLocalizations l) {
    final banners = ref.watch(homeBannersProvider);
    return banners.when(
      loading: () => const SizedBox.shrink(),
      error: (_, __) => const SizedBox.shrink(),
      data: (items) {
        final banners = items.isEmpty
            ? [
                HomeBanner(
                  id: 0,
                  titleBn: l.homeBannerTitle,
                  titleEn: l.homeBannerTitle,
                  subtitleBn: l.homeBannerSubtitle,
                  subtitleEn: l.homeBannerSubtitle,
                  ctaLabelBn: l.homeBannerCta,
                  ctaLabelEn: l.homeBannerCta,
                  linkUrl: '/learn',
                ),
              ]
            : items;
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
          child: _BannerSlider(banners: banners),
        );
      },
    );
  }

  /// Owner-pinned verified donors (Screen 11).
  Widget _featuredSection(BuildContext context, AppLocalizations l) {
    final featured = ref.watch(featuredDonorsProvider);
    return featured.when(
      loading: () => const SizedBox.shrink(),
      error: (_, __) => const SizedBox.shrink(),
      data: (items) {
        if (items.isEmpty) return const SizedBox.shrink();
        return Padding(
          padding: const EdgeInsets.fromLTRB(0, 0, 0, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(l.homeFeatured,
                        style: Theme.of(context).textTheme.titleMedium),
                    TextButton(
                      onPressed: () => context.push('/donors'),
                      child: Text(l.homeView),
                    ),
                  ],
                ),
              ),
              SizedBox(
                height: 132,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: items.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 10),
                  itemBuilder: (context, i) =>
                      _featuredCard(context, l, items[i]),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _featuredCard(
      BuildContext context, AppLocalizations l, FeaturedDonor donor) {
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    final area = bangla
        ? (donor.districtBn ?? donor.districtEn ?? '')
        : (donor.districtEn ?? donor.districtBn ?? '');
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: () => context.push('/donors/${donor.id}'),
        child: Container(
          width: 200,
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              CircleAvatar(
                radius: 24,
                backgroundColor: AppColors.primarySoft,
                child: Text(
                  donor.name.isNotEmpty ? donor.name[0] : '?',
                  style: const TextStyle(
                      color: AppColors.primary,
                      fontWeight: FontWeight.bold,
                      fontSize: 18),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            donor.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                                fontWeight: FontWeight.w600, fontSize: 14),
                          ),
                        ),
                        if (donor.verified) ...[
                          const SizedBox(width: 4),
                          const Icon(Icons.verified,
                              color: AppColors.primary, size: 16),
                        ],
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      area.isEmpty ? '—' : area,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              _bloodBadge(donor.bloodGroup, size: 40),
            ],
          ),
        ),
      ),
    );
  }

  Widget _quickSearch(BuildContext context, AppLocalizations l, bool bangla) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.homeQuickSearch,
                  style: Theme.of(context).textTheme.titleSmall),
              const SizedBox(height: 10),
              SizedBox(
                height: 44,
                child: ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    for (final g in allBloodGroups)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: _groupCircle(
                          g,
                          selected: _searchGroup == g,
                          onTap: () => setState(() =>
                              _searchGroup = _searchGroup == g ? null : g),
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _DistrictDropdown(
                      value: _searchDistrict,
                      bangla: bangla,
                      allLabel: l.homeAllDistricts,
                      onChanged: (v) => setState(() => _searchDistrict = v),
                    ),
                  ),
                  const SizedBox(width: 12),
                  FilledButton(
                    style: FilledButton.styleFrom(
                        backgroundColor: AppColors.primary),
                    onPressed: () {
                      final params = <String, String>{
                        if (_searchGroup != null) 'blood_group': _searchGroup!,
                        if (_searchDistrict != null)
                          'district_id': '$_searchDistrict',
                      };
                      context.push(
                          '/donors?${Uri(queryParameters: params).query}');
                    },
                    child: Text(l.homeSearch),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _groupCircle(String g,
      {required bool selected, required VoidCallback onTap}) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        width: 44,
        height: 44,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: selected ? AppColors.primary : AppColors.primarySoft,
          shape: BoxShape.circle,
        ),
        child: Text(
          g,
          style: TextStyle(
            color: selected ? Colors.white : AppColors.primary,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
    );
  }

  Widget _offlineBanner(AppLocalizations l) {
    return Container(
      color: AppColors.warning,
      padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 16),
      child: Text(l.savedOffline, style: const TextStyle(color: Colors.white)),
    );
  }

  Widget _myRequestCard(
      BuildContext context, AppLocalizations l, BloodRequest r) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Card(
        child: ListTile(
          leading: _bloodBadge(r.bloodGroup),
          title: Text(l.homeMyRequest),
          subtitle: Text(r.status),
          trailing: TextButton(
            onPressed: () => context.push('/requests/${r.id}'),
            child: Text(l.homeView),
          ),
        ),
      ),
    );
  }

  Widget _sectionHeader(
      BuildContext context, String title, VoidCallback? onSeeAll) {
    final l = AppLocalizations.of(context)!;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 8, 8),
      child: Row(
        children: [
          Expanded(
            child: Text(title,
                style:
                    const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          ),
          if (onSeeAll != null)
            TextButton(
              onPressed: onSeeAll,
              child: Text(l.viewAll),
            ),
        ],
      ),
    );
  }

  Widget _urgentEmpty(BuildContext context, AppLocalizations l) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              Text(l.homeUrgentEmpty, textAlign: TextAlign.center),
              const SizedBox(height: 8),
              TextButton(
                onPressed: () => context.push('/donors'),
                child: Text(l.homeBecomeDonor),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _urgentCarousel(
      BuildContext context, AppLocalizations l, List<BloodRequest> urgent) {
    return SizedBox(
      height: 170,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        scrollDirection: Axis.horizontal,
        itemCount: urgent.length,
        separatorBuilder: (_, __) => const SizedBox(width: 12),
        itemBuilder: (context, i) {
          final r = urgent[i];
          return Container(
            width: 280,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    _bloodBadge(r.bloodGroup),
                    const SizedBox(width: 8),
                    if (r.isUrgent)
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: AppColors.warning,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          l.urgentLabel,
                          style: const TextStyle(
                              color: Colors.white, fontSize: 11),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  r.hospitalName ?? r.patientName ?? l.homeUrgentNear,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w600),
                ),
                Text('${r.bagsNeeded} ${l.bagsLabel}'),
                const Spacer(),
                SizedBox(
                  width: double.infinity,
                  height: 40,
                  child: FilledButton(
                    style: FilledButton.styleFrom(
                        backgroundColor: AppColors.primary),
                    onPressed: r.isMine ? null : () => _respond(context, r),
                    child: Text(l.iWillCome),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _matchTile(BuildContext context, AppLocalizations l, BloodRequest r) {
    return ListTile(
      leading: _bloodBadge(r.bloodGroup),
      title: Text(r.hospitalName ?? r.patientName ?? l.homeUrgentNear,
          maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text('${r.bagsNeeded} ${l.bagsLabel}',
          maxLines: 1, overflow: TextOverflow.ellipsis),
      trailing: r.isUrgent
          ? Text(l.urgentLabel,
              style: const TextStyle(color: AppColors.warning))
          : null,
      onTap: () => context.push('/requests/${r.id}'),
    );
  }

  Widget _bloodBadge(String group, {double size = 44}) {
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: const BoxDecoration(
        color: AppColors.brand,
        shape: BoxShape.circle,
      ),
      child: Text(
        group,
        style: TextStyle(
          color: Colors.white,
          fontWeight: FontWeight.bold,
          fontSize: size * 0.32,
        ),
      ),
    );
  }

  /// Screen 11 "প্ল্যাটফর্মের পরিসংখ্যান": four tinted cards with colored
  /// icon circles (red drop / green users / blue emergency / purple heart),
  /// Bangla numerals and the green monthly trend line where data exists.
  Widget _platformStats(BuildContext context, AppLocalizations l, bool bangla) {
    final stats = ref.watch(publicStatsProvider);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
      child: stats.when(
        loading: () => const _SkeletonCard(height: 110),
        error: (_, __) => ErrorState(
          message: l.errorNetwork,
          onRetry: () => ref.invalidate(publicStatsProvider),
        ),
        data: (s) {
          final lives = s.fulfilledRequests * 3;
          final cards = [
            _HomeStatCard(
              icon: Icons.water_drop,
              iconBg: AppColors.brandTint,
              iconColor: AppColors.brand,
              value: BanglaNumerals.count(s.donors, bangla),
              label: l.statDonors,
              trend: s.newDonorsThisMonth > 0
                  ? l.statTrendMonth(
                      BanglaNumerals.count(s.newDonorsThisMonth, bangla))
                  : null,
            ),
            _HomeStatCard(
              icon: Icons.volunteer_activism,
              iconBg: AppColors.primarySoft,
              iconColor: AppColors.primary,
              value: BanglaNumerals.count(s.fulfilledRequests, bangla),
              label: l.statFulfilled,
              trend: s.fulfilledRequestsThisMonth > 0
                  ? l.statTrendMonth(BanglaNumerals.count(
                      s.fulfilledRequestsThisMonth, bangla))
                  : null,
            ),
            _HomeStatCard(
              icon: Icons.emergency,
              iconBg: AppColors.blueSoft,
              iconColor: AppColors.info,
              value: BanglaNumerals.count(s.urgentRequests, bangla),
              label: l.statUrgent,
            ),
            _HomeStatCard(
              icon: Icons.favorite,
              iconBg: AppColors.purpleSoft,
              iconColor: AppColors.purple,
              value: BanglaNumerals.count(lives, bangla),
              label: l.statLives,
            ),
          ];
          return Row(
            children: [
              for (var i = 0; i < cards.length; i++) ...[
                if (i > 0) const SizedBox(width: 8),
                Expanded(child: cards[i]),
              ],
            ],
          );
        },
      ),
    );
  }

  /// Screen 11 "দ্রুত অ্যাক্সেস": 2x4 grid of white tiles with color-coded
  /// icon circles and two-line Bangla labels.
  Widget _quickAccess(BuildContext context, AppLocalizations l, bool bangla) {
    final tiles = [
      (Icons.water_drop, AppColors.brand, AppColors.brandTint, l.qaGroupCheck,
          '/learn'),
      (Icons.person_search, AppColors.primary, AppColors.primarySoft,
          l.qaFindDonor, '/donors'),
      (Icons.calendar_month, AppColors.info, AppColors.blueSoft, l.qaCalendar,
          '/events'),
      (Icons.menu_book, AppColors.purple, AppColors.purpleSoft, l.qaGuideline,
          '/learn'),
      (Icons.health_and_safety, AppColors.warning, AppColors.orangeSoft,
          l.qaHealthTips, '/learn'),
      (Icons.emergency, AppColors.brand, AppColors.brandTint, l.qaEmergency,
          '/request-new?urgent=1'),
      (Icons.handshake, AppColors.primary, AppColors.primarySoft,
          l.qaVolunteer, '/volunteer'),
      (Icons.share, AppColors.info, AppColors.blueSoft, l.qaShare, null),
    ];
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
      child: GridView.count(
        crossAxisCount: 4,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        childAspectRatio: 0.82,
        children: [
          for (final (icon, color, tint, label, route) in tiles)
            _QuickAccessTile(
              icon: icon,
              color: color,
              tint: tint,
              label: label,
              onTap: () {
                if (route != null) {
                  context.push(route);
                } else {
                  Share.share(l.homeInviteBody);
                }
              },
            ),
        ],
      ),
    );
  }

  /// Screen 11 mint strip under the urgent list: "রক্তদাতা হিসেবে সাড়া দিন →".
  Widget _respondStrip(BuildContext context, AppLocalizations l) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: InkWell(
        onTap: () => context.push('/requests'),
        borderRadius: BorderRadius.circular(AppColors.r12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          decoration: BoxDecoration(
            color: AppColors.mintSoft,
            borderRadius: BorderRadius.circular(AppColors.r12),
          ),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  l.homeRespondCta,
                  style: const TextStyle(
                    color: AppColors.primaryDark,
                    fontWeight: FontWeight.bold,
                    fontSize: 13,
                  ),
                ),
              ),
              const Icon(Icons.arrow_forward,
                  color: AppColors.primary, size: 18),
            ],
          ),
        ),
      ),
    );
  }

  /// Screen 11 pink CTA strip: donor call-to-action with the red
  /// "এখনই রক্তদান করুন" button.
  Widget _donateCtaStrip(BuildContext context, AppLocalizations l) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.brandTint,
          borderRadius: BorderRadius.circular(AppColors.r16),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l.homeDonateBannerTitle,
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontWeight: FontWeight.bold,
                      fontSize: 15,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    l.homeDonateBannerSubtitle,
                    style: const TextStyle(
                        color: AppColors.textSecondary, fontSize: 11),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.brand,
                foregroundColor: Colors.white,
                minimumSize: const Size(0, 40),
                padding: const EdgeInsets.symmetric(horizontal: 14),
              ),
              onPressed: () => context.push('/request-new'),
              child: Text(l.homeDonateNow,
                  style: const TextStyle(fontSize: 12)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _impactCard(BuildContext context, AppLocalizations l, bool bangla,
      DateTime? lastDonation) {
    final badges = ref.watch(myBadgesProvider);
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.homeMyImpact,
                  style: const TextStyle(
                      fontSize: 18, fontWeight: FontWeight.bold)),
              const SizedBox(height: 12),
              badges.when(
                data: (b) {
                  final next = b.nextBadge;
                  return Column(
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(l.homeTotalDonations),
                          Text('${b.donationCount}',
                              style:
                                  const TextStyle(fontWeight: FontWeight.bold)),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(l.homeLastDonation),
                          Text(
                            lastDonation == null
                                ? l.neverDonated
                                : AppDateUtils.formatDate(lastDonation,
                                    banglaLocale: bangla),
                            style: const TextStyle(fontWeight: FontWeight.bold),
                          ),
                        ],
                      ),
                      if (next != null) ...[
                        const SizedBox(height: 8),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(l.homeNextBadge),
                            Text(
                              '${next.donationsRemaining}',
                              style: const TextStyle(
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.primary),
                            ),
                          ],
                        ),
                      ],
                    ],
                  );
                },
                loading: () => const _SkeletonCard(height: 80),
                error: (_, __) => Text(l.errorGeneric),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _compatibilityCard(BuildContext context, AppLocalizations l) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Card(
        child: ListTile(
          leading: const Icon(Icons.swap_horiz, color: AppColors.primary),
          title: Text(l.homeCompatTitle),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => showModalBottomSheet<void>(
            context: context,
            builder: (_) => SafeArea(
              child: ListView(
                padding: const EdgeInsets.all(16),
                shrinkWrap: true,
                children: [
                  Text(l.homeCompatReceive,
                      style: const TextStyle(fontWeight: FontWeight.bold)),
                  const SizedBox(height: 12),
                  for (final entry in bloodCompatibility.entries)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _bloodBadge(entry.key, size: 36),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(entry.value.join(' · ')),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _tipsCarousel(BuildContext context, AppLocalizations l) {
    final tips = [l.homeTip1, l.homeTip2, l.homeTip3];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionHeader(context, l.homeTipsTitle, null),
        SizedBox(
          height: 110,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: tips.length,
            separatorBuilder: (_, __) => const SizedBox(width: 12),
            itemBuilder: (context, i) => Container(
              width: 260,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.primarySoft,
                borderRadius: BorderRadius.circular(16),
              ),
              child: Text(tips[i]),
            ),
          ),
        ),
      ],
    );
  }

  Widget _warningCard(BuildContext context, AppLocalizations l) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Card(
        color: AppColors.warning.withOpacity(0.08),
        child: ListTile(
          leading: const Icon(Icons.warning_amber, color: AppColors.warning),
          title: Text(l.homeScamTitle),
          subtitle: Text(l.homeScamBody),
        ),
      ),
    );
  }

  Widget _inviteCard(BuildContext context, AppLocalizations l) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Card(
        child: ListTile(
          leading: const Icon(Icons.share, color: AppColors.primary),
          title: Text(l.homeInviteTitle),
          subtitle: Text(l.homeInviteBody, maxLines: 2),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => Share.share(l.homeInviteBody),
        ),
      ),
    );
  }

  Widget _volunteerCard(BuildContext context, AppLocalizations l) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
      child: Card(
        color: AppColors.primarySoft,
        child: ListTile(
          leading:
              const Icon(Icons.volunteer_activism, color: AppColors.primary),
          title: Text(l.homeVolunteerTitle),
          subtitle: Text(l.homeVolunteerBody, maxLines: 2),
          onTap: () => context.push('/volunteer'),
        ),
      ),
    );
  }
}

class _DistrictDropdown extends ConsumerStatefulWidget {
  const _DistrictDropdown({
    required this.value,
    required this.bangla,
    required this.allLabel,
    required this.onChanged,
  });

  final int? value;
  final bool bangla;
  final String allLabel;
  final ValueChanged<int?> onChanged;

  @override
  ConsumerState<_DistrictDropdown> createState() => _DistrictDropdownState();
}

class _DistrictDropdownState extends ConsumerState<_DistrictDropdown> {
  Future<List<District>>? _future;

  @override
  void initState() {
    super.initState();
    _future = ref.read(locationRepositoryProvider).districts();
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<List<District>>(
      future: _future,
      builder: (context, snap) {
        final items = List<District>.of(snap.data ?? const <District>[]);
        items.sort((a, b) => (widget.bangla ? a.nameBn : a.nameEn)
            .compareTo(widget.bangla ? b.nameBn : b.nameEn));
        return DropdownButtonFormField<int>(
          value: widget.value,
          isExpanded: true,
          decoration: const InputDecoration(
            border: OutlineInputBorder(),
            contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          ),
          hint: Text(widget.allLabel),
          items: [
            for (final d in items)
              DropdownMenuItem(
                value: d.id,
                child: Text(widget.bangla ? d.nameBn : d.nameEn),
              ),
          ],
          onChanged: widget.onChanged,
        );
      },
    );
  }
}

class _SkeletonCard extends StatelessWidget {
  const _SkeletonCard({required this.height});

  final double height;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Container(
        height: height,
        decoration: BoxDecoration(
          color: Colors.grey.shade200,
          borderRadius: BorderRadius.circular(16),
        ),
      ),
    );
  }
}

/// Auto-advancing banner slider for admin campaign banners (Screen 11).
class _BannerSlider extends StatefulWidget {
  const _BannerSlider({required this.banners});

  final List<HomeBanner> banners;

  @override
  State<_BannerSlider> createState() => _BannerSliderState();
}

class _BannerSliderState extends State<_BannerSlider> {
  final _controller = PageController();
  int _page = 0;

  @override
  void initState() {
    super.initState();
    _controller.addListener(() {
      final page = _controller.page?.round() ?? 0;
      if (page != _page) setState(() => _page = page);
    });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  String _title(HomeBanner b, bool bangla) => bangla ? b.titleBn : b.titleEn;

  String _subtitle(HomeBanner b, bool bangla) =>
      bangla ? (b.subtitleBn ?? '') : (b.subtitleEn ?? '');

  String _cta(HomeBanner b, bool bangla) =>
      bangla ? (b.ctaLabelBn ?? b.ctaLabelEn ?? '') : (b.ctaLabelEn ?? '');

  /// Text/CTA layer over the gradient (or the admin-uploaded image with a
  /// gradient scrim). Kept as a clean gradient card when no image is set.
  Widget _bannerContent(HomeBanner banner, bool bangla) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(
            _title(banner, bangla),
            style: const TextStyle(
              color: Colors.white,
              fontSize: 18,
              fontWeight: FontWeight.bold,
            ),
          ),
          if (_subtitle(banner, bangla).isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(
              _subtitle(banner, bangla),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(color: Colors.white70, fontSize: 13),
            ),
          ],
          if (_cta(banner, bangla).isNotEmpty) ...[
            const SizedBox(height: 10),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: Colors.white,
                foregroundColor: AppColors.brand,
                minimumSize: const Size(0, 36),
                padding: const EdgeInsets.symmetric(horizontal: 16),
              ),
              onPressed: () {
                final link = banner.linkUrl;
                if (link != null && link.startsWith('/')) {
                  context.push(link);
                }
              },
              child: Text(_cta(banner, bangla)),
            ),
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.banners;
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    return Column(
      children: [
        SizedBox(
          height: 150,
          child: PageView.builder(
            controller: _controller,
            itemCount: items.length,
            itemBuilder: (context, i) {
              final banner = items[i];
              return Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [AppColors.brand, AppColors.brandDark],
                  ),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: banner.imageUrl == null
                    ? _bannerContent(banner, bangla)
                    : ClipRRect(
                        borderRadius: BorderRadius.circular(16),
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            Image.network(
                              banner.imageUrl!,
                              fit: BoxFit.cover,
                              errorBuilder: (_, __, ___) => Container(),
                            ),
                            const DecoratedBox(
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                  colors: [
                                    AppColors.brand,
                                    AppColors.brandDark
                                  ],
                                ),
                              ),
                            ),
                            _bannerContent(banner, bangla),
                          ],
                        ),
                      ),
              );
            },
          ),
        ),
        if (items.length > 1)
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (var i = 0; i < items.length; i++)
                Container(
                  width: 8,
                  height: 8,
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color:
                        i == _page ? AppColors.primary : Colors.grey.shade300,
                  ),
                ),
            ],
          ),
      ],
    );
  }
}

/// Screen 11 platform-stat card: white card with a colored icon circle,
/// Bangla-numeral value, label and the green monthly trend line.
class _HomeStatCard extends StatelessWidget {
  const _HomeStatCard({
    required this.icon,
    required this.iconBg,
    required this.iconColor,
    required this.value,
    required this.label,
    this.trend,
  });

  final IconData icon;
  final Color iconBg;
  final Color iconColor;
  final String value;
  final String label;
  final String? trend;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.surfaceLight,
        borderRadius: BorderRadius.circular(AppColors.r12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(color: iconBg, shape: BoxShape.circle),
            child: Icon(icon, color: iconColor, size: 18),
          ),
          const SizedBox(height: 6),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontWeight: FontWeight.bold,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: const TextStyle(
                color: AppColors.textSecondary, fontSize: 9),
          ),
          if (trend != null) ...[
            const SizedBox(height: 2),
            Text(
              trend!,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: const TextStyle(
                  color: AppColors.primary,
                  fontSize: 8,
                  fontWeight: FontWeight.w600),
            ),
          ],
        ],
      ),
    );
  }
}

/// Screen 11 quick-access tile: white tile with hairline border, color-coded
/// icon circle and a two-line label.
class _QuickAccessTile extends StatelessWidget {
  const _QuickAccessTile({
    required this.icon,
    required this.color,
    required this.tint,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final Color color;
  final Color tint;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(AppColors.r12),
      child: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: AppColors.surfaceLight,
          borderRadius: BorderRadius.circular(AppColors.r12),
          border: Border.all(color: AppColors.border),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
              child: Icon(icon, color: color, size: 20),
            ),
            const SizedBox(height: 6),
            Text(
              label,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: const TextStyle(
                  color: AppColors.textBody,
                  fontSize: 9,
                  fontWeight: FontWeight.w600,
                  height: 1.2),
            ),
          ],
        ),
      ),
    );
  }
}
