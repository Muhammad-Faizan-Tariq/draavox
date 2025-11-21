<script setup lang="ts">
import ForgotPasswordPage from '@/components/common/auth/ForgotPasswordPage.vue';
definePage({
  meta: {
    requiresGuest: true,
    hideNavigationDrawer: true,
  },
});
</script>

<template>
  <forgot-password-page />
</template>


