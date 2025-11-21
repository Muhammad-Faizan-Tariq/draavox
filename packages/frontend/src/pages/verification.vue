<script setup lang="ts">
import { useAuthService } from '@/services/useAuthService';
import { useSnackbarStore } from '@/stores/snackbar';
import type { VForm } from 'vuetify/components';
import { getCookie, setCookie } from '@/utils/cookies';
import type { RegisterResponse } from '@tillywork/shared';

definePage({
  meta: {
    requiresGuest: true,
    hideNavigationDrawer: true,
  },
});

const form = ref<VForm>();
const loading = ref(false);
const email = ref(getCookie('pending_email') || '');
const code = ref('');

const { verifyEmail, resendCode } = useAuthService();
const { showSnackbar } = useSnackbarStore();

onMounted(() => {
  if (!email.value) {
    window.location.pathname = '/register';
  }
});

async function handleVerify() {
  const isValid = await form.value?.validate();
  if (!isValid?.valid) return;
  try {
    loading.value = true;
    const response = (await verifyEmail({
      email: email.value,
      code: code.value,
    })) as RegisterResponse;
    if ((response as any).error) {
      showSnackbar({ message: 'Invalid or expired code', color: 'error' });
      loading.value = false;
      return;
    }
    setCookie('pending_email', '', -1);
    window.location.pathname = '/';
  } catch (e) {
    loading.value = false;
    showSnackbar({ message: 'Invalid or expired code', color: 'error' });
  }
}

async function handleResend() {
  await resendCode(email.value);
  showSnackbar({ message: 'Code resent to your email', color: 'success' });
}
</script>

<template>
  <v-container class="fill-height">
    <v-row class="justify-center">
      <v-col cols="12" md="7" lg="5" class="mt-n4">
        <v-form ref="form" @submit.prevent="handleVerify">
          <v-card class="px-4 py-2 mx-auto" color="transparent" max-width="470">
            <v-card-title class="text-h6 mb-2">Verify your email</v-card-title>
            <v-card-text class="pb-0">
              <v-text-field
                v-model="email"
                label="Email"
                :rules="[(v) => !!v || 'Required']"
                readonly
                disabled
              />
              <v-text-field
                v-model="code"
                label="Verification code"
                :rules="[(v) => !!v || 'Required']"
              />
              <div class="d-flex align-center">
                <v-btn
                  size="small"
                  variant="text"
                  class="text-none"
                  @click="handleResend"
                  >Resend code</v-btn
                >
                <v-spacer />
                <v-btn type="submit" :loading="loading" class="text-none"
                  >Verify</v-btn
                >
              </div>
            </v-card-text>
          </v-card>
        </v-form>
      </v-col>
    </v-row>
  </v-container>
</template>
