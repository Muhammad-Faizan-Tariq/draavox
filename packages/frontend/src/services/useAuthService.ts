import { useHttp } from '@/composables/useHttp';
import type {
  CreateUserDto,
  RegisterResponse,
  VerifyEmailRequest,
} from '@tillywork/shared';

export const useAuthService = () => {
  const { sendRequest } = useHttp();

  function login(data: { email: string; password: string }) {
    return sendRequest('/auth/login', {
      method: 'POST',
      data,
    });
  }

  function register(createUserDto: CreateUserDto) {
    return sendRequest<RegisterResponse>('/auth/register', {
      method: 'POST',
      data: createUserDto,
    });
  }

  function registerWithInvite(createUserDto: CreateUserDto) {
    return sendRequest(`/auth/invite/${createUserDto.inviteCode}`, {
      method: 'POST',
      data: createUserDto,
    });
  }

  function joinInvitation(inviteCode: string) {
    return sendRequest(`/auth/invite/${inviteCode}/join`, {
      method: 'POST',
    });
  }

  function verifyEmail(data: VerifyEmailRequest) {
    return sendRequest<RegisterResponse>('/auth/verify-email', {
      method: 'POST',
      data,
    });
  }

  function resendCode(email: string) {
    return sendRequest('/auth/resend-code', {
      method: 'POST',
      data: { email },
    });
  }

  function forgotPassword(email: string) {
    return sendRequest('/auth/forgot-password', {
      method: 'POST',
      data: { email },
    });
  }

  function resetPassword(email: string, code: string, newPassword: string) {
    return sendRequest('/auth/reset-password', {
      method: 'POST',
      data: { email, code, newPassword },
    });
  }

  return {
    login,
    register,
    registerWithInvite,
    joinInvitation,
    verifyEmail,
    resendCode,
    forgotPassword,
    resetPassword,
  };
};
