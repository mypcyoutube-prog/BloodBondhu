import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/date_utils.dart';
import '../../session/session_controller.dart';

/*
 * Simple donation certificate. Exported as text share for v1; image/PDF
 * export needs the `screenshot` + `pdf` packages and is deferred to polish.
 */
class CertificateScreen extends ConsumerWidget {
  const CertificateScreen({super.key, required this.donationCount});

  final int donationCount;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    final user = ref.watch(sessionProvider).user;
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    final formattedDate = AppDateUtils.formatDate(DateTime.now(), banglaLocale: bangla);

    return Scaffold(
      appBar: AppBar(
        title: Text(l.certificateTitle),
        actions: [
          IconButton(
            icon: const Icon(Icons.share),
            onPressed: () => Share.share(l.certificateBody(count: donationCount)),
          ),
        ],
      ),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Container(
            padding: const EdgeInsets.all(28),
            decoration: BoxDecoration(
              border: Border.all(color: AppColors.primary, width: 3),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.bloodtype, color: AppColors.primary, size: 48),
                const SizedBox(height: 12),
                Text(l.appTitle,
                    style: Theme.of(context)
                        .textTheme
                        .headlineSmall
                        ?.copyWith(color: AppColors.primary)),
                const SizedBox(height: 16),
                Text(user?.name ?? '',
                    style: Theme.of(context)
                        .textTheme
                        .titleLarge
                        ?.copyWith(fontWeight: FontWeight.bold)),
                if (user != null) ...[
                  const SizedBox(height: 4),
                  Text('${l.bloodGroupLabel}: ${user.bloodGroup}'),
                ],
                const SizedBox(height: 16),
                Text(l.certificateBody(count: donationCount),
                    textAlign: TextAlign.center),
                const SizedBox(height: 24),
                Text(formattedDate),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
