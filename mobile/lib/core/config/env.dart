import 'package:flutter/foundation.dart' show kIsWeb;

enum AppFlavor { dev, prod }

class Env {
  const Env._({required this.flavor, required this.apiBaseUrl});

  final AppFlavor flavor;
  final String apiBaseUrl;

  static Env instance = const Env._(
    flavor: AppFlavor.dev,
    apiBaseUrl: 'http://10.0.2.2:4000/api/v1',
  );

  static void init(AppFlavor flavor) {
    final defined = const String.fromEnvironment('API_BASE_URL');
    final fallback =
        kIsWeb ? 'http://localhost:4000/api/v1' : 'http://10.0.2.2:4000/api/v1';
    instance = Env._(
      flavor: flavor,
      apiBaseUrl: defined.isNotEmpty ? defined : fallback,
    );
  }
}
