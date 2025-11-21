<script setup lang="ts">
import BaseThemeSwitch from '../base/BaseThemeSwitch.vue';
import { getConfiguredTimezone } from '@tillywork/shared';
const timezone = getConfiguredTimezone();
</script>

<template>
  <h3>Theme</h3>
  <p class="text-subtitle-2 mb-2 text-color-subtitle">
    Select the theme to use.
  </p>

  <v-divider class="my-6" />

  <base-theme-switch />

  <v-alert class="mt-6" type="info" variant="tonal" density="comfortable">
    Timezone: {{ timezone }}
  </v-alert>
</template>
