import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/widgets/state_views.dart';
import '../../session/session_controller.dart';
import '../data/moderation_models.dart';
import '../data/moderation_providers.dart';
import '../domain/permissions.dart';

class AppointmentsScreen extends ConsumerStatefulWidget {
  const AppointmentsScreen({super.key});

  @override
  ConsumerState<AppointmentsScreen> createState() => _AppointmentsScreenState();
}

class _AppointmentsScreenState extends ConsumerState<AppointmentsScreen> {
  List<AssignmentItem> _items = [];
  bool _loading = false;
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
      final result = await ref
          .read(moderationRepositoryProvider)
          .assignments(page: 1, limit: 50);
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

  Future<void> _propose() async {
    final l = AppLocalizations.of(context)!;
    final roleSnapshot = ref.read(myActiveRoleProvider);
    if (roleSnapshot == null) return;

    final candidates = await _pickCandidate();
    if (candidates == null || !mounted) return;

    final role = await _pickRole();
    if (role == null || !mounted) return;

    try {
      await ref.read(moderationRepositoryProvider).proposeAssignment(
            userId: candidates.id,
            role: role,
            scopeType: roleSnapshot.scopeType,
            scopeId: roleSnapshot.scopeId,
          );
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.pendingOwnerNote)));
      _load();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  Future<Candidate?> _pickCandidate() {
    final l = AppLocalizations.of(context)!;
    final controller = TextEditingController();
    return showModalBottomSheet<Candidate>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) {
        List<Candidate> results = [];
        return StatefulBuilder(
          builder: (sheetContext, setSheetState) {
            Future<void> search(String q) async {
              if (q.trim().length < 3) return;
              try {
                final list = await ref
                    .read(moderationRepositoryProvider)
                    .searchCandidates(q);
                setSheetState(() => results = list);
              } on ApiException {
                setSheetState(() => results = []);
              }
            }

            return Padding(
              padding: EdgeInsets.only(
                left: 16,
                right: 16,
                top: 16,
                bottom: MediaQuery.of(sheetContext).viewInsets.bottom + 16,
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextField(
                    controller: controller,
                    autofocus: true,
                    decoration: InputDecoration(
                      hintText: l.searchCandidateHint,
                      border: const OutlineInputBorder(),
                      isDense: true,
                    ),
                    onChanged: search,
                  ),
                  const SizedBox(height: 8),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 320),
                    child: ListView.builder(
                      shrinkWrap: true,
                      itemCount: results.length,
                      itemBuilder: (_, index) {
                        final candidate = results[index];
                        return ListTile(
                          title: Text(candidate.name),
                          subtitle: Text(
                              '${candidate.bloodGroup} · ${candidate.districtBn ?? ''}'),
                          trailing: candidate.hasActiveRole
                              ? Text(l.hasRoleWarning,
                                  style: const TextStyle(
                                      fontSize: 11, color: Colors.orange))
                              : null,
                          onTap: () =>
                              Navigator.of(sheetContext).pop(candidate),
                        );
                      },
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Future<String?> _pickRole() {
    final l = AppLocalizations.of(context)!;
    final roleSnapshot = ref.read(myActiveRoleProvider);
    final roles = RolePermissions.proposableRoles(roleSnapshot?.role ?? '');
    return showDialog<String>(
      context: context,
      builder: (dialogContext) => SimpleDialog(
        title: Text(l.selectRole),
        children: [
          for (final role in roles)
            SimpleDialogOption(
              onPressed: () => Navigator.of(dialogContext).pop(role),
              child: Text(roleDisplayName(l, role)),
            ),
        ],
      ),
    );
  }

  String roleDisplayName(AppLocalizations l, String role) {
    switch (role) {
      case 'owner':
        return l.roleSuperAdmin;
      case 'district_moderator':
        return l.roleDistrictLeader;
      case 'volunteer':
        return l.roleDistrictAssistant;
      case 'upazila_moderator':
        return l.roleUpazilaMod;
      case 'union_mod':
        return l.roleUnionMod;
      default:
        return role;
    }
  }

  Future<void> _remove(AssignmentItem item) async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        content: Text(l.removeRoleConfirm),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(l.cancel),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(l.confirm),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await ref
          .read(moderationRepositoryProvider)
          .removeAssignment(item.id, l.actionRemove);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.actionDone)));
      _load();
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(localizeErrorKey(l, errorKeyFromApi(e)))));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final myRole = ref.watch(myRoleProvider);
    final canPropose =
        myRole != null && RolePermissions.can(myRole, 'proposeAssignment');

    return Scaffold(
      appBar: AppBar(title: Text(l.appointmentsTitle)),
      floatingActionButton: canPropose
          ? FloatingActionButton.extended(
              onPressed: _propose,
              icon: const Icon(Icons.person_add),
              label: Text(l.proposeModerator),
            )
          : null,
      body: RefreshIndicator(
        onRefresh: _load,
        child: _loading && _items.isEmpty
            ? const Center(child: CircularProgressIndicator())
            : _error && _items.isEmpty
                ? ListView(children: [
                    SizedBox(
                      height: 400,
                      child:
                          ErrorState(message: l.errorNetwork, onRetry: _load),
                    ),
                  ])
                : _items.isEmpty
                    ? ListView(children: [
                        SizedBox(
                          height: 400,
                          child: EmptyState(
                              message: l.emptyGeneric, icon: Icons.badge),
                        ),
                      ])
                    : ListView.separated(
                        padding: const EdgeInsets.all(12),
                        itemCount: _items.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 8),
                        itemBuilder: (_, index) {
                          final item = _items[index];
                          return Card(
                            child: ListTile(
                              title: Text(item.candidateName ?? item.role,
                                  style: const TextStyle(
                                      fontWeight: FontWeight.w600)),
                              subtitle: Text(
                                '${roleDisplayName(l, item.role)} · ${item.areaLabel}'
                                '\n${l.proposedBy}: ${item.proposerName ?? '-'}',
                              ),
                              isThreeLine: true,
                              trailing: Column(
                                mainAxisSize: MainAxisSize.min,
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  _StatusChip(status: item.status),
                                  if (item.removalRequested)
                                    const Icon(Icons.remove_circle_outline,
                                        size: 16, color: Colors.orange),
                                ],
                              ),
                              onTap: item.status == 'active'
                                  ? () => _remove(item)
                                  : null,
                            ),
                          );
                        },
                      ),
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.status});

  final String status;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final label = switch (status) {
      'active' => l.statusActive,
      'pending' => l.pendingAppointment,
      'rejected' => l.assignmentRejected,
      'removed' => l.assignmentRemoved,
      _ => status,
    };
    final color = switch (status) {
      'active' => Colors.green,
      'pending' => Colors.orange,
      _ => Colors.grey,
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withOpacity(0.12),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(label, style: TextStyle(color: color, fontSize: 12)),
    );
  }
}
