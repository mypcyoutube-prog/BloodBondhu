import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/config/app_config_service.dart';
import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/bangla_numerals.dart';
import '../../../core/utils/date_utils.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/stat_card.dart';
import '../../../core/widgets/state_views.dart';
import '../../home/data/home_data.dart';
import '../../session/session_controller.dart';
import '../data/profile_models.dart';
import '../data/profile_repository.dart';
import 'certificate_screen.dart';
import '../../moderation/data/moderation_providers.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  BadgeSummary? _badges;
  List<DonationEntry> _donations = const [];

  @override
  void initState() {
    super.initState();
    _loadExtras();
  }

  Future<void> _loadExtras() async {
    final repo = ref.read(profileRepositoryProvider);
    try {
      final badges = await repo.myBadges();
      if (!mounted) return;
      setState(() => _badges = badges);
    } catch (_) {
      // Badges are decorative; ignore failures.
    }
    try {
      final donations = await repo.myDonations(page: 1);
      if (!mounted) return;
      setState(() => _donations = donations.items);
    } catch (_) {
      // History load failures are non-blocking.
    }
  }

  void _snack(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  String _apiMessage(AppLocalizations l, Object e) {
    if (e is ApiException) return localizeErrorKey(l, errorKeyFromApi(e));
    return l.errorGeneric;
  }

  Future<void> _toggleAvailability(bool value) async {
    final l = AppLocalizations.of(context)!;
    try {
      await ref.read(profileRepositoryProvider).setAvailability(value);
      await ref.read(sessionProvider.notifier).refreshUser();
      if (!mounted) return;
      _snack(l.saved);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _uploadPhoto() async {
    final l = AppLocalizations.of(context)!;
    try {
      final picker = ImagePicker();
      final picked =
          await picker.pickImage(source: ImageSource.gallery, maxWidth: 1024);
      if (picked == null) return;
      final url =
          await ref.read(profileRepositoryProvider).uploadPhoto(picked.path);
      await ref.read(sessionProvider.notifier).refreshUser();
      if (!mounted) return;
      _snack(l.saved);
      debugPrint('photo_url: $url');
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _addDonation() async {
    final l = AppLocalizations.of(context)!;
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: now,
      firstDate: DateTime(now.year - 10),
      lastDate: now,
    );
    if (date == null) return;
    try {
      await ref.read(profileRepositoryProvider).addDonation(date);
      await _loadExtras();
      await ref.read(sessionProvider.notifier).refreshUser();
      if (!mounted) return;
      _snack(l.saved);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _deleteAccount() async {
    final l = AppLocalizations.of(context)!;
    final user = ref.read(sessionProvider).user;
    final hasPassword = user?.hasPassword ?? true;
    final password = TextEditingController();
    final otp = TextEditingController();
    var otpSent = false;

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) => AlertDialog(
          title: Text(l.deleteAccountConfirmTitle),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.deleteAccountConfirmBody),
              const SizedBox(height: 12),
              if (hasPassword)
                TextField(
                  controller: password,
                  obscureText: true,
                  decoration:
                      InputDecoration(labelText: l.deleteAccountPassword),
                )
              else ...[
                Text(l.deleteAccountOtpHint),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: otp,
                        keyboardType: TextInputType.number,
                        decoration:
                            InputDecoration(labelText: l.deletionOtpLabel),
                      ),
                    ),
                    const SizedBox(width: 8),
                    TextButton(
                      onPressed: otpSent
                          ? null
                          : () async {
                              try {
                                await ref
                                    .read(profileRepositoryProvider)
                                    .requestDeletionOtp();
                                setDialogState(() => otpSent = true);
                                if (dialogContext.mounted) {
                                  ScaffoldMessenger.of(dialogContext)
                                      .showSnackBar(
                                    SnackBar(content: Text(l.deletionOtpSent)),
                                  );
                                }
                              } catch (e) {
                                if (dialogContext.mounted) {
                                  ScaffoldMessenger.of(dialogContext)
                                      .showSnackBar(
                                    SnackBar(content: Text(_apiMessage(l, e))),
                                  );
                                }
                              }
                            },
                      child:
                          Text(otpSent ? l.deletionOtpSent : l.deletionOtpSend),
                    ),
                  ],
                ),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: Text(l.cancel),
            ),
            FilledButton(
              style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: Text(l.deleteAccount),
            ),
          ],
        ),
      ),
    );
    if (confirmed != true || !mounted) return;
    if (hasPassword && password.text.isEmpty) {
      _snack(l.errorPasswordRequired);
      return;
    }
    if (!hasPassword && otp.text.isEmpty) {
      _snack(l.deletionOtpRequired);
      return;
    }
    try {
      final result = await ref.read(profileRepositoryProvider).deleteAccount(
            password: hasPassword ? password.text : null,
            otp: hasPassword ? null : otp.text,
          );
      final removesOn =
          result.requestedAt.add(Duration(days: result.graceDays));
      await ref.read(sessionProvider.notifier).refreshUser();
      if (!mounted) return;
      _snack(l.deleteAccountRemovesOn(
        AppDateUtils.formatDate(
          removesOn,
          banglaLocale: ref.read(localeIsBanglaProvider),
        ),
      ));
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _cancelDeletion() async {
    final l = AppLocalizations.of(context)!;
    try {
      await ref.read(profileRepositoryProvider).cancelDeletion();
      await ref.read(sessionProvider.notifier).refreshUser();
      if (!mounted) return;
      _snack(l.deletionCancelled);
    } catch (e) {
      if (!mounted) return;
      _snack(_apiMessage(l, e));
    }
  }

  Future<void> _shareCertificate(AppLocalizations l) async {
    final count = _badges?.donationCount ?? 0;
    await Share.share(l.certificateBody(count));
  }

  int _daysUntilEligible(DateTime? lastDonation, int gapDays) {
    if (lastDonation == null) return 0;
    final next = lastDonation.add(Duration(days: gapDays));
    final diff = next.difference(DateTime.now()).inDays;
    return diff > 0 ? diff : 0;
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final user = ref.watch(sessionProvider).user;

    if (user == null) {
      return Scaffold(
        appBar: AppBar(title: Text(l.profileTitle)),
        body: ErrorState(message: l.errorSessionExpired, onRetry: () {}),
      );
    }

    final isBangla = ref.watch(localeIsBanglaProvider);
    final darkMode = ref.watch(darkModeProvider);
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    final configInfo = ref.watch(appInfoProvider).valueOrNull;
    final gap = gapDaysFor(
      donationGapDays: configInfo?.donationGapDays,
      femaleGapDays: configInfo?.femaleGapDays,
      gender: user.gender,
    );
    final daysLeft = _daysUntilEligible(user.lastDonationDate, gap);
    // No config and no cache: never guess the gap — show a neutral note.
    final unknownGap = configInfo == null && user.lastDonationDate != null;
    final eligibilityText = unknownGap
        ? l.eligibilityUnknown
        : daysLeft == 0
            ? l.eligibleNow
            : l.nextDonationIn(daysLeft);
    final badgeCount = _badges?.donationCount ?? 0;
    final nextBadge = _badges?.nextBadge;

    return Scaffold(
      appBar: AppBar(title: Text(l.profileTitle)),
      body: RefreshIndicator(
        onRefresh: _loadExtras,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.primarySoft,
                borderRadius: BorderRadius.circular(AppColors.r16),
              ),
              child: Row(
                children: [
                  GestureDetector(
                    onTap: _uploadPhoto,
                    child: Stack(
                      children: [
                        CircleAvatar(
                          radius: 32,
                          backgroundColor: AppColors.surfaceLight,
                          backgroundImage: user.photoUrl != null
                              ? NetworkImage(user.photoUrl!)
                              : null,
                          child: user.photoUrl == null
                              ? Text(user.bloodGroup,
                                  style: const TextStyle(
                                      color: AppColors.primary,
                                      fontWeight: FontWeight.bold))
                              : null,
                        ),
                        const Positioned(
                          right: -2,
                          bottom: -2,
                          child: CircleAvatar(
                            radius: 12,
                            backgroundColor: AppColors.primary,
                            child:
                                Icon(Icons.edit, size: 14, color: Colors.white),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(user.name,
                            style: const TextStyle(
                                color: AppColors.primaryDark,
                                fontSize: 18,
                                fontWeight: FontWeight.bold)),
                        const SizedBox(height: 2),
                        Text('${l.bloodGroupLabel}: ${user.bloodGroup}'),
                        Text(
                            '${l.districtLabel} #${user.districtId} · ${l.upazilaLabel} #${user.upazilaId}'),
                        if (user.email != null && user.email!.isNotEmpty)
                          Text(user.email!),
                        if (user.isVerified) ...[
                          const SizedBox(height: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: AppColors.primary,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              l.verifiedDonor,
                              style: const TextStyle(
                                  color: Colors.white, fontSize: 10),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Align(
              alignment: Alignment.centerRight,
              child: OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.primary,
                  side: const BorderSide(color: AppColors.primary),
                ),
                icon: const Icon(Icons.edit, size: 16),
                label: Text(l.editProfile),
                onPressed: () async {
                  await context.push('/profile/edit');
                  if (mounted) {
                    await ref.read(sessionProvider.notifier).refreshUser();
                  }
                },
              ),
            ),
            _sectionTitle(l.profileStatsTitle),
            Row(
              children: [
                Expanded(
                  child: StatCard(
                    icon: Icons.volunteer_activism,
                    iconBg: AppColors.primarySoft,
                    iconColor: AppColors.primary,
                    value: BanglaNumerals.count(badgeCount, bangla),
                    label: l.homeTotalDonations,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: StatCard(
                    icon: Icons.history,
                    iconBg: AppColors.blueSoft,
                    iconColor: AppColors.info,
                    value: _donations.isEmpty
                        ? l.neverDonated
                        : AppDateUtils.formatDate(
                            _donations.first.donatedAt,
                            banglaLocale: bangla),
                    label: l.homeLastDonation,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: StatCard(
                    icon: Icons.event_available,
                    iconBg: AppColors.brandTint,
                    iconColor: AppColors.brand,
                    value: user.lastDonationDate == null
                        ? l.eligibleNow
                        : unknownGap
                            ? l.eligibilityUnknown
                            : BanglaNumerals.count(daysLeft, bangla),
                    label: l.homeNextDonation,
                    trend: user.lastDonationDate == null ? null : eligibilityText,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Container(
              decoration: BoxDecoration(
                color: AppColors.primarySoft,
                borderRadius: BorderRadius.circular(AppColors.r12),
              ),
              child: SwitchListTile(
                title: Text(l.profileReadyTitle,
                    style: const TextStyle(
                        color: AppColors.primaryDark,
                        fontWeight: FontWeight.bold)),
                subtitle: Text(l.availableNow),
                value: user.isAvailable,
                onChanged: (v) => _toggleAvailability(v),
              ),
            ),
            Card(
              child: ListTile(
                title: Text(l.badgesTitle),
                subtitle: Text(l.donationsCount(badgeCount)),
                trailing: nextBadge == null
                    ? null
                    : Text(l.nextBadgeProgress(
                        nextBadge.donationCount.toString(),
                        nextBadge.donationsRemaining,
                      )),
              ),
            ),
            Card(
              child: ListTile(
                title: Text(l.myDonations),
                subtitle: _donations.isEmpty
                    ? Text(l.donatedOnce)
                    : Text(
                        '${_donations.length} · ${AppDateUtils.formatDate(_donations.first.donatedAt, banglaLocale: bangla)}',
                      ),
                trailing: TextButton(
                  onPressed: _addDonation,
                  child: Text(l.addDonation),
                ),
              ),
            ),
            if (user.deletionRequestedAt != null)
              Card(
                color: AppColors.danger.withValues(alpha: 0.08),
                child: ListTile(
                  leading: const Icon(Icons.timer_off, color: AppColors.danger),
                  title: Text(l.deleteAccountRemovesOn(
                    AppDateUtils.formatDate(
                      user.deletionRequestedAt!.add(const Duration(days: 30)),
                      banglaLocale: bangla,
                    ),
                  )),
                  trailing: TextButton(
                    onPressed: _cancelDeletion,
                    child: Text(l.deletionCancel),
                  ),
                ),
              ),
            const SizedBox(height: 8),
            _sectionTitle(l.profileMenuTitle),
            Card(
              child: ListTile(
                leading: const Icon(Icons.workspace_premium),
                title: Text(l.certificate),
                onTap: () => Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) =>
                        CertificateScreen(donationCount: badgeCount),
                  ),
                ),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.share),
                title: Text(l.certificateShare),
                onTap: () => _shareCertificate(l),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.bloodtype),
                title: Text(l.myRequests),
                onTap: () => context.push('/home/my-requests'),
              ),
            ),
            if (ref.watch(isModeratorProvider))
              Card(
                child: ListTile(
                  leading: const Icon(Icons.verified_user),
                  title: Text(l.moderatorArea),
                  subtitle: Text(l.moderatorAreaSubtitle),
                  onTap: () async {
                    await context.push('/moderator');
                    if (mounted) {
                      await ref.read(sessionProvider.notifier).refreshRoles();
                    }
                  },
                ),
              ),
            if (ref.watch(pendingRoleProvider) != null)
              Card(
                color: Colors.orange.withValues(alpha: 0.08),
                child: ListTile(
                  leading:
                      const Icon(Icons.hourglass_top, color: Colors.orange),
                  title: Text(l.pendingAppointment),
                  subtitle: Text(l.pendingAppointmentBody),
                ),
              ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.school_outlined),
                title: Text(l.learnTitle),
                onTap: () => context.push('/learn'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.volunteer_activism),
                title: Text(l.volunteerTitle),
                onTap: () => context.push('/volunteer'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.info_outline),
                title: Text(l.aboutTitle),
                onTap: () => context.push('/about'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.description_outlined),
                title: Text(l.termsTitle),
                onTap: () => context.push('/terms'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.event),
                title: Text(l.eventsTitle),
                onTap: () => context.push('/events'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.local_hospital),
                title: Text(l.hospitalsTitle),
                onTap: () => context.push('/hospitals'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.settings_outlined),
                title: Text(l.settingsTitle),
                onTap: () => context.push('/profile/settings'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.language),
                title: Text(l.language),
                trailing: Switch(
                  value: isBangla,
                  onChanged: (v) {
                    ref.read(localeIsBanglaProvider.notifier).state = v;
                    ref.read(prefsProvider).setLanguage(v ? 'bn' : 'en');
                  },
                ),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.dark_mode),
                title: Text(l.darkMode),
                trailing: Switch(
                  value: darkMode,
                  onChanged: (v) {
                    ref.read(darkModeProvider.notifier).state = v;
                    ref.read(prefsProvider).setDarkMode(v);
                  },
                ),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.description_outlined),
                title: Text(l.privacyPolicy),
                onTap: () => context.push('/privacy'),
              ),
            ),
            Card(
              child: ListTile(
                leading: const Icon(Icons.logout, color: AppColors.danger),
                title: Text(l.logout,
                    style: const TextStyle(
                        color: AppColors.danger,
                        fontWeight: FontWeight.bold)),
                onTap: () => ref.read(sessionProvider.notifier).logout(),
              ),
            ),
            Card(
              child: ListTile(
                leading:
                    const Icon(Icons.delete_outline, color: AppColors.danger),
                title: Text(l.deleteAccount,
                    style: const TextStyle(color: AppColors.danger)),
                onTap: _deleteAccount,
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// Screen 14 section title ("পরিসংখ্যান" / "মেনু").
  Widget _sectionTitle(String title) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 12, 4, 8),
      child: Align(
        alignment: Alignment.centerLeft,
        child: Text(title,
            style: const TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.bold,
                color: AppColors.textPrimary)),
      ),
    );
  }
}
