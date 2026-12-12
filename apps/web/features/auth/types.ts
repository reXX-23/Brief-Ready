export type AuthUser = {
  id: string;
  email: string | null;
  email_confirmed_at: string | null;
  created_at: string | null;
};

export type EmailCodeInput = { email: string };
export type VerifyEmailInput = { email: string; token: string };

// Used only on the server. Never return this contract to browser JavaScript.
export type BackendSession = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: AuthUser;
};
