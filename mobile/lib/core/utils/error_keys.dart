import '../network/api_exception.dart';

/// Maps a backend error code to an ARB error key.
String errorKeyFromApi(ApiException e) {
  switch (e.code.toLowerCase()) {
    case 'request_limit_reached':
      return 'errorRequestLimit';
    case 'invalid_date':
      return 'errorInvalidDate';
    case 'invalid_location':
    case 'invalid_area':
      return 'errorInvalidArea';
    case 'reveal_limit_reached':
      return 'errorRevealLimit';
    case 'contact_not_allowed':
      return 'contactNotAllowed';
    case 'account_suspended':
      return 'errorAccountSuspended';
    case 'account_removed':
      return 'errorAccountRemoved';
    case 'forbidden':
    case 'forbidden_role':
    case 'out_of_scope':
      return 'errorForbidden';
    case 'not_found':
      return 'errorNotFound';
    case 'too_many_requests':
      return 'errorTooManyRequests';
    case 'network_error':
      return 'errorNetwork';
    case 'timeout':
      return 'errorTimeout';
    case 'session_expired':
    case 'unauthorized':
      return 'errorSessionExpired';
    case 'validation_error':
    case 'invalid_location_pair':
      return 'errorValidation';
    default:
      return 'errorGeneric';
  }
}

/// Localizes an ARB error key with a fallback.
String localizeErrorKey(dynamic l, String key) {
  // `l` is AppLocalizations; kept dynamic to avoid an import cycle in tests.
  switch (key) {
    case 'errorRequestLimit':
      return l.errorRequestLimit as String;
    case 'errorInvalidDate':
      return l.errorInvalidDate as String;
    case 'errorInvalidArea':
      return l.errorInvalidArea as String;
    case 'errorRevealLimit':
      return l.errorRevealLimit as String;
    case 'contactNotAllowed':
      return l.contactNotAllowed as String;
    case 'errorAccountSuspended':
      return l.errorAccountSuspended as String;
    case 'errorAccountRemoved':
      return l.errorAccountRemoved as String;
    case 'errorForbidden':
      return l.errorForbidden as String;
    case 'errorNotFound':
      return l.errorNotFound as String;
    case 'errorTooManyRequests':
      return l.errorTooManyRequests as String;
    case 'errorNetwork':
      return l.errorNetwork as String;
    case 'errorTimeout':
      return l.errorTimeout as String;
    case 'errorSessionExpired':
      return l.errorSessionExpired as String;
    case 'errorValidation':
      return l.errorValidation as String;
    case 'savedOffline':
      return l.savedOffline as String;
    default:
      return l.errorGeneric as String;
  }
}
