import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/error_keys.dart';
import '../../../features/auth/data/auth_repository.dart';
import '../../../features/auth/presentation/controllers/auth_controller.dart';
import '../data/profile_repository.dart';

/// Settings hub: language, theme, reduced motion, push preference,
/// sessions (logout-all) and change password.
class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  bool _busy = false;

  Future<void> _changePassword() async {
    final l = AppLocalizations.of(context)!;
    final current = TextEditingController();
    final next = TextEditingController();
    final confirm = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l.resetNow),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: current,
                obscureText: true,
                decoration: InputDecoration(labelText: l.currentPassword),
              ),
              TextField(
                controller: next,
                obscureText: true,
                decoration: InputDecoration(labelText: l.newPassword),
              ),
              TextField(
                controller: confirm,
                obscureText: true,
                decoration: InputDecoration(labelText: l.confirmPassword),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(l.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(l.submit),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    if (next.text.length < 8) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.errorPasswordShort)));
      return;
    }
    if (next.text != confirm.text) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.errorPasswordMismatch)));
      return;
    }
    setState(() => _busy = true);
    try {
      await ref.read(authRepositoryProvider).changePassword(
            currentPassword: current.text,
            newPassword: next.text,
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.resetDone)));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.errorGeneric)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _logoutAll() async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l.logoutAllDevices),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(l.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(l.logoutAllDevices),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(authRepositoryProvider).logoutAll();
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.logoutAllDone)));
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.errorGeneric)));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  /// Screen 16: temporary self-deactivation. The server revokes every
  /// session; the account returns to active on the next login.
  Future<void> _deactivate() async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l.deactivateTitle),
        content: Text(l.deactivateBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(l.cancel),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: Theme.of(context).colorScheme.error),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(l.deactivateTitle),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref.read(profileRepositoryProvider).deactivateAccount();
      if (!mounted) return;
      await ref.read(authControllerProvider).logout();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))),
      );
    } catch (_) {
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.errorGeneric)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final isBangla = ref.watch(localeIsBanglaProvider);
    final darkMode = ref.watch(darkModeProvider);
    final reducedMotion = ref.watch(reducedMotionProvider);
    final pushEnabled = ref.watch(pushEnabledProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l.settingsTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: SwitchListTile(
              secondary: const Icon(Icons.language),
              title: Text(l.language),
              subtitle: Text(isBangla ? 'বাংলা' : 'English'),
              value: isBangla,
              onChanged: (v) {
                ref.read(localeIsBanglaProvider.notifier).state = v;
                ref.read(prefsProvider).setLanguage(v ? 'bn' : 'en');
              },
            ),
          ),
          Card(
            child: SwitchListTile(
              secondary: const Icon(Icons.dark_mode),
              title: Text(l.darkMode),
              value: darkMode,
              onChanged: (v) {
                ref.read(darkModeProvider.notifier).state = v;
                ref.read(prefsProvider).setDarkMode(v);
              },
            ),
          ),
          Card(
            child: SwitchListTile(
              secondary: const Icon(Icons.accessibility_new),
              title: Text(l.reducedMotion),
              subtitle: Text(l.reducedMotionSubtitle),
              value: reducedMotion,
              onChanged: (v) {
                ref.read(reducedMotionProvider.notifier).state = v;
                ref.read(prefsProvider).setReducedMotion(v);
              },
            ),
          ),
          Card(
            child: SwitchListTile(
              secondary: const Icon(Icons.notifications_active_outlined),
              title: Text(l.pushNotifications),
              subtitle: Text(l.pushNotificationsSubtitle),
              value: pushEnabled,
              onChanged: (v) async {
                ref.read(pushEnabledProvider.notifier).state = v;
                await ref.read(prefsProvider).setPushEnabled(v);
                if (!v) {
                  try {
                    await ref.read(authRepositoryProvider).removeFcmToken();
                  } catch (_) {
                    // Best-effort: offline is fine, next logout retries.
                  }
                }
              },
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: ListTile(
              leading: const Icon(Icons.lock_outline),
              title: Text(l.resetNow),
              onTap: _busy ? null : _changePassword,
            ),
          ),
          Card(
            child: ListTile(
              leading: const Icon(Icons.account_circle_outlined),
              title: Text(l.accountManage),
              subtitle: Text(l.deactivateTitle),
              onTap: _busy ? null : _deactivate,
            ),
          ),
          Card(
            child: ListTile(
              leading: const Icon(Icons.devices_other),
              title: Text(l.sessionsTitle),
              subtitle: Text(l.logoutAllDevices),
              onTap: _busy ? null : _logoutAll,
            ),
          ),
          if (_busy)
            const Padding(
              padding: EdgeInsets.all(16),
              child: Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              ),
            ),
        ],
      ),
    );
  }
}
