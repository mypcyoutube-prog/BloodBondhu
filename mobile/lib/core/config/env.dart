enum AppFlavor { dev, prod }

class Env {
  const Env._({required this.flavor, required this.apiBaseUrl});

  final AppFlavor flavor;
  final String apiBaseUrl;

  static Env instance = Env._(
    flavor: AppFlavor.dev,
    apiBaseUrl: 'http://10.0.2.2:4000/api/v1',
  );

  static void init(AppFlavor flavor) {
    instance = flavor == AppFlavor.prod
        ? Env._(
            flavor: flavor,
            apiBaseUrl: const String.fromEnvironment(
              'API_BASE_URL',
              defaultValue: 'https://api.example.com/api/v1',
            ),
          )
        : Env._(
            flavor: flavor,
            apiBaseUrl: const String.fromEnvironment(
              'API_BASE_URL',
              defaultValue: 'http://10.0.2.2:4000/api/v1',
            ),
          );
  }
}
