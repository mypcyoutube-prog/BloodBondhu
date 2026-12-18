import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/providers.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/error_keys.dart';
import '../../../features/auth/presentation/controllers/auth_controller.dart';
import '../../../features/session/session_controller.dart';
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
      await ref.read(authControllerProvider.notifier).logout();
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
    final pushPrefs = ref.watch(pushPrefsProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l.settingsTitle)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _groupTitle(l.settingsGroupApp),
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
              subtitle: Text(l.settingsThemeSubtitle),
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
              subtitle: Text(l.settingsPushSubtitle),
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
          if (pushEnabled) ...[
            _PushCategoryTile(
              icon: Icons.emergency_outlined,
              title: l.notificationsCatUrgent,
              value: pushPrefs['BLOOD_REQUEST_MATCH'] ?? true,
              onChanged: (v) => _setPushCategory('BLOOD_REQUEST_MATCH', v),
            ),
            _PushCategoryTile(
              icon: Icons.handshake_outlined,
              title: l.notificationsCatResponse,
              value: pushPrefs['REQUEST_RESPONSE'] ?? true,
              onChanged: (v) => _setPushCategory('REQUEST_RESPONSE', v),
            ),
            _PushCategoryTile(
              icon: Icons.campaign_outlined,
              title: l.notificationsCatNotice,
              value: pushPrefs['BROADCAST'] ?? true,
              onChanged: (v) => _setPushCategory('BROADCAST', v),
            ),
            _PushCategoryTile(
              icon: Icons.notifications_outlined,
              title: l.notificationsCatReminder,
              value: pushPrefs['DONATION_REMINDER'] ?? true,
              onChanged: (v) => _setPushCategory('DONATION_REMINDER', v),
            ),
            _PushCategoryTile(
              icon: Icons.event_outlined,
              title: l.notificationsCatEvent,
              value: pushPrefs['EVENT'] ?? true,
              onChanged: (v) => _setPushCategory('EVENT', v),
            ),
            _PushCategoryTile(
              icon: Icons.military_tech_outlined,
              title: l.notificationsCatBadge,
              value: pushPrefs['BADGE_EARNED'] ?? true,
              onChanged: (v) => _setPushCategory('BADGE_EARNED', v),
            ),
          ],
          _availabilityTile(l),
          const SizedBox(height: 8),
          _groupTitle(l.settingsGroupSecurity),
          Card(
            child: ListTile(
              leading: const Icon(Icons.shield_outlined),
              title: Text(l.settingsPrivacy),
              subtitle: Text(l.settingsPrivacySubtitle),
              onTap: () => context.push('/privacy'),
            ),
          ),
          Card(
            child: ListTile(
              leading: const Icon(Icons.lock_outline),
              title: Text(l.settingsPassword),
              subtitle: Text(l.settingsPasswordSubtitle),
              onTap: _busy ? null : _changePassword,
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
          const SizedBox(height: 8),
          _groupTitle(l.settingsGroupAccount),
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
              leading: const Icon(Icons.menu_book_outlined),
              title: Text(l.settingsPolicy),
              onTap: () => context.push('/learn'),
            ),
          ),
          Card(
            child: ListTile(
              leading: const Icon(Icons.support_agent),
              title: Text(l.settingsHelp),
              onTap: () => context.push('/contact'),
            ),
          ),
          const SizedBox(height: 8),
          Card(
            child: ListTile(
              leading: const Icon(Icons.logout, color: AppColors.danger),
              title: Text(l.logout,
                  style: const TextStyle(
                      color: AppColors.danger, fontWeight: FontWeight.bold)),
              subtitle: Text(l.settingsLogoutSubtitle),
              onTap: () =>
                  ref.read(authControllerProvider.notifier).logout(),
            ),
          ),
          if (_busy)
            const Padding(
              padding: EdgeInsets.all(16),
              child: Center(
                child: CircularProgressIndicator(color: AppColors.primary),
              ),
            ),
          const SizedBox(height: 16),
          Center(
            child: Text(
              l.settingsVersion,
              style: const TextStyle(
                  color: AppColors.textSecondary, fontSize: 11),
            ),
          ),
          const SizedBox(height: 8),
        ],
      ),
    );
  }

  /// Screen 16 group heading ("অ্যাপ্লিকেশন সেটিংস" ইত্যাদি).
  Widget _groupTitle(String title) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 8, 4, 8),
      child: Align(
        alignment: Alignment.centerLeft,
        child: Text(title,
            style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.bold,
                color: AppColors.textPrimary)),
      ),
    );
  }

  /// Screen 16 availability toggle ("রক্তদানের প্রাপ্যতা").
  Widget _availabilityTile(AppLocalizations l) {
    final user = ref.watch(sessionProvider).user;
    final available = user?.isAvailable ?? false;
    return Card(
      child: SwitchListTile(
        secondary: const Icon(Icons.volunteer_activism),
        title: Text(l.settingsAvailability),
        subtitle: Text(l.settingsAvailabilitySubtitle),
        value: available,
        onChanged: user == null
            ? null
            : (v) async {
                try {
                  await ref
                      .read(profileRepositoryProvider)
                      .setAvailability(v);
                  await ref.read(sessionProvider.notifier).refreshUser();
                } catch (_) {
                  if (mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(l.errorGeneric)));
                  }
                }
              },
      ),
    );
  }

  Future<void> _setPushCategory(String key, bool value) async {
    final prefs = Map.of(ref.read(pushPrefsProvider));
    if (value) {
      prefs.remove(key);
    } else {
      prefs[key] = false;
    }
    ref.read(pushPrefsProvider.notifier).state = prefs;
    await ref.read(prefsProvider).setPushPrefs(prefs);
    try {
      await ref.read(profileRepositoryProvider).updateProfile({'push_prefs': prefs});
    } catch (_) {
      // Best-effort sync: local preference still applies on this device
      // and the next profile save pushes it to the backend.
    }
  }
}

class _PushCategoryTile extends StatelessWidget {
  const _PushCategoryTile({
    required this.icon,
    required this.title,
    required this.value,
    required this.onChanged,
  });

  final IconData icon;
  final String title;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsetsDirectional.only(start: 24),
      child: SwitchListTile(
        secondary: Icon(icon),
        title: Text(title, style: Theme.of(context).textTheme.bodyMedium),
        value: value,
        onChanged: onChanged,
      ),
    );
  }
}
