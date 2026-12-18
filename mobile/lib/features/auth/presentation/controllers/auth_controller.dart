import 'dart:async';

import 'package:firebase_auth/firebase_auth.dart' as fa;
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/api_exception.dart';
import '../../../../core/network/dio_client.dart';
import '../../../../core/notifications/fcm_service.dart';
import '../../../../core/notifications/push_rationale.dart';
import '../../../../core/storage/prefs.dart';
import '../../../../core/storage/providers.dart';
import '../../../../core/storage/secure_storage.dart';
import '../../../../core/utils/phone_utils.dart';
import '../../../../core/utils/validators.dart';
import '../../../auth/data/auth_repository.dart';
import '../../../session/session_controller.dart';

enum AuthPhase {
  idle,
  sendingOtp,
  awaitingOtp,
  verifying,
  awaitingTwofa,
  submitting
}

class AuthState {
  const AuthState({
    this.phase = AuthPhase.idle,
    this.phone = '',
    this.resendIn = 0,
    this.errorKey,
  });

  final AuthPhase phase;
  final String phone;
  final int resendIn;
  final String? errorKey;

  bool get busy =>
      phase == AuthPhase.sendingOtp ||
      phase == AuthPhase.verifying ||
      phase == AuthPhase.submitting;

  bool get canResend => !busy && resendIn == 0 && phone.isNotEmpty;

  AuthState copyWith({
    AuthPhase? phase,
    String? phone,
    int? resendIn,
    String? errorKey,
    bool clearError = false,
  }) {
    return AuthState(
      phase: phase ?? this.phase,
      phone: phone ?? this.phone,
      resendIn: resendIn ?? this.resendIn,
      errorKey: clearError ? null : (errorKey ?? this.errorKey),
    );
  }
}

enum AuthOutcome { home, register }

/// Maps backend / Firebase failures to ARB error keys so screens never
/// show raw strings.
class AuthErrorMapper {
  const AuthErrorMapper._();

  static String fromApiCode(String code) {
    switch (code.toUpperCase()) {
      case 'SESSION_EXPIRED':
      case 'REGISTRATION_TOKEN_INVALID':
      case 'UNAUTHORIZED':
        return 'errorSessionExpired';
      case 'TOO_MANY_REQUESTS':
        return 'errorTooManyRequests';
      case 'ACCOUNT_SUSPENDED':
        return 'errorAccountSuspended';
      case 'ACCOUNT_REMOVED':
        return 'errorAccountRemoved';
      case 'INVALID_CREDENTIALS':
      case 'WRONG_PASSWORD':
        return 'errorWrongPassword';
      case 'PHONE_ALREADY_REGISTERED':
        return 'errorPhoneTaken';
      case 'EMAIL_ALREADY_REGISTERED':
        return 'errorEmailTaken';
      case 'OTP_REQUIRED':
        return 'errorOtpRequired';
      case 'OTP_INVALID':
      case 'OTP_EXPIRED':
        return 'wrongOtp';
      case 'SMS_NOT_CONFIGURED':
      case 'EMAIL_NOT_CONFIGURED':
      case 'EMAIL_SEND_FAILED':
        return 'smsNotConfigured';
      case 'INVALID_AREA':
        return 'errorInvalidArea';
      case 'VALIDATION_ERROR':
        return 'errorValidation';
      case 'NETWORK_ERROR':
        return 'errorNetwork';
      case 'TIMEOUT':
        return 'errorTimeout';
      default:
        return 'errorUnknown';
    }
  }

  static String fromFirebaseCode(String code) {
    switch (code) {
      case 'invalid-phone-number':
        return 'errorPhoneInvalid';
      case 'invalid-verification-code':
      case 'invalid-verification-id':
        return 'wrongOtp';
      case 'too-many-requests':
        return 'errorTooManyRequests';
      case 'network-request-failed':
        return 'errorNetwork';
      default:
        return 'errorUnknown';
    }
  }
}

class AuthController extends StateNotifier<AuthState> {
  AuthController(this._repo, this._session, this._dio, this._prefs)
      : super(const AuthState());

  final AuthRepository _repo;
  final SessionController _session;
  final DioClient _dio;
  final Prefs _prefs;

  Timer? _resendTimer;
  String? _verificationId;
  String? _login2faToken;
  StreamSubscription<String>? _tokenRefreshSub;

  @override
  void dispose() {
    _resendTimer?.cancel();
    _tokenRefreshSub?.cancel();
    super.dispose();
  }

  Future<void> sendOtp(String rawPhone) async {
    final digits = rawPhone.trim();
    if (!PhoneUtils.isValidBdMobile(digits)) {
      state =
          state.copyWith(phase: AuthPhase.idle, errorKey: 'errorPhoneInvalid');
      return;
    }
    final e164 = PhoneUtils.toE164(digits);
    state = state.copyWith(
      phase: AuthPhase.sendingOtp,
      phone: PhoneUtils.sanitize(digits),
      clearError: true,
      resendIn: 60,
    );
    _startResendTimer();
    await fa.FirebaseAuth.instance.verifyPhoneNumber(
      phoneNumber: e164,
      timeout: const Duration(seconds: 60),
      verificationCompleted: (credential) {
        unawaited(_onCredential(credential));
      },
      verificationFailed: (e) {
        state = state.copyWith(
          phase: AuthPhase.idle,
          errorKey: AuthErrorMapper.fromFirebaseCode(e.code),
        );
      },
      codeSent: (verificationId, _) {
        _verificationId = verificationId;
        state = state.copyWith(phase: AuthPhase.awaitingOtp);
      },
      codeAutoRetrievalTimeout: (verificationId) {
        _verificationId = verificationId;
      },
    );
  }

  Future<AuthOutcome?> verifyOtp(String code) async {
    final value = code.trim();
    if (value.length != 6 || int.tryParse(value) == null) {
      state = state.copyWith(errorKey: 'errorOtpInvalid');
      return null;
    }
    final verificationId = _verificationId;
    if (verificationId == null) {
      state = state.copyWith(errorKey: 'errorSessionExpired');
      return null;
    }
    final credential = fa.PhoneAuthProvider.credential(
        verificationId: verificationId, smsCode: value);
    return _onCredential(credential);
  }

  Future<AuthOutcome?> _onCredential(fa.AuthCredential credential) async {
    state = state.copyWith(phase: AuthPhase.verifying, clearError: true);
    try {
      final userCred =
          await fa.FirebaseAuth.instance.signInWithCredential(credential);
      final idToken = await userCred.user?.getIdToken();
      if (idToken == null) {
        state = state.copyWith(phase: AuthPhase.idle, errorKey: 'errorUnknown');
        return null;
      }
      final result = await _repo.verifyIdToken(idToken);
      if (result.isNewUser) {
        state = state.copyWith(phase: AuthPhase.idle, clearError: true);
        return AuthOutcome.register;
      }
      await _session.onLoginSuccess(result.user!);
      unawaited(_registerFcmToken());
      state = state.copyWith(phase: AuthPhase.idle, clearError: true);
      return AuthOutcome.home;
    } on fa.FirebaseAuthException catch (e) {
      state = state.copyWith(
        phase: AuthPhase.idle,
        errorKey: AuthErrorMapper.fromFirebaseCode(e.code),
      );
      return null;
    } on ApiException catch (e) {
      state = state.copyWith(
        phase: AuthPhase.idle,
        errorKey: AuthErrorMapper.fromApiCode(e.code),
      );
      return null;
    } catch (_) {
      state = state.copyWith(phase: AuthPhase.idle, errorKey: 'errorUnknown');
      return null;
    }
  }

  /// Identifier (phone or email) + password login for the OTP-disabled mode.
  Future<AuthOutcome?> loginWithPassword(
      String rawIdentifier, String password) async {
    final value = rawIdentifier.trim();
    final isEmail = value.contains('@');
    final identifier = isEmail ? value.toLowerCase() : PhoneUtils.toE164(value);
    if (!isEmail && !PhoneUtils.isValidBdMobile(value)) {
      state =
          state.copyWith(phase: AuthPhase.idle, errorKey: 'errorPhoneInvalid');
      return null;
    }
    if (isEmail && Validators.email(value) != null) {
      state =
          state.copyWith(phase: AuthPhase.idle, errorKey: 'errorEmailInvalid');
      return null;
    }
    if (password.isEmpty) {
      state = state.copyWith(
          phase: AuthPhase.idle, errorKey: 'errorPasswordRequired');
      return null;
    }
    state = state.copyWith(phase: AuthPhase.verifying, clearError: true);
    try {
      final user = await _repo.loginWithPassword(identifier, password);
      await _session.onLoginSuccess(user);
      unawaited(_registerFcmToken());
      state = state.copyWith(phase: AuthPhase.idle, clearError: true);
      return AuthOutcome.home;
    } on Login2faRequired catch (e) {
      _login2faToken = e.loginToken;
      state = state.copyWith(phase: AuthPhase.awaitingTwofa, clearError: true);
      return null;
    } on ApiException catch (e) {
      state = state.copyWith(
        phase: AuthPhase.idle,
        errorKey: AuthErrorMapper.fromApiCode(e.code),
      );
      return null;
    } catch (_) {
      state = state.copyWith(phase: AuthPhase.idle, errorKey: 'errorUnknown');
      return null;
    }
  }

  /// Cancels the two-factor challenge and goes back to the password form.
  void resetTwofa() {
    _login2faToken = null;
    if (state.phase == AuthPhase.awaitingTwofa) {
      state = state.copyWith(phase: AuthPhase.idle, clearError: true);
    }
  }

  /// Second step of the moderator+ two-factor login on a new device.
  Future<AuthOutcome?> verifyTwoFactor(String code) async {
    final token = _login2faToken;
    if (token == null || token.isEmpty) {
      state = state.copyWith(
          phase: AuthPhase.idle, errorKey: 'errorSessionExpired');
      return null;
    }
    final value = code.trim();
    if (value.length < 4 || int.tryParse(value) == null) {
      state = state.copyWith(errorKey: 'errorOtpInvalid');
      return null;
    }
    state = state.copyWith(phase: AuthPhase.verifying, clearError: true);
    try {
      final user = await _repo.verifyTwoFactor(token, value);
      _login2faToken = null;
      await _session.onLoginSuccess(user);
      unawaited(_registerFcmToken());
      state = state.copyWith(phase: AuthPhase.idle, clearError: true);
      return AuthOutcome.home;
    } on ApiException catch (e) {
      state = state.copyWith(
        phase: AuthPhase.idle,
        errorKey: AuthErrorMapper.fromApiCode(e.code),
      );
      return null;
    } catch (_) {
      state = state.copyWith(phase: AuthPhase.idle, errorKey: 'errorUnknown');
      return null;
    }
  }

  Future<AuthOutcome> register(Map<String, dynamic> payload) async {
    state = state.copyWith(phase: AuthPhase.submitting, clearError: true);
    try {
      final user = await _repo.register(payload);
      await _session.onLoginSuccess(user);
      unawaited(_registerFcmToken());
      state = state.copyWith(phase: AuthPhase.idle);
      return AuthOutcome.home;
    } on ApiException catch (e) {
      state = state.copyWith(
        phase: AuthPhase.idle,
        errorKey: AuthErrorMapper.fromApiCode(e.code),
      );
      rethrow;
    }
  }

  Future<void> logout() => _session.logout();

  Future<void> _registerFcmToken() async {
    try {
      if (!_prefs.pushEnabled) return;
      // Android 13+: the "why" explanation shows before the OS dialog.
      final granted = await FcmService.requestPermissionWithRationale(
        showPushRationale,
      );
      if (!granted) return;
      final fcm = FirebaseMessaging.instance;
      final token = await fcm.getToken();
      if (token != null && token.isNotEmpty) {
        await _repo.saveFcmToken(token);
      }
      _tokenRefreshSub ??= fcm.onTokenRefresh.listen((token) {
        if (token.isNotEmpty) {
          unawaited(_repo.saveFcmToken(token).catchError((_) {}));
        }
      });
    } catch (_) {
      // Push is optional: never block login or registration on FCM errors.
    }
  }

  void _startResendTimer() {
    _resendTimer?.cancel();
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (state.resendIn <= 1) {
        timer.cancel();
        state = state.copyWith(resendIn: 0);
      } else {
        state = state.copyWith(resendIn: state.resendIn - 1);
      }
    });
  }
}

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(ref.watch(dioClientProvider), SecureStorage());
});

final authControllerProvider =
    StateNotifierProvider<AuthController, AuthState>((ref) {
  return AuthController(
    ref.watch(authRepositoryProvider),
    ref.watch(sessionProvider.notifier),
    ref.watch(dioClientProvider),
    ref.watch(prefsProvider),
  );
});
