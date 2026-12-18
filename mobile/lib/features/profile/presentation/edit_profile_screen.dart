import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/l10n/app_localizations.dart';
import '../../../core/network/api_exception.dart';
import '../../../core/theme/colors.dart';
import '../../../core/utils/date_utils.dart';
import '../../../core/utils/error_keys.dart';
import '../../../core/utils/phone_utils.dart';
import '../../../core/utils/validators.dart';
import '../../../core/widgets/app_text_field.dart';
import '../../../core/widgets/primary_button.dart';
import '../../session/session_controller.dart';
import '../data/profile_repository.dart';

class EditProfileScreen extends ConsumerStatefulWidget {
  const EditProfileScreen({super.key});

  @override
  ConsumerState<EditProfileScreen> createState() => _EditProfileScreenState();
}

class _EditProfileScreenState extends ConsumerState<EditProfileScreen> {
  late final TextEditingController _nameController;
  late final TextEditingController _phoneController;
  late final TextEditingController _emailController;
  late final TextEditingController _villageController;
  late final TextEditingController _healthNotesController;
  bool? _exercises;
  DateTime? _birthDate;
  DateTime? _lastDonation;
  String? _gender;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final user = ref.read(sessionProvider).user;
    _nameController = TextEditingController(text: user?.name ?? '');
    _phoneController = TextEditingController(
        text: user == null ? '' : '0${PhoneUtils.sanitize(user.phone)}');
    _emailController = TextEditingController(text: user?.email ?? '');
    _villageController = TextEditingController(text: user?.villageWard ?? '');
    _healthNotesController =
        TextEditingController(text: user?.healthNotes ?? '');
    _exercises = user?.exercisesRegularly;
    _birthDate = user?.birthDate;
    _lastDonation = user?.lastDonationDate;
    _gender = user?.gender;
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _villageController.dispose();
    _healthNotesController.dispose();
    super.dispose();
  }

  void _snack(String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _pickBirthDate() async {
    final l = AppLocalizations.of(context)!;
    final picked = await showDatePicker(
      context: context,
      initialDate: _birthDate ?? DateTime(2000),
      firstDate: DateTime(1940),
      lastDate: DateTime.now(),
    );
    if (picked == null) return;
    final error = Validators.birthDate(picked);
    if (error != null) {
      if (!mounted) return;
      _snack(l.errorAgeUnder18);
      return;
    }
    setState(() => _birthDate = picked);
  }

  Future<void> _pickLastDonation() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _lastDonation ?? now,
      firstDate: DateTime(now.year - 10),
      lastDate: now,
    );
    if (picked == null) return;
    setState(() => _lastDonation = picked);
  }

  /// Screen 15: avatar photo change (camera badge under the avatar).
  Future<void> _uploadPhoto() async {
    final l = AppLocalizations.of(context)!;
    try {
      final picker = ImagePicker();
      final picked =
          await picker.pickImage(source: ImageSource.gallery, maxWidth: 1024);
      if (picked == null) return;
      await ref.read(profileRepositoryProvider).uploadPhoto(picked.path);
      await ref.read(sessionProvider.notifier).refreshUser();
      if (!mounted) return;
      _snack(l.saved);
    } on ApiException catch (e) {
      if (!mounted) return;
      _snack(localizeErrorKey(l, errorKeyFromApi(e)));
    } catch (_) {
      if (!mounted) return;
      _snack(l.errorGeneric);
    }
  }

  Future<void> _save() async {
    final l = AppLocalizations.of(context)!;
    final verified = ref.read(sessionProvider).user?.isVerified ?? false;
    if (Validators.name(_nameController.text) != null) {
      _snack(l.errorNameInvalid);
      return;
    }
    setState(() => _saving = true);
    try {
      final repo = ref.read(profileRepositoryProvider);
      await repo.updateProfile({
        'name': _nameController.text.trim(),
        'email': _emailController.text.trim(),
        if (_birthDate != null && !verified)
          'birth_date': AppDateUtils.isoDate(_birthDate!),
        if (_gender != null) 'gender': _gender,
        'village_ward': _villageController.text.trim(),
        'health_notes': _healthNotesController.text.trim(),
        if (_exercises != null) 'exercises_regularly': _exercises,
      });
      if (_lastDonation != null) {
        await repo.setLastDonation(_lastDonation!);
      }
      await ref.read(sessionProvider.notifier).refreshUser();
      if (!mounted) return;
      _snack(l.saved);
      Navigator.of(context).pop();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _saving = false);
      _snack(localizeErrorKey(l, errorKeyFromApi(e)));
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      _snack(l.errorGeneric);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final bangla = Localizations.localeOf(context).languageCode == 'bn';
    // Verified donors see blood group/birth date locked (Screen 15).
    final verified = ref.watch(sessionProvider).user?.isVerified ?? false;

    return Scaffold(
      appBar: AppBar(title: Text(l.editProfile)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Center(
            child: Column(
              children: [
                Stack(
                  children: [
                    CircleAvatar(
                      radius: 40,
                      backgroundColor: AppColors.primarySoft,
                      backgroundImage: ref
                              .watch(sessionProvider)
                              .user
                              ?.photoUrl !=
                          null
                          ? NetworkImage(
                              ref.watch(sessionProvider).user!.photoUrl!)
                          : null,
                      child: ref.watch(sessionProvider).user?.photoUrl == null
                          ? const Icon(Icons.person,
                              color: AppColors.primary, size: 40)
                          : null,
                    ),
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: CircleAvatar(
                        radius: 14,
                        backgroundColor: AppColors.primary,
                        child: const Icon(Icons.camera_alt,
                            size: 14, color: Colors.white),
                      ),
                    ),
                  ],
                ),
                TextButton(
                  onPressed: _uploadPhoto,
                  child: Text(l.changePhoto),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          AppTextField(
            controller: _nameController,
            label: l.nameLabel,
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _phoneController,
            label: l.phoneLabel,
            readOnly: true,
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _emailController,
            label: l.emailLabel,
            hint: l.emailOptional,
            keyboardType: TextInputType.emailAddress,
          ),
          const SizedBox(height: 12),
          Card(
            child: ListTile(
              title: Text(l.birthDateLabel),
              subtitle: Text(_birthDate == null
                  ? '-'
                  : AppDateUtils.formatDob(_birthDate!)),
              trailing: Icon(
                verified ? Icons.lock_outline : Icons.calendar_month,
                color: verified ? Colors.grey : null,
              ),
              onTap: verified ? null : _pickBirthDate,
            ),
          ),
          Card(
            child: ListTile(
              title: Text(l.lastDonationDate),
              subtitle: Text(_lastDonation == null
                  ? l.neverDonated
                  : AppDateUtils.formatDate(_lastDonation!,
                      banglaLocale: bangla)),
              trailing: const Icon(Icons.calendar_month),
              onTap: _pickLastDonation,
            ),
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _villageController,
            label: l.regVillageWard,
            hint: l.optionalField,
          ),
          const SizedBox(height: 12),
          AppTextField(
            controller: _healthNotesController,
            label: l.regHealthNotes,
            hint: l.optionalField,
            maxLength: 500,
            maxLines: 3,
          ),
          const SizedBox(height: 12),
          Text(l.regExercisesLabel, style: Theme.of(context).textTheme.bodyMedium),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              ChoiceChip(
                label: Text(l.answerYes),
                selected: _exercises == true,
                onSelected: (_) => setState(() => _exercises = true),
              ),
              ChoiceChip(
                label: Text(l.answerNo),
                selected: _exercises == false,
                onSelected: (_) => setState(() => _exercises = false),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(l.genderLabel, style: Theme.of(context).textTheme.bodyMedium),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              for (final entry in {
                'male': l.genderMale,
                'female': l.genderFemale,
                'other': l.genderOther,
              }.entries)
                ChoiceChip(
                  label: Text(
                    entry.value,
                    style: TextStyle(
                      color: _gender == entry.key
                          ? Colors.white
                          : AppColors.textBody,
                    ),
                  ),
                  selectedColor: AppColors.brand,
                  backgroundColor: AppColors.brandTint,
                  selected: _gender == entry.key,
                  onSelected: (_) => setState(() => _gender = entry.key),
                ),
            ],
          ),
        ],
      ),
    bottomNavigationBar: Padding(
      padding: EdgeInsets.only(
        left: 16,
        right: 16,
        top: 8,
        bottom: MediaQuery.of(context).padding.bottom + 12,
      ),
      child: PrimaryButton(
        label: l.save,
        loading: _saving,
        onPressed: _save,
        tone: PrimaryButtonTone.primary,
      ),
    ),
  );
}
}
