import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/primary_button.dart';
import 'controllers/auth_controller.dart';

class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key});

  @override
  ConsumerState<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends ConsumerState<OtpScreen> {
  final _codeController = TextEditingController();

  @override
  void dispose() {
    _codeController.dispose();
    super.dispose();
  }

  Future<void> _verify(AuthController controller) async {
    FocusScope.of(context).unfocus();
    final outcome = await controller.verifyOtp(_codeController.text);
    if (!mounted || outcome == null) return;
    if (outcome == AuthOutcome.home) {
      context.go('/home');
    } else {
      context.go('/register');
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final auth = ref.watch(authControllerProvider);
    final controller = ref.read(authControllerProvider.notifier);

    return Scaffold(
      appBar: AppBar(title: Text(l.otpTitle)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Text(l.otpSubtitle(
                phone: '+880${auth.phone.isNotEmpty ? auth.phone : ''}'),
                style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: 32),
            AppTextField(
              controller: _codeController,
              label: l.otpTitle,
              errorText: _mapError(l, auth.errorKey),
              keyboardType: TextInputType.number,
              maxLength: 6,
              obscureText: false,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            ),
            const SizedBox(height: 24),
            PrimaryButton(
              label: l.verify,
              loading: auth.phase == AuthPhase.verifying,
              onPressed: auth.busy ? null : () => _verify(controller),
            ),
            const SizedBox(height: 16),
            Center(
              child: auth.resendIn > 0
                  ? Text(l.resendIn(seconds: auth.resendIn),
                      style: Theme.of(context).textTheme.bodyMedium)
                  : TextButton(
                      onPressed: auth.canResend
                          ? () => controller.sendOtp('0${auth.phone}')
                          : null,
                      child: Text(l.resend),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

String? _mapError(AppLocalizations l, String? key) {
  switch (key) {
    case 'errorOtpInvalid':
      return l.errorOtpInvalid;
    case 'wrongOtp':
      return l.wrongOtp;
    case 'errorTooManyRequests':
      return l.errorTooManyRequests;
    case 'errorSessionExpired':
      return l.errorSessionExpired;
    case 'errorNetwork':
      return l.errorNetwork;
    case 'errorUnknown':
      return l.errorUnknown;
    default:
      return null;
  }
}
