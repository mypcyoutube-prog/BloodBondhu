import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/config/app_config_service.dart';
import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/blood_group_badge.dart';
import '../../../core/widgets/skeleton_card.dart';
import '../../../core/widgets/state_views.dart';
import '../../../features/session/session_controller.dart';
import '../data/donor_models.dart';
import '../data/donor_repository.dart';

class DonorDetailScreen extends ConsumerStatefulWidget {
  const DonorDetailScreen({super.key, required this.userId});

  final int userId;

  @override
  ConsumerState<DonorDetailScreen> createState() => _DonorDetailScreenState();
}

class _DonorDetailScreenState extends ConsumerState<DonorDetailScreen> {
  PublicUser? _user;
  bool _loading = true;
  bool _error = false;

  /// Real gap from /public/app-config (Hive-cached offline). Null when the
  /// config was never fetched: no next-eligible date is guessed then.
  int? _gapDays;

  @override
  void initState() {
    super.initState();
    _load();
    _loadGap();
  }

  Future<void> _loadGap() async {
    final info = await ref.read(appInfoProvider.future);
    if (!mounted) return;
    setState(() => _gapDays = info?.donationGapDays);
  }

  String? _nextEligible(PublicUser user) {
    final gap = _gapDays;
    if (gap == null) return null;
    final last = user.lastDonationDate;
    if (last == null || last.isEmpty) return null;
    final date = DateTime.tryParse(last);
    if (date == null) return null;
    return date.add(Duration(days: gap)).toIso8601String().substring(0, 10);
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = false;
    });
    try {
      final user =
          await ref.read(donorRepositoryProvider).publicProfile(widget.userId);
      if (!mounted) return;
      setState(() {
        _user = user;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = true;
        _loading = false;
      });
    }
  }

  Future<void> _call(AppLocalizations l) async {
    if (!ref.read(sessionProvider).isAuthenticated) {
      await context.push('/login');
      if (!mounted || !ref.read(sessionProvider).isAuthenticated) return;
    }
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(l.callingEllipsis)));
    try {
      final phone =
          await ref.read(donorRepositoryProvider).contactRequest(widget.userId);
      final uri = Uri(scheme: 'tel', path: phone);
      if (await canLaunchUrl(uri)) await launchUrl(uri);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.errorGeneric)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final bangla = ref.watch(localeIsBanglaProvider);
    final user = _user;

    return Scaffold(
      appBar: AppBar(title: Text(l.donorDetail)),
      body: _loading
          ? const Padding(
              padding: EdgeInsets.all(16),
              child: SkeletonList(height: 96, count: 4),
            )
          : _error || user == null
              ? ErrorState(message: l.errorNetwork, onRetry: _load)
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          children: [
                            BloodGroupBadge(
                              group: user.bloodGroup,
                              size: 72,
                              heroTag:
                                  BloodGroupBadge.tag('donor', widget.userId),
                            ),
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text(user.name,
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleMedium),
                                if (user.isVerified) ...[
                                  const SizedBox(width: 4),
                                  const Icon(Icons.verified,
                                      size: 18, color: AppColors.success),
                                ],
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              [
                                if (bangla)
                                  if (user.area.unionBn != null)
                                    user.area.unionBn!,
                                if (!bangla)
                                  if (user.area.unionEn != null)
                                    user.area.unionEn!,
                                bangla
                                    ? user.area.upazilaBn
                                    : user.area.upazilaEn,
                                bangla
                                    ? user.area.districtBn
                                    : user.area.districtEn,
                              ].join(' > '),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: 12),
                            Chip(
                              avatar: Icon(
                                user.isAvailable
                                    ? Icons.check_circle
                                    : Icons.pause_circle,
                                size: 18,
                                color: user.isAvailable
                                    ? AppColors.success
                                    : Colors.grey,
                              ),
                              label: Text(user.isAvailable
                                  ? l.availableNow
                                  : l.notAvailableNow),
                            ),
                            const SizedBox(height: 8),
                            Text(l.badgesCount(user.badges)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Card(
                      child: ListTile(
                        title: Text(l.lastDonationLabel),
                        trailing: Text(user.lastDonationDate == null
                            ? l.neverDonated
                            : user.lastDonationDate!.substring(0, 10)),
                      ),
                    ),
                    Card(
                      child: ListTile(
                        title: Text(l.nextEligibleLabel),
                        trailing: Text(_nextEligible(user) ??
                            (user.lastDonationDate == null ||
                                    user.lastDonationDate!.isEmpty
                                ? l.neverDonated
                                : l.notAvailable)),
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton.icon(
                        onPressed: () => _call(l),
                        icon: const Icon(Icons.call),
                        label: Text(l.call),
                      ),
                    ),
                  ],
                ),
    );
  }
}
