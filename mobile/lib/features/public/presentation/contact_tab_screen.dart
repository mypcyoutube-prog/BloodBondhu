import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';

/// যোগাযোগ tab: hospital/blood-bank directory, events, notices, helpline and
/// support. Directory content stays in the sub-pages it links to.
class ContactTabScreen extends ConsumerWidget {
  const ContactTabScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(title: Text(l.tabContact)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(l.contactDirectoryTitle,
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.local_hospital_outlined,
                      color: AppColors.brand),
                  title: Text(l.contactHospitals),
                  subtitle: Text(l.contactHospitalsBody),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/hospitals'),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.event_outlined,
                      color: AppColors.primary),
                  title: Text(l.contactEvents),
                  subtitle: Text(l.contactEventsBody),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/events'),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.campaign_outlined,
                      color: AppColors.primary),
                  title: Text(l.contactNotices),
                  subtitle: Text(l.contactNoticesBody),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.push('/notices'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(l.contactHelpTitle,
              style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading:
                      const Icon(Icons.call_outlined, color: AppColors.primary),
                  title: Text(l.contactHelpline),
                  subtitle: Text(l.contactHelplineNumber),
                  trailing: const Icon(Icons.copy),
                  onTap: () {
                    Clipboard.setData(const ClipboardData(text: _hotline));
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(l.contactCopied)),
                    );
                  },
                ),
                const Divider(height: 1),
                ListTile(
                  leading:
                      const Icon(Icons.mail_outline, color: AppColors.primary),
                  title: Text(l.contactSupport),
                  subtitle: Text(l.contactSupportEmail),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

const String _hotline = '10665';
