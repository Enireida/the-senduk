export type Identity = { id: string; email: string };
export type AuthError = 'invalid_credentials' | 'email_taken' | 'weak_password' | 'signup_closed' | 'too_many' | 'unavailable';
export type SignUpResult = { ok: true; next: 'signed_in' | 'check_email' } | { ok: false; error: AuthError };
export type SignInResult = { ok: true } | { ok: false; error: AuthError };
export interface AuthProvider {
  /** Verified on every call; never trusts cookie contents alone. */
  getIdentity(): Promise<Identity | null>;
  signUp(email: string, password: string): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<SignInResult>;
  signOut(): Promise<void>;
  /** Sends a link that leads to the new-password page. Says nothing about whether the address has an account. */
  requestPasswordReset(email: string): Promise<void>;
  /** `token` comes from the link when the provider puts one there; otherwise the link already signed the person in. Other devices are signed out. */
  setPassword(password: string, token: string): Promise<{ ok: true } | { ok: false; error: AuthError | 'reset_expired' }>;
  /** Null when the provider does not offer Google sign-in. */
  googleSignInUrl(callbackUrl: string): Promise<string | null>;
}
export interface SmsSender { send(phone: string, text: string): Promise<void> }
