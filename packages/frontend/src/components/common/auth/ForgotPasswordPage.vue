<script setup lang="ts">
import { useLogo } from '@/composables/useLogo';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';
import validationUtils from '@/utils/validation';
import type { VForm } from 'vuetify/components';
import { setCookie, getCookie } from '@/utils/cookies';

const logo = useLogo();
const route = useRoute('/forgot-password');

const forgotPasswordForm = ref<VForm>();
const email = ref('');
const loading = ref(false);
const successMessage = ref(false);

const { rules } = validationUtils;

// Check if there's a pending password reset email in cookie
onMounted(() => {
  const pendingEmail = getCookie('pending_password_reset_email');
  if (pendingEmail) {
    email.value = pendingEmail;
    successMessage.value = true;
  }
});

const forgotPassword = async () => {
  const isValid = await forgotPasswordForm.value?.validate();
  if (isValid?.valid) {
    try {
      const { forgotPassword } = useAuthStore();

      loading.value = true;
      await forgotPassword(email.value);

      successMessage.value = true;
      setCookie('pending_password_reset_email', email.value);
    } catch (error: any) {
      const { showSnackbar } = useSnackbarStore();

      if (
        error.response?.status === 404 ||
        error.response?.data?.error === 'USER_NOT_FOUND'
      ) {
        showSnackbar({
          message: 'No account found with this email address.',
          color: 'error',
        });
      } else {
        showSnackbar({
          message: 'Something went wrong, please try again.',
          color: 'error',
        });
      }
    } finally {
      loading.value = false;
    }
  }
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
        <v-form ref="forgotPasswordForm" @submit.prevent="forgotPassword">
          <v-card color="transparent" class="pa-4 mx-auto" max-width="470">
            <v-card-text>
              <div v-if="!successMessage">
                <h2 class="text-h5 mb-4">Forgot Password</h2>
                <p class="text-body-2 mb-4">
                  Enter your email address and we'll send you a 6-digit code to
                  reset your password.
                </p>
                <v-text-field
                  v-model="email"
                  label="Email*"
                  required
                  :rules="[rules.required, rules.email]"
                  autofocus
                />
              </div>
              <div v-else>
                <h2 class="text-h5 mb-4">Check your email</h2>
                <p class="text-body-2 mb-4">
                  We've sent a password reset code to
                  <strong>{{ email }}</strong
                  >. Please check your email and follow the instructions.
                </p>
              </div>
            </v-card-text>
            <v-card-actions class="px-4 pt-0" v-if="!successMessage">
              <v-btn class="text-none" to="/login">Back to Login</v-btn>
              <v-spacer />
              <v-btn
                type="submit"
                variant="flat"
                color="primary"
                :loading="loading"
                class="text-none"
              >
                Send Reset Code
              </v-btn>
            </v-card-actions>
            <v-card-actions class="px-4 pt-0" v-else>
              <v-btn class="text-none" to="/login">Back to Login</v-btn>
              <v-spacer />
              <v-btn
                variant="flat"
                color="primary"
                to="/reset-password"
                class="text-none"
              >
                Enter Code
              </v-btn>
            </v-card-actions>
          </v-card>
        </v-form>
      </v-col>
    </v-row>
  </v-container>
</template>
