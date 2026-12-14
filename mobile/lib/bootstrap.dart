import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'core/config/env.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'core/network/dio_client.dart';
import 'core/notifications/fcm_service.dart';
import 'core/storage/providers.dart';
import 'core/storage/prefs.dart';
import 'core/storage/secure_storage.dart';
import 'features/auth/data/auth_repository.dart';
import 'features/session/session_controller.dart';

Future<void> bootstrap(AppFlavor flavor) async {
  WidgetsFlutterBinding.ensureInitialized();
  Env.init(flavor);
  await Hive.initFlutter();

  final sharedPreferences = await SharedPreferences.getInstance();
  final prefs = Prefs(sharedPreferences);
  final secure = SecureStorage();
  final dioClient = DioClient(secureStorage: secure);

  // Fails gracefully (dev on desktop / unconfigured project): the app still
  // opens, but OTP login needs Firebase configured first.
  try {
    await Firebase.initializeApp();
    FirebaseMessaging.onBackgroundMessage(fcmBackgroundHandler);
  } catch (_) {
    debugPrint('Firebase not configured yet; OTP login disabled.');
  }

  final session = SessionController(
    AuthRepository(dioClient, secure),
    prefs,
    dioClient,
  );
  unawaited(session.restoreSession());

  runApp(
    ProviderScope(
      overrides: [
        dioClientProvider.overrideWithValue(dioClient),
        prefsProvider.overrideWithValue(prefs),
        sessionProvider.overrideWith((ref) => session),
      ],
      child: const BloodApp(),
    ),
  );
}
