<script setup lang="ts">
import BaseCardCommentBox from '@/components/common/cards/BaseCardCommentBox.vue';
import TaskActivityInput from './TaskActivityInput.vue';
import EmailActivityInput from './EmailActivityInput.vue';
import CallActivityInput from './CallActivityInput.vue';
import MessageActivityInput from './MessageActivityInput.vue';
import MeetingActivityInput from './MeetingActivityInput.vue';

import {
  ActivityType,
  type ActivityTypeOption,
  type Card,
  type TiptapContent,
  IntegrationType,
} from '@tillywork/shared';
import { useCardActivitiesService } from '@/services/useCardActivitiesService';
import { useIntegrationsService } from '@/services/useIntegrationsService';
import { useSnackbarStore } from '@/stores/snackbar';

const { card } = defineProps<{
  card: Card;
}>();

const { useCreateActivityMutation } = useCardActivitiesService();
const { mutateAsync: createActivity, isPending: isCreating } =
  useCreateActivityMutation();

// Check Outlook integration status
// Production considerations:
// - Handles loading states to prevent UI flicker
// - Graceful error handling with fallback behavior
// - Reactive updates when integration status changes
// - Prevents user interaction during loading/error states
const { useGetIntegration } = useIntegrationsService();
const {
  data: outlookIntegration,
  isLoading: isCheckingIntegration,
  error: integrationError,
} = useGetIntegration({
  type: IntegrationType.NYLAS,
});

const { showSnackbar } = useSnackbarStore();

const activityType = ref<ActivityType>(ActivityType.COMMENT);

// Check if Outlook is connected with error handling
const isOutlookConnected = computed(() => {
  if (integrationError.value) {
    return false; // Assume not connected if there's an error
  }
  return !!outlookIntegration.value;
});

// Make activityTypes reactive to integration status changes
const activityTypes = computed<ActivityTypeOption[]>(() => [
  {
    name: 'Comment',
    type: ActivityType.COMMENT,
    icon: 'mdi-comment-account',
  },
  {
    name: 'Task',
    type: ActivityType.TASK,
    icon: 'mdi-calendar-check',
  },
  {
    name: 'Email',
    type: ActivityType.EMAIL,
    icon: 'mdi-email',
    disabled: !isOutlookConnected.value,
  },
  {
    name: 'Call',
    type: ActivityType.CALL,
    icon: 'mdi-phone',
  },
  {
    name: 'Message',
    type: ActivityType.MESSAGE,
    icon: 'mdi-message',
  },
  {
    name: 'Meeting',
    type: ActivityType.MEETING,
    icon: 'mdi-laptop-account',
  },
]);

// Watch for activity type changes and prevent email selection if Outlook is not connected
watch(activityType, (newType) => {
  if (
    newType === ActivityType.EMAIL &&
    (!isOutlookConnected.value || isCheckingIntegration.value)
  ) {
    // Reset to comment if user tries to select email when Outlook is not connected or still loading
    activityType.value = ActivityType.COMMENT;
    // Show toast notification with different messages based on state
    let message = 'Please connect Outlook to send emails';
    if (isCheckingIntegration.value) {
      message = 'Please wait while we check your Outlook connection';
    } else if (integrationError.value) {
      message = 'Unable to check Outlook connection. Please try again later.';
    }
    showSnackbar({
      color: 'warning',
      message,
    });
  }
});

function handleSubmit(value: TiptapContent) {
  if (!isCreating.value) {
    createActivity({
      cardId: card.id,
      type: activityType.value,
      content: value,
    }).catch(() => {
      console.error('Something went wrong');
    });
  }
}
</script>

<template>
  <v-card border="thin">
    <v-card-item>
      <v-chip-group v-model="activityType" color="primary" mandatory>
        <template
          v-for="activityTypeOption in activityTypes"
          :key="activityTypeOption.type"
        >
          <v-chip
            density="comfortable"
            :value="activityTypeOption.type"
            :disabled="activityTypeOption.disabled || isCheckingIntegration"
            :color="activityTypeOption.disabled ? 'grey-lighten-1' : 'primary'"
            :loading="
              isCheckingIntegration &&
              activityTypeOption.type === ActivityType.EMAIL
            "
          >
            <template #prepend>
              <v-icon
                :icon="activityTypeOption.icon"
                class="me-2"
                :color="activityTypeOption.disabled ? 'grey' : undefined"
              />
            </template>
            <span class="text-caption">
              {{ activityTypeOption.name }}
              <span
                v-if="activityTypeOption.disabled && !isCheckingIntegration"
                class="text-caption text-grey"
              >
                (Outlook not connected)
              </span>
              <span
                v-else-if="
                  isCheckingIntegration &&
                  activityTypeOption.type === ActivityType.EMAIL
                "
                class="text-caption text-grey"
              >
                (Checking connection...)
              </span>
            </span>
          </v-chip>
        </template>
      </v-chip-group>
    </v-card-item>
    <template v-if="activityType === ActivityType.COMMENT">
      <base-card-comment-box
        @submit="handleSubmit"
        placeholder="Recent updates.. (/ for commands)"
        class="pt-0"
        border="none"
      />
    </template>
    <template v-else-if="activityType === ActivityType.TASK">
      <task-activity-input class="px-4" @submit="handleSubmit" />
    </template>
    <template v-else-if="activityType === ActivityType.EMAIL">
      <email-activity-input
        class="px-4"
        @submit="handleSubmit"
        :to="card.data.email"
        :card="card"
      />
    </template>
    <template v-else-if="activityType === ActivityType.CALL">
      <call-activity-input class="px-4" @submit="handleSubmit" />
    </template>
    <template v-else-if="activityType === ActivityType.MESSAGE">
      <message-activity-input class="px-4" @submit="handleSubmit" />
    </template>
    <template v-else-if="activityType === ActivityType.MEETING">
      <meeting-activity-input class="px-4" @submit="handleSubmit" />
    </template>
  </v-card>
</template>
