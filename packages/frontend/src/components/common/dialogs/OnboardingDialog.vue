<script setup lang="ts">
import { useUsersService } from '@/services/useUsersService';
import { useWorkspacesService } from '@/services/useWorkspacesService';
import { useLogo } from '@/composables/useLogo';
import { useAuthStore } from '@/stores/auth';
import { useSnackbarStore } from '@/stores/snackbar';
import CreateWorkspaceForm from '@/components/common/workspaces/CreateWorkspaceForm.vue';
import { useDialogStore } from '@/stores/dialog';
import { WorkspaceTypes, type Workspace } from '@tillywork/shared';
import { DIALOGS } from './types';
import { useStateStore } from '@/stores/state';
import posthog from 'posthog-js';

const logo = useLogo();

const authStore = useAuthStore();
const { user } = storeToRefs(authStore);
const { showSnackbar } = useSnackbarStore();
const dialog = useDialogStore();
const { setSpaceExpansionState, navigateToLastList } = useStateStore();

const workspacesService = useWorkspacesService();
const usersService = useUsersService();

const createWorkspaceMutation = workspacesService.useCreateWorkspaceMutation();
const updateUserMutation = usersService.updateUserMutation();

const currentDialogIndex = computed(() =>
  dialog.getDialogIndex(DIALOGS.ONBOARDING)
);

const onboardingSteps = ref([
  'Get started',
  'Using Dravox',
  'Create workspace',
]);
const currentStep = ref(1);
// whether the user accepted terms and conditions on step 1
const acceptedTnC = ref(false);
// whether to show the full T&C dialog
const showTnC = ref(false);

const modules = [
  // WorkspaceTypes.PROJECT_MANAGEMENT, // PM disabled
  WorkspaceTypes.CRM,
  WorkspaceTypes.AGILE_PROJECTS,
];
const selectedModules = ref(0); // Now points to CRM (index 0)
const selectedModuleName = computed(() => modules[selectedModules.value]);

function submitStepTwo() {
  posthog.capture('Onboarding', { step: 2, value: selectedModuleName.value });

  updateUserMutation.mutate({
    ...user.value,
    onboarding: {
      usingFor: [selectedModuleName.value],
    },
  });
  nextStep();
}

function nextStep() {
  currentStep.value++;
}

async function createWorkspace(createWorkspaceDto: Partial<Workspace>) {
  createWorkspaceMutation
    .mutateAsync(createWorkspaceDto)
    .then((workspace) => {
      posthog.capture('Onboarding', { step: 3, value: workspace.type });

      dialog.closeDialog(currentDialogIndex.value);
      switch (workspace.type) {
        case WorkspaceTypes.PROJECT_MANAGEMENT:
          setSpaceExpansionState(workspace.id, [workspace.spaces[0].id]);
          break;
        case WorkspaceTypes.CRM:
        default:
          break;
      }

      navigateToLastList();
    })
    .catch(() => {
      showSnackbar({
        message: 'Something went wrong, please try again.',
        color: 'error',
        timeout: 5000,
      });
    });
}

function handleBeforeUnload(e: BeforeUnloadEvent) {
  // If the onboarding dialog is open, warn the user before closing or reloading
  if (currentDialogIndex.value !== -1) {
    e.preventDefault();
    e.returnValue = '';
    return '';
  }
}

onMounted(() => {
  posthog.capture('Onboarding', { step: 1 });
  window.addEventListener('beforeunload', handleBeforeUnload);
});

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload);
});

const isCreating = computed(() => createWorkspaceMutation.isPending.value);
</script>

<template>
  <v-card class="onboarding-dialog" color="dialog" elevation="12" border="thin">
    <v-card-text class="pt-0">
      <v-stepper
        v-model="currentStep"
        :items="onboardingSteps"
        hide-actions
        bg-color="dialog"
      >
        <template #item.1>
          <v-img
            :src="logo.getLogoUrlByTheme()"
            width="180"
            class="mx-auto mb-12"
          />
          <h3 class="text-center">Let's get you started using Dravox</h3>
          <p class="text-caption text-center">Estimated time: 30 seconds</p>

          <div class="text-center mt-6">
            <v-row class="d-flex align-center justify-center">
              <v-col cols="12" class="text-center">
                <div class="text-caption mb-3">
                  Please read and accept the Terms & Conditions before
                  continuing.
                </div>
                <v-btn
                  variant="text"
                  size="small"
                  class="mb-4"
                  @click.prevent="() => (showTnC = true)"
                  >Read Terms & Conditions</v-btn
                >
                <div class="tnc-container d-flex justify-center">
                  <v-checkbox
                    v-model="acceptedTnC"
                    :label="`I agree to the Terms & Conditions and Privacy Policy`"
                    hide-details
                  />
                </div>
              </v-col>
              <v-col cols="12" class="text-center mt-2">
                <v-btn
                  variant="flat"
                  size="large"
                  class="text-body-1"
                  :disabled="!acceptedTnC"
                  @click="nextStep"
                  >Start</v-btn
                >
              </v-col>
            </v-row>

            <!-- Terms & Conditions Dialog -->
            <v-dialog v-model="showTnC" width="700">
              <v-card color="dialog" elevation="6">
                <v-card-title>Terms & Conditions</v-card-title>
                <v-card-text style="max-height: 60vh; overflow-y: auto">
                  <p>
                    <strong>1. Acceptance of Terms</strong><br />By creating an
                    account or using this CRM you agree to these Terms &
                    Conditions.
                  </p>
                  <p>
                    <strong>2. Account & Access</strong><br />You are
                    responsible for keeping your account credentials secure and
                    for all activity under your account.
                  </p>
                  <p>
                    <strong>3. Data Ownership & Privacy</strong><br />You retain
                    ownership of the data you upload. We may store, process, and
                    back up your data to provide the service.
                  </p>
                  <p>
                    <strong>4. Acceptable Use</strong><br />Prohibited: illegal
                    activity, spamming, harassment, scraping, reverse
                    engineering, or interfering with the service.
                  </p>
                  <p>
                    <strong>5. Third-Party Integrations</strong
                    ><br />Integrations are provided for convenience. You are
                    responsible for complying with third-party terms.
                  </p>
                  <p>
                    <strong>6. Fees & Billing</strong><br />Paid features
                    require timely payment. Nonpayment may suspend or terminate
                    access.
                  </p>
                  <p>
                    <strong>7. Suspension & Termination</strong><br />We may
                    suspend or terminate accounts that violate these terms or
                    for security reasons.
                  </p>
                  <p>
                    <strong>8. Warranty Disclaimer</strong><br />The service is
                    provided "as is". We disclaim all warranties to the maximum
                    extent permitted by law.
                  </p>
                  <p>
                    <strong>9. Limitation of Liability</strong><br />We are not
                    liable for indirect, incidental, or consequential damages.
                    Our aggregate liability is limited to fees paid in the prior
                    6 months.
                  </p>
                  <p>
                    <strong>10. Changes to Terms</strong><br />We may update
                    these Terms. Continued use after notice constitutes
                    acceptance.
                  </p>
                  <p>
                    <strong>11. Contact</strong><br />For questions, contact:
                    <code>info@dravoxtech.com</code>
                  </p>
                </v-card-text>
                <v-card-actions class="px-6 pb-4">
                  <v-spacer />
                  <v-btn variant="text" @click="showTnC = false">Close</v-btn>
                </v-card-actions>
              </v-card>
            </v-dialog>
          </div>
        </template>
        <template #item.2>
          <v-img
            :src="logo.getLogoUrlByTheme()"
            width="180"
            class="mx-auto mb-12"
          />
          <h3 class="text-center">What do you want to use Dravox for?</h3>
          <p class="text-caption text-center">Pick one that applies</p>
          <v-container fluid>
            <v-row>
              <v-col class="ga-12 pt-12">
                <v-item-group
                  v-model="selectedModules"
                  class="d-flex justify-center ga-12"
                >
                  <!-- <v-item #="{ isSelected, toggle }">
                    <v-card
                      color="transparent"
                      class="fill-height text-center py-4 border-thin user-select-none"
                      width="200"
                      @click="toggle"
                      :class="!isSelected ? 'border-thin' : ''"
                    >
                      <v-icon
                        icon="mdi-check-circle"
                        color="primary"
                        class="position-absolute"
                        style="top: 5px; right: 5px"
                        v-if="isSelected"
                      />
                      <v-card-title class="pb-0">
                        <v-icon
                          size="40"
                          :icon="
                            isSelected
                              ? 'mdi-timeline-check'
                              : 'mdi-timeline-check-outline'
                          "
                          class="mb-6"
                        />
                        <p class="text-body-1">Project Management</p>
                      </v-card-title>
                      <v-card-text class="text-caption">
                        General business projects
                      </v-card-text>
                    </v-card>
                  </v-item> -->
                  <v-item #="{ isSelected, toggle }">
                    <v-card
                      color="transparent"
                      class="fill-height text-center py-4 border-thin user-select-none"
                      width="200"
                      @click="toggle"
                      :class="!isSelected ? 'border-thin' : ''"
                    >
                      <v-icon
                        icon="mdi-check-circle"
                        color="primary"
                        class="position-absolute"
                        style="top: 5px; right: 5px"
                        v-if="isSelected"
                      />
                      <v-card-title class="pb-0">
                        <v-icon
                          size="40"
                          :icon="
                            isSelected
                              ? 'mdi-handshake'
                              : 'mdi-handshake-outline'
                          "
                          class="mb-6"
                        />
                        <p class="text-body-1">Sales CRM</p>
                      </v-card-title>
                      <v-card-text class="text-caption">
                        Marketing and sales work
                      </v-card-text>
                    </v-card>
                  </v-item>
                  <!-- <v-item #="{ isSelected, toggle }">
                    <v-card
                      color="transparent"
                      class="fill-height text-center py-4 border-thin user-select-none"
                      width="200"
                      @click="toggle"
                      :class="!isSelected ? 'border-thin' : ''"
                    >
                      <v-icon
                        icon="mdi-check-circle"
                        color="primary"
                        class="position-absolute"
                        style="top: 5px; right: 5px"
                        v-if="isSelected"
                      />
                      <v-card-title class="pb-0">
                        <v-icon
                          size="40"
                          :icon="
                            isSelected
                              ? 'mdi-application-braces'
                              : 'mdi-application-braces-outline'
                          "
                          class="mb-6"
                        />
                        <p class="text-body-1">Agile Projects</p>
                      </v-card-title>
                      <v-card-text class="text-caption">
                        Product and sprints
                      </v-card-text>
                    </v-card>
                  </v-item> -->
                </v-item-group>
                <div class="text-center mt-12">
                  <v-btn
                    variant="flat"
                    size="large"
                    class="text-body-1"
                    @click="submitStepTwo"
                    >Next</v-btn
                  >
                </div>
              </v-col>
            </v-row>
          </v-container>
        </template>
        <template #item.3>
          <v-img
            :src="logo.getLogoUrlByTheme()"
            width="180"
            class="mx-auto mb-12"
          />
          <h3 class="text-center">Create a workspace</h3>
          <p class="text-caption text-center">
            Workspaces hold your work for a certain app
          </p>
          <p class="text-caption text-center mb-0">
            (You can create workspaces at any time)
          </p>

          <create-workspace-form
            @submit="createWorkspace"
            :loading="createWorkspaceMutation.isPending.value"
            :data="{
              type: selectedModuleName || WorkspaceTypes.CRM,
            }"
          />

          <!-- Persistent creating workspace dialog -->
          <v-dialog v-model="isCreating" persistent width="400">
            <v-card color="dialog" elevation="6" class="pa-6">
              <div class="d-flex flex-column align-center">
                <v-progress-circular indeterminate size="48" />
                <p class="text-body-1 mt-4">
                  Workspace is being created. This may take a moment — please
                  keep this page open.
                </p>
              </div>
            </v-card>
          </v-dialog>
        </template>
      </v-stepper>
    </v-card-text>
  </v-card>
</template>

<style lang="scss">
.onboarding-dialog .v-stepper-header {
  box-shadow: none;
}

.tnc-container {
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
