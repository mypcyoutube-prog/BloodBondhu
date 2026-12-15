import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../router/app_router.dart';

/// Shows the "why we need notifications" explanation BEFORE the Android 13
/// OS permission dialog. Returns true when the user chose to continue.
Future<bool> showPushRationale() async {
  final context = rootNavigatorKey.currentContext;
  if (context == null) return true;
  final l = AppLocalizations.of(context);
  if (l == null) return true;
  final agreed = await showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => AlertDialog(
      title: Text(l.pushRationaleTitle),
      content: Text(l.pushRationaleBody),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(dialogContext).pop(false),
          child: Text(l.pushLater),
        ),
        FilledButton(
          onPressed: () => Navigator.of(dialogContext).pop(true),
          child: Text(l.pushAllow),
        ),
      ],
    ),
  );
  return agreed ?? false;
}
