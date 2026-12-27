export type Identity = { id: string; email: string };
export type AuthError = 'invalid_credentials' | 'email_taken' | 'weak_password' | 'unavailable';
export type SignUpResult = { ok: true; next: 'signed_in' | 'check_email' } | { ok: false; error: AuthError };
export type SignInResult = { ok: true } | { ok: false; error: AuthError };
export interface AuthProvider {
  /** Verified on every call; never trusts cookie contents alone. */
  getIdentity(): Promise<Identity | null>;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<SignInResult>;
  signOut(): Promise<void>;
  /** Null when the provider does not offer Google sign-in. */
  googleSignInUrl(callbackUrl: string): Promise<string | null>;
}
export interface SmsSender { send(phone: string, text: string): Promise<void> }
