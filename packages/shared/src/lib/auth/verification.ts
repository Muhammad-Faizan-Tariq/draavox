export type RegisterResponse =
  | { accessToken: string }
  | { error: 'EMAIL_EXISTS' | 'INVALID_INVITE_CODE' }
  | { verificationRequired: true; email: string };

export type VerifyEmailRequest = {
  email: string;
  code: string;
};
