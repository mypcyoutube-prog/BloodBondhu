import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/primary_button.dart';
import 'controllers/auth_controller.dart';

/*
 * Password reset needs the SMS OTP system (admin Settings > otp_enabled).
 * Same flow and rules as the public website: phone -> SMS code + new
 * password -> done. When OTP is off we show a "contact support" message.
 */
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _phoneController = TextEditingController();
  final _codeController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmController = TextEditingController();

  int _step = 0;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _phoneController.dispose();
    _codeController.dispose();
    _newPasswordController.dispose();
    _confirmController.dispose();
    super.dispose();
  }

  bool get _phoneValid =>
      Validators.phone(_phoneController.text) == null;

  bool get _passwordValid {
    final p = _newPasswordController.text;
    return p.length >= 8 && RegExp(r'[a-zA-Z]').hasMatch(p) && RegExp(r'\d').hasMatch(p);
  }

  String? _localize(String? key) {
    switch (key) {
      case 'phone_required':
        return AppLocalizations.of(context)!.errorPhoneRequired;
      case 'phone_invalid':
        return AppLocalizations.of(context)!.errorPhoneInvalid;
      default:
        return null;
    }
  }

  String _mapError(AppLocalizations l, ApiException e) {
    switch (e.code) {
      case 'otp_disabled':
        return l.resetDisabled;
      case 'sms_not_configured':
        return l.smsNotConfigured;
      case 'otp_invalid':
      case 'otp_expired':
        return l.otpWrong;
      case 'account_locked':
        return l.errorTooManyRequests;
      case 'network_error':
      case 'timeout':
        return l.errorNetwork;
      default:
        if (e.statusCode == 429) return l.errorTooManyRequests;
        return l.errorGeneric;
    }
  }

  Future<void> _sendCode() async {
    final l = AppLocalizations.of(context)!;
    setState(() {
      _error = _localize(Validators.phone(_phoneController.text));
    });
    if (_error != null) return;
    setState(() => _busy = true);
    try {
      await ref
          .read(authRepositoryProvider)
          .forgotPassword(PhoneUtils.toE164(_phoneController.text));
      if (!mounted) return;
      setState(() {
        _step = 1;
        _error = null;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = _mapError(l, e));
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = l.errorGeneric);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resetPassword() async {
    final l = AppLocalizations.of(context)!;
    String? error;
    if (Validators.otp(_codeController.text) != null) {
      error = l.errorOtpInvalid;
    } else if (!_passwordValid) {
      error = l.passwordRule;
    } else if (_newPasswordController.text != _confirmController.text) {
      error = l.errorPasswordMismatch;
    }
    setState(() => _error = error);
    if (error != null) return;

    setState(() => _busy = true);
    try {
      await ref.read(authRepositoryProvider).resetPassword(
            PhoneUtils.toE164(_phoneController.text),
            _codeController.text.trim(),
            _newPasswordController.text,
          );
      if (!mounted) return;
      setState(() {
        _step = 2;
        _error = null;
      });
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = _mapError(l, e));
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = l.errorGeneric);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;

    return Scaffold(
      appBar: AppBar(title: Text(l.forgotTitle)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Text(l.forgotHint, style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: 24),
            if (_error != null) ...[
              Text(
                _error!,
                style: TextStyle(
                  color: Theme.of(context).colorScheme.error,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 16),
            ],
            if (_step == 0) ...[
              AppTextField(
                controller: _phoneController,
                label: l.phoneLabel,
                hint: l.phoneHint,
                errorText:
                    _localize(Validators.phone(_phoneController.text)),
                keyboardType: TextInputType.phone,
                maxLength: 14,
                prefix: const Padding(
                  padding: EdgeInsets.only(left: 12, right: 4),
                  child: Text('+880', style: TextStyle(fontWeight: FontWeight.w600)),
                ),
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 24),
              PrimaryButton(
                label: l.sendCode,
                loading: _busy,
                onPressed: _phoneValid ? _sendCode : null,
              ),
            ] else if (_step == 1) ...[
              Text(
                PhoneUtils.toE164(_phoneController.text),
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: _codeController,
                label: l.otpTitle,
                keyboardType: TextInputType.number,
                maxLength: 6,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: _newPasswordController,
                label: l.newPassword,
                obscureText: true,
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 16),
              AppTextField(
                controller: _confirmController,
                label: l.passwordConfirmLabel,
                obscureText: true,
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 24),
              PrimaryButton(
                label: l.resetNow,
                loading: _busy,
                onPressed: (_codeController.text.trim().length == 6 &&
                        _passwordValid)
                    ? _resetPassword
                    : null,
              ),
            ] else ...[
              Text(l.resetDone, style: Theme.of(context).textTheme.bodyLarge),
              const SizedBox(height: 24),
              PrimaryButton(
                label: l.loginButton,
                onPressed: () => context.go('/login'),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
