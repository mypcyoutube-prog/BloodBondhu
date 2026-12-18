import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/blood_drop_logo.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../features/moderation/data/moderation_models.dart';
import '../../../features/moderation/data/moderation_providers.dart';
import 'controllers/auth_controller.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _twofaController = TextEditingController();

  bool _touched = false;
  AppInfo? _config;
  bool _configFailed = false;

  @override
  void initState() {
    super.initState();
    _loadConfig();
  }

  /// The admin panel Settings decides the login mode: when the SMS gateway
  /// OTP is enabled we use Firebase OTP, otherwise phone + password.
  /// Same rule as the public website: only an explicit otp_enabled=true
  /// switches to OTP; loading or a failed check falls back to password mode.
  Future<void> _loadConfig() async {
    try {
      final info = await ref.read(moderationRepositoryProvider).appConfig();
      if (!mounted) return;
      setState(() => _config = info);
    } catch (_) {
      if (!mounted) return;
      setState(() => _configFailed = true);
    }
  }

  bool get _loadingConfig => _config == null && !_configFailed;
  bool get _otpMode => _config?.otpEnabled == true;

  @override
  void dispose() {
    _phoneController.dispose();
    _passwordController.dispose();
    _twofaController.dispose();
    super.dispose();
  }

  String? _localize(String? key) {
    final l = AppLocalizations.of(context)!;
    switch (key) {
      case 'phone_required':
        return l.errorPhoneRequired;
      case 'phone_invalid':
        return l.errorPhoneInvalid;
      case 'email_required':
        return l.errorEmailRequired;
      case 'email_invalid':
        return l.errorEmailInvalid;
      default:
        return null;
    }
  }

  void _sendOtp() {
    setState(() => _touched = true);
    final valid = Validators.phone(_phoneController.text) == null;
    if (!valid) return;
    FocusScope.of(context).unfocus();
    ref.read(authControllerProvider.notifier).sendOtp(_phoneController.text);
  }

  Future<void> _loginWithPassword() async {
    setState(() => _touched = true);
    if (Validators.identifier(_phoneController.text) != null) return;
    FocusScope.of(context).unfocus();
    final outcome = await ref
        .read(authControllerProvider.notifier)
        .loginWithPassword(_phoneController.text, _passwordController.text);
    if (outcome != null && mounted) context.go('/home');
  }

  Future<void> _verifyTwofa() async {
    FocusScope.of(context).unfocus();
    final outcome = await ref
        .read(authControllerProvider.notifier)
        .verifyTwoFactor(_twofaController.text);
    if (outcome != null && mounted) context.go('/home');
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final auth = ref.watch(authControllerProvider);
    final backendError = _mapAuthError(l, auth.errorKey);
    final fieldError = _touched
        ? _localize(_otpMode
            ? Validators.phone(_phoneController.text)
            : Validators.identifier(_phoneController.text))
        : null;

    if (_loadingConfig) {
      return Scaffold(
        appBar: AppBar(title: Text(l.loginTitle)),
        body: const Center(child: CircularProgressIndicator()),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text(l.loginTitle)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            const SizedBox(height: 8),
            const Center(
              child: BloodDropLogo(size: 72),
            ),
            const SizedBox(height: 12),
            Center(
              child: Text(
                'BloodBD',
                style: Theme.of(context).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.bold,
                    ),
              ),
            ),
            const SizedBox(height: 8),
            Text(l.loginSubtitle, style: Theme.of(context).textTheme.bodyLarge),
            const SizedBox(height: 32),
            AppTextField(
              controller: _phoneController,
              label: _otpMode ? l.phoneLabel : l.identifierLabel,
              hint: _otpMode ? l.phoneHint : l.identifierHint,
              errorText: fieldError ?? backendError,
              keyboardType:
                  _otpMode ? TextInputType.phone : TextInputType.emailAddress,
              maxLength: _otpMode ? 14 : null,
              prefix: _otpMode
                  ? const Padding(
                      padding: EdgeInsets.only(left: 12, right: 4),
                      child: Text('+880',
                          style: TextStyle(fontWeight: FontWeight.w600)),
                    )
                  : null,
              inputFormatters:
                  _otpMode ? [FilteringTextInputFormatter.digitsOnly] : null,
              onChanged: (_) {
                if (_touched) setState(() {});
              },
            ),
            const SizedBox(height: 24),
            if (_otpMode) ...[
              PrimaryButton(
                label: l.sendOtp,
                loading: auth.phase == AuthPhase.sendingOtp,
                onPressed: auth.busy ? null : _sendOtp,
              ),
            ] else if (auth.phase == AuthPhase.awaitingTwofa) ...[
              Text(l.twofaHint, style: Theme.of(context).textTheme.bodyMedium),
              const SizedBox(height: 16),
              AppTextField(
                controller: _twofaController,
                label: l.twofaTitle,
                errorText: backendError,
                keyboardType: TextInputType.number,
                maxLength: 8,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 24),
              PrimaryButton(
                label: l.twofaVerify,
                loading: auth.phase == AuthPhase.verifying,
                onPressed: auth.busy || _twofaController.text.trim().length < 4
                    ? null
                    : _verifyTwofa,
              ),
              const SizedBox(height: 4),
              Center(
                child: TextButton(
                  onPressed: () => setState(() {
                    _twofaController.clear();
                    ref.read(authControllerProvider.notifier).resetTwofa();
                  }),
                  child: Text(l.back),
                ),
              ),
            ] else ...[
              AppTextField(
                controller: _passwordController,
                label: l.passwordLabel,
                obscureText: true,
                errorText: backendError,
              ),
              const SizedBox(height: 24),
              PrimaryButton(
                label: l.loginButton,
                loading: auth.phase == AuthPhase.verifying,
                onPressed: auth.busy ? null : _loginWithPassword,
              ),
              const SizedBox(height: 4),
              Center(
                child: TextButton(
                  onPressed: () => context.push('/forgot-password'),
                  child: Text(l.forgotLink),
                ),
              ),
              Center(
                child: TextButton(
                  onPressed: () => context.push('/register?mode=password'),
                  child: Text(l.noAccountRegister),
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  const Expanded(child: Divider()),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    child: Text(l.authOrDivider,
                        style: Theme.of(context).textTheme.bodySmall),
                  ),
                  const Expanded(child: Divider()),
                ],
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(48),
                  side: const BorderSide(color: AppColors.border),
                ),
                icon: const Icon(Icons.g_mobiledata, size: 28),
                label: Text(l.authGoogleContinue),
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(l.authGoogleUnavailable)),
                  );
                },
              ),
            ],
          ],
        ),
      ),
    );
  }
}

String? _mapAuthError(AppLocalizations l, String? key) {
  switch (key) {
    case 'errorPhoneInvalid':
      return l.errorPhoneInvalid;
    case 'errorEmailInvalid':
      return l.errorEmailInvalid;
    case 'errorEmailTaken':
      return l.errorEmailTaken;
    case 'errorWrongPassword':
      return l.errorWrongPassword;
    case 'errorOtpRequired':
      return l.errorOtpRequired;
    case 'errorTooManyRequests':
      return l.errorTooManyRequests;
    case 'errorNetwork':
      return l.errorNetwork;
    case 'errorUnknown':
      return l.errorUnknown;
    case 'wrongOtp':
    case 'errorOtpInvalid':
      return l.otpWrong;
    case 'smsNotConfigured':
      return l.smsNotConfigured;
    default:
      return null;
  }
}
