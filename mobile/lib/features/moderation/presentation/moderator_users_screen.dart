import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/storage/providers.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';
import 'reason_sheet.dart';

class ModeratorUsersScreen extends ConsumerStatefulWidget {
  const ModeratorUsersScreen({super.key});

  @override
  ConsumerState<ModeratorUsersScreen> createState() =>
      _ModeratorUsersScreenState();
}

class _ModeratorUsersScreenState extends ConsumerState<ModeratorUsersScreen> {
  final _search = TextEditingController();
  bool _verifiedOnly = false;
  String? _status;
  List<AdminUser> _items = [];
  bool _loading = false;
  bool _error = false;
  bool _privacyShown = false;

  @override
  void initState() {
    super.initState();
    _search.addListener(_onSearchChanged);
    _load();
  }

  @override
  void dispose() {
    _search.removeListener(_onSearchChanged);
    _search.dispose();
    super.dispose();
  }

  void _onSearchChanged() {
    final text = _search.text.trim();
    if (text.length < 3 && text.isNotEmpty) return;
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = false;
    });
    try {
      final result = await ref.read(moderationRepositoryProvider).adminUsers(
            q: _search.text.trim(),
            verified: _verifiedOnly ? true : null,
            status: _status,
            page: 1,
            limit: 30,
          );
      if (!mounted) return;
      setState(() {
        _items = result.items;
        _loading = false;
      });
    } on ApiException {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = true;
      });
    }
  }

  Future<bool> _maybeShowPrivacyNotice() async {
    if (_privacyShown) return false;
    final prefs = ref.read(prefsProvider);
    if (!prefs.modPrivacySeen) {
      await prefs.setModPrivacySeen(true);
    }
    _privacyShown = true;
    if (!mounted) return false;
    final l = AppLocalizations.of(context)!;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l.privacyNoticeTitle),
        content: Text(l.privacyNotice),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: Text(l.confirm),
          ),
        ],
      ),
    );
    return true;
  }

  Future<void> _showDetail(AdminUser user) async {
    final l = AppLocalizations.of(context)!;
    await _maybeShowPrivacyNotice();
    if (!mounted) return;

    AdminUserDetail? detail;
    String? errorText;
    try {
      detail =
          await ref.read(moderationRepositoryProvider).adminUserDetail(user.id);
    } on ApiException catch (e) {
      errorText = localizeErrorKey(l, errorKeyFromApi(e));
    }
    if (!mounted) return;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) {
        final actions = ref.read(canProvider);
        final shown = detail?.user ?? user;
        return Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(shown.name,
                  style: Theme.of(sheetContext).textTheme.titleMedium),
              const SizedBox(height: 4),
              Text('${shown.bloodGroup} · ${shown.areaLabel}'),
              const SizedBox(height: 8),
              Text('${l.phoneLabel}: ${shown.phone ?? '-'}'),
              Text('${l.profileDonations}: ${detail?.donationCount ?? 0}'),
              Text('${l.statOpenReports}: ${detail?.openReports ?? 0}'),
              const SizedBox(height: 8),
              if (errorText != null)
                Text(errorText,
                    style: const TextStyle(color: Colors.redAccent)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  if (actions('verifyUser') && !shown.isVerified)
                    OutlinedButton(
                      onPressed: () => _simpleAction(
                        () => ref
                            .read(moderationRepositoryProvider)
                            .verifyUser(shown.id),
                        l.actionVerify,
                      ),
                      child: Text(l.actionVerify),
                    ),
                  if (actions('suspendUser'))
                    if (shown.status == 'suspended')
                      OutlinedButton(
                        onPressed: () => _simpleAction(
                          () => ref
                              .read(moderationRepositoryProvider)
                              .unsuspendUser(shown.id),
                          l.actionUnsuspend,
                        ),
                        child: Text(l.actionUnsuspend),
                      )
                    else
                      OutlinedButton(
                        onPressed: () => _suspend(shown),
                        child: Text(l.actionSuspend),
                      ),
                  if (actions('requestDelete'))
                    OutlinedButton(
                      onPressed: () => _requestRemoval(shown),
                      child: Text(l.actionRequestRemoval),
                    ),
                ],
              ),
              const SizedBox(height: 16),
            ],
          ),
        );
      },
    );
  }

  Future<void> _closeSheetAndNotify(String message) async {
    Navigator.of(context).pop();
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
    _load();
  }

  Future<void> _simpleAction(
    Future<void> Function() call,
    String doneLabel,
  ) async {
    final l = AppLocalizations.of(context)!;
    try {
      await call();
      if (!mounted) return;
      await _closeSheetAndNotify(doneLabel);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  Future<void> _suspend(AdminUser user) async {
    final l = AppLocalizations.of(context)!;
    final reason = await showReasonSheet(context, l.actionSuspend);
    if (reason == null || !mounted) return;
    try {
      await ref.read(moderationRepositoryProvider).suspendUser(user.id, reason);
      if (!mounted) return;
      await _closeSheetAndNotify(l.actionDone);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  Future<void> _requestRemoval(AdminUser user) async {
    final l = AppLocalizations.of(context)!;
    final reason = await showReasonSheet(context, l.actionRequestRemoval);
    if (reason == null || !mounted) return;
    try {
      await ref
          .read(moderationRepositoryProvider)
          .requestUserDelete(user.id, reason);
      if (!mounted) return;
      await _closeSheetAndNotify(l.approveOnWeb);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(title: Text(l.modUsersTitle)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              controller: _search,
              decoration: InputDecoration(
                prefixIcon: const Icon(Icons.search),
                hintText: l.searchUsersHint,
                border: const OutlineInputBorder(),
                isDense: true,
              ),
            ),
          ),
          SizedBox(
            height: 48,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              children: [
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: FilterChip(
                    label: Text(l.filterVerifiedOnly),
                    selected: _verifiedOnly,
                    onSelected: (v) {
                      setState(() => _verifiedOnly = v);
                      _load();
                    },
                  ),
                ),
                for (final entry in {
                  'active': l.statusActive,
                  'suspended': l.statusSuspended,
                }.entries)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.value),
                      selected: _status == entry.key,
                      onSelected: (selected) {
                        setState(() => _status = selected ? entry.key : null);
                        _load();
                      },
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _load,
              child: _loading && _items.isEmpty
                  ? const Center(child: CircularProgressIndicator())
                  : _error && _items.isEmpty
                      ? ListView(children: [
                          SizedBox(
                            height: 400,
                            child: ErrorState(
                              message: l.errorNetwork,
                              onRetry: _load,
                            ),
                          ),
                        ])
                      : _items.isEmpty
                          ? ListView(children: [
                              SizedBox(
                                height: 400,
                                child: EmptyState(
                                  message: l.emptyGeneric,
                                  icon: Icons.people,
                                ),
                              ),
                            ])
                          : ListView.separated(
                              padding: const EdgeInsets.all(12),
                              itemCount: _items.length,
                              separatorBuilder: (_, __) =>
                                  const SizedBox(height: 8),
                              itemBuilder: (_, index) {
                                final user = _items[index];
                                return Card(
                                  child: ListTile(
                                    title: Text(user.name),
                                    subtitle: Text(
                                        '${user.bloodGroup} · ${user.areaLabel}'),
                                    trailing: user.isVerified
                                        ? const Icon(Icons.verified,
                                            color: Colors.green)
                                        : null,
                                    onTap: () => _showDetail(user),
                                  ),
                                );
                              },
                            ),
            ),
          ),
        ],
      ),
    );
  }
}
