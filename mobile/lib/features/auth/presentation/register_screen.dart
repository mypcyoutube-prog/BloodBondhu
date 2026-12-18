import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/date_utils.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/blood_group_selector.dart';
import '../../../core/widgets/primary_button.dart';
import '../../../core/widgets/step_indicator.dart';
import '../../location/data/location_models.dart';
import '../../location/data/location_repository.dart';
import '../../location/presentation/location_picker_sheet.dart';
import 'controllers/auth_controller.dart';
import 'register_form_state.dart';

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key, this.passwordMode = false});

  /// True when gateway OTP is disabled: registration starts with a
  /// phone + password step instead of a verified registration token.
  final bool passwordMode;

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  late final RegisterFormState _form;
  final _nameController = TextEditingController();
  final _weightController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _passwordConfirmController = TextEditingController();
  final _villageWardController = TextEditingController();
  final _healthNotesController = TextEditingController();
  final _pageController = PageController();
  int _step = 0;
  bool _submitting = false;
  String? _serverErrorKey;
  String? _stepErrorKey;

  late final int _totalSteps = widget.passwordMode ? 6 : 5;

  @override
  void initState() {
    super.initState();
    _form = RegisterFormState(passwordMode: widget.passwordMode);
  }

  @override
  void dispose() {
    _nameController.dispose();
    _weightController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _passwordConfirmController.dispose();
    _villageWardController.dispose();
    _healthNotesController.dispose();
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _next() async {
    // Without the password step the form steps are 1-indexed; with it,
    // step 0 (credentials) lines up directly.
    final formStep = _form.passwordMode ? _step : _step + 1;
    if (!_form.validateStep(formStep)) {
      setState(() => _stepErrorKey = _stepErrorFor(formStep));
      return;
    }
    if (_step < _totalSteps - 1) {
      _pageController.nextPage(
          duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
      setState(() {
        _step += 1;
        _serverErrorKey = null;
        _stepErrorKey = null;
      });
      return;
    }
    await _submit();
  }

  String? _stepErrorFor(int formStep) {
    switch (formStep) {
      case 2:
        return 'errorSelectBloodGroup';
      case 3:
        return 'errorSelectLocation';
      case 4:
        if (_form.weightError == null &&
            !_form.neverDonated &&
            _form.lastDonationDate == null) {
          return 'errorLastDonationRequired';
        }
        return null;
      case 5:
        return 'errorConsentRequired';
      default:
        return null;
    }
  }

  void _clearStepError() {
    if (_stepErrorKey != null) {
      setState(() => _stepErrorKey = null);
    }
  }

  void _back() {
    if (_step == 0) {
      context.pop();
      return;
    }
    _pageController.previousPage(
        duration: const Duration(milliseconds: 250), curve: Curves.easeIn);
    setState(() => _step -= 1);
  }

  Future<void> _submit() async {
    setState(() => _submitting = true);
    final l = AppLocalizations.of(context)!;
    try {
      await ref
          .read(authControllerProvider.notifier)
          .register(_form.toPayload());
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.registrationSuccess)),
      );
      context.go('/home');
    } on ApiException {
      if (!mounted) return;
      final errKey = ref.read(authControllerProvider).errorKey;
      setState(() {
        _submitting = false;
        _serverErrorKey = errKey;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _submitting = false);
    }
  }

  Future<void> _pickBirthDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: now.subtract(const Duration(days: 365 * 25)),
      firstDate: DateTime(now.year - 100),
      lastDate: now,
    );
    if (picked != null) {
      setState(() {
        _form.birthDate = picked;
        _form.birthDateError = null;
      });
    }
  }

  Future<void> _pickLastDonationDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: now.subtract(const Duration(days: 120)),
      firstDate: DateTime(now.year - 30),
      lastDate: now,
    );
    if (picked != null) {
      setState(() {
        _form.lastDonationDate = picked;
        _clearStepError();
      });
    }
  }

  Future<void> _pickDistrict() async {
    final repo = ref.read(locationRepositoryProvider);
    final result = await showLocationPicker<District>(
      context: context,
      title: AppLocalizations.of(context)!.selectDistrict,
      loader: repo.districts,
      nameOf: (d) => d.nameBn,
      nameEnOf: (d) => d.nameEn,
    );
    if (result != null) {
      setState(() {
        _form.selectDistrict(result);
        _clearStepError();
      });
    }
  }

  Future<void> _pickUpazila() async {
    final repo = ref.read(locationRepositoryProvider);
    final district = _form.district;
    if (district == null) return;
    final result = await showLocationPicker<Upazila>(
      context: context,
      title: AppLocalizations.of(context)!.selectUpazila,
      loader: () => repo.upazilas(district.id),
      nameOf: (u) => u.nameBn,
      nameEnOf: (u) => u.nameEn,
    );
    if (result != null) {
      setState(() {
        _form.selectUpazila(result);
        _clearStepError();
      });
    }
  }

  Future<void> _pickUnion() async {
    final repo = ref.read(locationRepositoryProvider);
    final upazila = _form.upazila;
    if (upazila == null) return;
    final result = await showLocationPicker<UnionArea>(
      context: context,
      title: AppLocalizations.of(context)!.selectUnion,
      loader: () => repo.unions(upazila.id),
      nameOf: (u) => u.nameBn,
      nameEnOf: (u) => u.nameEn,
    );
    if (result != null) {
      setState(() => _form.selectUnion(result));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return Scaffold(
      appBar: AppBar(
        title: Text(l.registerTitle),
        leading: BackButton(onPressed: _back),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 8, 12, 4),
            child: StepIndicator(current: _step, labels: _stepLabels(l)),
          ),
          Expanded(
            child: PageView(
              controller: _pageController,
              physics: const NeverScrollableScrollPhysics(),
              children: [
                if (widget.passwordMode) _stepCredentials(l),
                _stepName(l),
                _stepBlood(l),
                _stepLocation(l),
                _stepDonation(l),
                _stepConsent(l),
              ],
            ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (_serverErrorKey != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text(
                        _mapError(l, _serverErrorKey),
                        style: const TextStyle(color: AppColors.danger),
                      ),
                    ),
                  if (_stepErrorKey != null)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text(
                        _mapError(l, _stepErrorKey!),
                        style: const TextStyle(color: AppColors.danger),
                      ),
                    ),
                  SizedBox(
                    width: double.infinity,
                    child: PrimaryButton(
                      label: _step == _totalSteps - 1 ? l.finish : l.next,
                      loading: _submitting,
                      onPressed: _submitting ? null : _next,
                    ),
                  ),
                  if (_step > 0) ...[
                    const SizedBox(height: 8),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton(
                        onPressed: _submitting ? null : _back,
                        child: Text(l.prevStep),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _stepCredentials(AppLocalizations l) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(l.stepAccount, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 16),
        AppTextField(
          controller: _phoneController,
          label: l.phoneLabel,
          hint: l.phoneHint,
          keyboardType: TextInputType.phone,
          maxLength: 11,
          prefix: const Padding(
            padding: EdgeInsets.only(left: 12, right: 4),
            child: Text('+880', style: TextStyle(fontWeight: FontWeight.w600)),
          ),
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          errorText: _form.phoneError == 'phone_invalid'
              ? l.errorPhoneInvalid
              : _form.phoneError == 'phone_required'
                  ? l.errorPhoneRequired
                  : null,
          onChanged: (v) => _form.phone = v,
        ),
        const SizedBox(height: 16),
        AppTextField(
          controller: _emailController,
          label: l.emailLabel,
          hint: l.emailHint,
          keyboardType: TextInputType.emailAddress,
          errorText: _form.emailError == 'email_invalid'
              ? l.errorEmailInvalid
              : _form.emailError == 'email_required'
                  ? l.errorEmailRequired
                  : null,
          onChanged: (v) => _form.email = v,
        ),
        const SizedBox(height: 16),
        AppTextField(
          controller: _passwordController,
          label: l.passwordLabel,
          obscureText: true,
          errorText: _form.passwordError == 'errorPasswordShort'
              ? l.errorPasswordShort
              : _form.passwordError == 'errorPasswordWeak'
                  ? l.errorPasswordWeak
                  : null,
          onChanged: (v) => _form.password = v,
        ),
        const SizedBox(height: 16),
        AppTextField(
          controller: _passwordConfirmController,
          label: l.passwordConfirmLabel,
          obscureText: true,
          errorText: _form.passwordError == 'errorPasswordMismatch'
              ? l.errorPasswordMismatch
              : null,
          onChanged: (v) => _form.passwordConfirm = v,
        ),
        const SizedBox(height: 8),
        Text(l.passwordRule, style: Theme.of(context).textTheme.bodySmall),
      ],
    );
  }

  Widget _stepName(AppLocalizations l) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(l.stepName, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 16),
        if (!widget.passwordMode) ...[
          AppTextField(
            controller: _emailController,
            label: l.emailLabel,
            hint: l.emailHint,
            keyboardType: TextInputType.emailAddress,
            errorText: _form.emailError == 'email_invalid'
                ? l.errorEmailInvalid
                : _form.emailError == 'email_required'
                    ? l.errorEmailRequired
                    : null,
            onChanged: (v) => _form.email = v,
          ),
          const SizedBox(height: 16),
        ],
        AppTextField(
          controller: _nameController,
          label: l.nameLabel,
          errorText:
              _form.nameError == 'name_invalid' ? l.errorNameInvalid : null,
          onChanged: (v) => _form.name = v,
        ),
        const SizedBox(height: 16),
        Text(l.genderLabel, style: Theme.of(context).textTheme.bodyMedium),
        DropdownButtonFormField<String>(
          value: _form.gender,
          items: [
            DropdownMenuItem(value: 'male', child: Text(l.genderMale)),
            DropdownMenuItem(value: 'female', child: Text(l.genderFemale)),
            DropdownMenuItem(value: 'other', child: Text(l.genderOther)),
          ],
          onChanged: (v) => setState(() {
            _form.gender = v;
            _form.genderError = null;
          }),
        ),
        if (_form.genderError != null)
          Text(l.errorGenderRequired,
              style: const TextStyle(color: AppColors.danger)),
        const SizedBox(height: 16),
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(l.birthDateLabel),
          subtitle: Text(_form.birthDate == null
              ? l.selectDate
              : AppDateUtils.formatDate(_form.birthDate!,
                  banglaLocale: l.localeName == 'bn')),
          trailing: const Icon(Icons.calendar_month),
          onTap: _pickBirthDate,
        ),
        if (_form.birthDateError != null)
          Text(l.errorAgeUnder18,
              style: const TextStyle(color: AppColors.danger)),
      ],
    );
  }

  Widget _stepBlood(AppLocalizations l) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(l.stepBlood, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 8),
        Text(l.bloodGroupLabel, style: Theme.of(context).textTheme.bodyMedium),
        const SizedBox(height: 16),
        BloodGroupSelector(
          selected: _form.bloodGroup,
          onSelected: (g) => setState(() {
            _form.bloodGroup = g;
            _clearStepError();
          }),
        ),
      ],
    );
  }

  Widget _stepLocation(AppLocalizations l) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(l.stepLocation, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 16),
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(l.districtLabel),
          subtitle: Text(_form.district?.nameBn ?? l.selectDistrict),
          trailing: const Icon(Icons.chevron_right),
          onTap: _pickDistrict,
        ),
        ListTile(
          contentPadding: EdgeInsets.zero,
          enabled: _form.district != null,
          title: Text(l.upazilaLabel),
          subtitle: Text(_form.upazila?.nameBn ?? l.selectUpazila),
          trailing: const Icon(Icons.chevron_right),
          onTap: _form.district == null ? null : _pickUpazila,
        ),
        ListTile(
          contentPadding: EdgeInsets.zero,
          enabled: _form.upazila != null,
          title: Text(l.unionLabel),
          subtitle: Text(_form.unionArea?.nameBn ?? l.selectUnion),
          trailing: const Icon(Icons.chevron_right),
          onTap: _form.upazila == null ? null : _pickUnion,
        ),
        const SizedBox(height: 8),
        AppTextField(
          controller: _villageWardController,
          label: l.regVillageWard,
          onChanged: (v) => _form.villageWard = v,
        ),
      ],
    );
  }

  Widget _stepDonation(AppLocalizations l) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(l.stepDonation, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 16),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(l.availableNow),
          value: _form.isAvailable,
          onChanged: (v) => setState(() => _form.isAvailable = v),
        ),
        const SizedBox(height: 8),
        RadioListTile<bool>(
          contentPadding: EdgeInsets.zero,
          title: Text(l.neverDonated),
          value: true,
          groupValue: _form.neverDonated,
          onChanged: (v) => setState(() {
            _form.neverDonated = v ?? true;
            _clearStepError();
          }),
        ),
        RadioListTile<bool>(
          contentPadding: EdgeInsets.zero,
          title: Text(l.lastDonationQuestion),
          value: false,
          groupValue: _form.neverDonated,
          onChanged: (v) => setState(() {
            _form.neverDonated = v ?? true;
            _clearStepError();
          }),
        ),
        if (!_form.neverDonated)
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text(l.lastDonationDate),
            subtitle: Text(_form.lastDonationDate == null
                ? l.selectDate
                : AppDateUtils.formatDate(_form.lastDonationDate!,
                    banglaLocale: l.localeName == 'bn')),
            trailing: const Icon(Icons.calendar_month),
            onTap: _pickLastDonationDate,
          ),
        const SizedBox(height: 8),
        AppTextField(
          controller: _weightController,
          label: l.weightLabel,
          errorText: _form.weightError == 'weight_invalid'
              ? l.errorWeightInvalid
              : null,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          onChanged: (v) => _form.weightKg = v,
        ),
        if (!_form.neverDonated) ...[
          const SizedBox(height: 12),
          Text(l.regVolumeLabel, style: Theme.of(context).textTheme.bodyMedium),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              for (final ml in const [350, 450])
                ChoiceChip(
                  label: Text('$ml'),
                  selected: _form.donationVolumeMl == ml,
                  onSelected: (v) =>
                      setState(() => _form.donationVolumeMl = v ? ml : null),
                ),
            ],
          ),
        ],
        const SizedBox(height: 12),
        AppTextField(
          controller: _healthNotesController,
          label: l.regHealthNotes,
          maxLength: 500,
          onChanged: (v) => _form.healthNotes = v,
        ),
        const SizedBox(height: 8),
        Text(l.regExercisesLabel,
            style: Theme.of(context).textTheme.bodyMedium),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          children: [
            ChoiceChip(
              label: Text(l.answerYes),
              selected: _form.exercisesRegularly == true,
              onSelected: (_) =>
                  setState(() => _form.exercisesRegularly = true),
            ),
            ChoiceChip(
              label: Text(l.answerNo),
              selected: _form.exercisesRegularly == false,
              onSelected: (_) =>
                  setState(() => _form.exercisesRegularly = false),
            ),
          ],
        ),
      ],
    );
  }

  Widget _stepConsent(AppLocalizations l) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(l.stepConsent, style: Theme.of(context).textTheme.titleLarge),
        const SizedBox(height: 16),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: RichText(
            text: TextSpan(
              style: Theme.of(context).textTheme.bodyMedium,
              children: [
                TextSpan(text: l.consentPrivacy),
                TextSpan(
                  text: ' (${l.privacyPolicy})',
                  style: const TextStyle(
                      color: AppColors.primary, fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ),
          value: _form.consentPrivacy,
          onChanged: (v) => setState(() {
            _form.consentPrivacy = v ?? false;
            _clearStepError();
          }),
        ),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(l.consentDonorListing),
          value: _form.consentDonorListing,
          onChanged: (v) =>
              setState(() => _form.consentDonorListing = v ?? false),
        ),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(l.consentNotifications),
          value: _form.consentNotifications,
          onChanged: (v) =>
              setState(() => _form.consentNotifications = v ?? false),
        ),
        CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(l.consentAge18),
          value: _form.consentAge18,
          onChanged: (v) => setState(() => _form.consentAge18 = v ?? false),
        ),
      ],
    );
  }

  List<String> _stepLabels(AppLocalizations l) {
    if (!widget.passwordMode) {
      return [
        l.regStepName,
        l.regStepBlood,
        l.regStepLocation,
        l.regStepDonation,
        l.regStepConsent
      ];
    }
    return [
      l.regStepCredentials,
      l.regStepName,
      l.regStepBlood,
      l.regStepLocation,
      l.regStepDonation,
      l.regStepConsent,
    ];
  }
}

String _mapError(AppLocalizations l, String? key) {
  switch (key) {
    case 'errorSessionExpired':
      return l.errorSessionExpired;
    case 'errorInvalidArea':
      return l.errorInvalidArea;
    case 'errorValidation':
      return l.errorValidation;
    case 'errorTooManyRequests':
      return l.errorTooManyRequests;
    case 'errorPhoneTaken':
      return l.errorPhoneTaken;
    case 'errorWrongPassword':
      return l.errorWrongPassword;
    case 'errorOtpRequired':
      return l.errorOtpRequired;
    case 'errorNetwork':
      return l.errorNetwork;
    case 'errorUnknown':
      return l.errorUnknown;
    case 'errorSelectBloodGroup':
      return l.errorSelectBloodGroup;
    case 'errorSelectLocation':
      return l.errorSelectLocation;
    case 'errorLastDonationRequired':
      return l.errorLastDonationRequired;
    case 'errorConsentRequired':
      return l.errorConsentRequired;
    default:
      return l.errorGeneric;
  }
}
