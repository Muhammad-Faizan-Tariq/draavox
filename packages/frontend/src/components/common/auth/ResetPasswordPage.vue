<script setup lang="ts">
import { useLogo } from '@/composables/useLogo';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';
import validationUtils from '@/utils/validation';
import type { VForm } from 'vuetify/components';
import { getCookie, setCookie } from '@/utils/cookies';

const logo = useLogo();
const route = useRoute('/reset-password');

const resetPasswordForm = ref<VForm>();
const email = ref(
  getCookie('pending_password_reset_email') ||
    (route.query.email as string) ||
    ''
);
const code = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const loading = ref(false);
const showPassword = ref(false);
const showConfirmPassword = ref(false);

const { rules } = validationUtils;

// Route guard handles cookie validation, so we don't need manual check here

const passwordMatchRule = computed(() => {
  return (value: string) => {
    return value === newPassword.value || 'Passwords do not match';
  };
});

const resetPassword = async () => {
  const isValid = await resetPasswordForm.value?.validate();
  if (isValid?.valid) {
    try {
      const { resetPassword } = useAuthStore();

      loading.value = true;
      await resetPassword(email.value, code.value, newPassword.value);

      // Clear the cookie first
      setCookie('pending_password_reset_email', '', -1);

      // Show success message and redirect
      const { showSnackbar } = useSnackbarStore();
      showSnackbar({
        message:
          'Password reset successfully! Please login with your new password.',
        color: 'success',
      });

      // Use window.location for immediate redirect
      setTimeout(() => {
        window.location.href = '/login';
      }, 1000);
    } catch (error: any) {
      loading.value = false;
      const { showSnackbar } = useSnackbarStore();

      if (error.response?.status === 400) {
        showSnackbar({
          message: 'Invalid or expired reset code.',
          color: 'error',
        });
      } else {
        showSnackbar({
          message: 'Something went wrong, please try again.',
          color: 'error',
        });
      }
    }
  }
};

const togglePasswordVisibility = () => {
  showPassword.value = !showPassword.value;
};

const toggleConfirmPasswordVisibility = () => {
  showConfirmPassword.value = !showConfirmPassword.value;
};
</script>

<template>
  <v-container class="fill-height">
    <v-row class="justify-center">
      <v-col cols="12" md="7" lg="5" class="mt-n12">
        <v-img
          :src="logo.getLogoUrlByTheme()"
          alt="dravox"
          width="150"
          class="mx-auto mb-3"
        />
        <v-form ref="resetPasswordForm" @submit.prevent="resetPassword">
          <v-card color="transparent" class="pa-4 mx-auto" max-width="470">
            <v-card-text>
              <h2 class="text-h5 mb-4">Reset Password</h2>
              <p class="text-body-2 mb-4">
                Enter the reset code from your email and your new password.
              </p>
              <v-text-field
                v-model="email"
                label="Email*"
                required
                :rules="[rules.required, rules.email]"
                disabled
                autofocus
              />
              <v-text-field
                v-model="code"
                label="Reset Code*"
                required
                :rules="[rules.required]"
                maxlength="6"
                placeholder="123456"
              />
              <v-text-field
                v-model="newPassword"
                label="New Password*"
                :type="showPassword ? 'text' : 'password'"
                required
                :rules="[rules.required, rules.minLength(6)]"
                :append-inner-icon="showPassword ? 'mdi-eye-off' : 'mdi-eye'"
                @click:append-inner="togglePasswordVisibility"
              />
              <v-text-field
                v-model="confirmPassword"
                label="Confirm New Password*"
                :type="showConfirmPassword ? 'text' : 'password'"
                required
                :rules="[rules.required, passwordMatchRule]"
                :append-inner-icon="
                  showConfirmPassword ? 'mdi-eye-off' : 'mdi-eye'
                "
                @click:append-inner="toggleConfirmPasswordVisibility"
              />
            </v-card-text>
            <v-card-actions class="px-4 pt-0">
              <v-btn class="text-none" to="/login">Back to Login</v-btn>
              <v-spacer />
              <v-btn
                type="submit"
                variant="flat"
                color="primary"
                :loading="loading"
                class="text-none"
              >
                Reset Password
              </v-btn>
            </v-card-actions>
          </v-card>
        </v-form>
      </v-col>
    </v-row>
  </v-container>
</template>
