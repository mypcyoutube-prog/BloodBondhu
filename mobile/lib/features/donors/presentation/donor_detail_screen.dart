import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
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

  @override
  void initState() {
    super.initState();
    _load();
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
    final user = _user;

    return Scaffold(
      appBar: AppBar(title: Text(l.donorDetail)),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error
              ? ErrorState(message: l.errorNetwork, onRetry: _load)
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          children: [
                            CircleAvatar(
                              radius: 36,
                              backgroundColor: AppColors.bloodGroupBg,
                              child: Text(
                                user!.bloodGroup,
                                style: const TextStyle(
                                    fontSize: 20, fontWeight: FontWeight.bold),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text(user.name,
                                    style:
                                        Theme.of(context).textTheme.titleMedium),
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
                                if (user.area.unionBn != null)
                                  user.area.unionBn!,
                                user.area.upazilaBn,
                                user.area.districtBn,
                              ].join(', '),
                            ),
                            const SizedBox(height: 16),
                            Text(l.badgesCount(count: user.badges)),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    FilledButton.icon(
                      onPressed: () => _call(l),
                      icon: const Icon(Icons.call),
                      label: Text(l.call),
                    ),
                  ],
                ),
    );
  }
}
