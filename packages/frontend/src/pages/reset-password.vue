<script setup lang="ts">
import ResetPasswordPage from '@/components/common/auth/ResetPasswordPage.vue';
definePage({
  meta: {
    requiresGuest: true,
    hideNavigationDrawer: true,
    requiresPasswordResetCookie: true,
  },
});
</script>

<template>
  <reset-password-page />
</template>
