<script setup lang="ts">
import { useAuthStore } from '@/stores/auth';
import type { NavigationMenuItem } from '@/components/common/navigation/types';
import { useHideNavigationDrawer } from '@/composables/useHideNavigationDrawer';
import { useLogo } from '@/composables/useLogo';
import NavigationWorkspaceSelector from '@/components/common/navigation/NavigationWorkspaceSelector.vue';
import UserMenu from '@/components/common/navigation/UserMenu.vue';
import { useStateStore } from '@/stores/state';
import { useNotificationStore } from '@/stores/notification';
import { useCrm } from '@/composables/useCrm';
import { type CardType } from '@tillywork/shared';
import { useDisplay } from 'vuetify';
import { useQueryStore } from '@/stores/query';
import { useDialogStore } from '@/stores/dialog';
import { DIALOGS, UpsertDialogMode } from '@/components/common/dialogs/types';
import { useSnackbarStore } from '@/stores/snackbar';

const { isRailFrozen } = storeToRefs(useStateStore());
const { toggleFreezeRail } = useStateStore();

const authStore = useAuthStore();
const { isAuthenticated } = authStore;
const { hideNavigationDrawer } = useHideNavigationDrawer();
const navigationDrawer = ref(true);
const isRail = ref(true);
const logo = useLogo();
const { mdAndDown } = useDisplay();

const { unreadNotifications } = storeToRefs(useNotificationStore());
const { lists, getListByCardType } = useCrm();
const { cardTypes } = storeToRefs(useQueryStore());
const { workspace } = storeToRefs(useAuthStore());
const dialog = useDialogStore();

// Ref to control menu state
const menuRefs = ref<Record<string, boolean>>({});
const boardsScrollContainer = ref<HTMLElement>();

// Watch for menu changes to freeze rail (like workspace menu)
watch(
  () => Object.values(menuRefs.value).some((open) => open),
  () => {
    toggleFreezeRail();
  }
);

// Watch for any dialog changes to freeze rail
watch(
  () => dialog.dialogs.length > 0,
  (hasOpenDialogs) => {
    if (hasOpenDialogs) {
      // Any dialog opened - freeze rail to prevent sidebar from closing
      if (!isRailFrozen.value) {
        toggleFreezeRail();
      }
    } else {
      // All dialogs closed - unfreeze rail
      if (isRailFrozen.value) {
        toggleFreezeRail();
      }
    }
  }
);

// Helper function to get icon for card type
function getCardTypeIcon(cardType: CardType): string {
  switch (cardType.name.toLowerCase()) {
    case 'contact':
      return 'mdi-account-group';
    case 'company':
      return 'mdi-factory';
    case 'deal':
      return 'mdi-handshake';
    case 'task':
      return 'mdi-clipboard-list';
    case 'lead':
      return 'mdi-account-plus';
    case 'purchase':
      return 'mdi-cart';
    default:
      return 'mdi-card-outline';
  }
}

const navigationMenuItems = computed<NavigationMenuItem[]>(() => {
  const items: NavigationMenuItem[] = [
    {
      icon: 'mdi-inbox',
      title: 'Inbox',
      route: '/inbox',
      activeOnExactMatch: true,
      appendText:
        unreadNotifications.value && unreadNotifications.value > 0
          ? unreadNotifications.value.toString()
          : undefined,
    },
    {
      icon: 'mdi-draw',
      title: 'Whiteboard',
      route: '/whiteboard',
      activeOnExactMatch: true,
    },
  ];

  if (isAuthenticated()) {
    items.push({
      icon: 'mdi-clipboard-list',
      title: 'Tasks',
      route: '/crm/tasks',
    });
    items.push({
      icon: 'mdi-file-document-edit',
      title: 'Quotations',
      route: '/crm/quotations',
    });
    items.push({
      icon: 'mdi-form-select',
      title: 'Forms',
      route: '/crm/forms',
    });
    items.push({
      icon: 'mdi-bug',
      title: 'Feedback',
      route: undefined,
      onClick: () => openFeedbackDialog(),
    });
  }

  return items;
});

const salesMenuItems = computed<NavigationMenuItem[]>(() => {
  const items: NavigationMenuItem[] = [];

  if (isAuthenticated() && cardTypes.value) {
    // Create navigation items for each card type
    cardTypes.value.forEach((cardType) => {
      // Try to find a list for this card type
      const correspondingList = getListByCardType(cardType);

      if (correspondingList) {
        // If we have a list, use its slug for the route
        items.push({
          icon: correspondingList.icon || getCardTypeIcon(cardType),
          title: correspondingList.name,
          route: `/crm/${correspondingList.slug}`,
          list: correspondingList, // Add list data for editing
        });
      } else {
        // If no list exists yet, create a generic route or disable the item
        // For now, we'll create a route using the card type name as slug
        const slug = cardType.name.toLowerCase().replace(/\s+/g, '-');
        items.push({
          icon: getCardTypeIcon(cardType),
          title: cardType.name + 's',
          route: `/crm/${slug}`,
        });
      }
    });
  }

  return items;
});

// Function to open edit list dialog
function openEditListDialog(list: any, listId: string) {
  if (list) {
    // Close the menu
    menuRefs.value[listId] = false;

    dialog.openDialog({
      dialog: DIALOGS.UPSERT_LIST,
      data: {
        mode: UpsertDialogMode.UPDATE,
        list: list,
        space: {
          id: list.spaceId || workspace.value?.id,
        },
      },
    });
  }
}

// Function to open feedback dialog
function openFeedbackDialog() {
  dialog.openDialog({
    dialog: DIALOGS.FEEDBACK,
    options: {
      persistent: true,
    },
  });
}

// Function to scroll to active item
function scrollToActiveItem() {
  if (!boardsScrollContainer.value) return;

  const activeItem = boardsScrollContainer.value.querySelector(
    '.v-list-item--active'
  );

  if (activeItem) {
    setTimeout(() => {
      const containerRect =
        boardsScrollContainer.value!.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();
      const scrollTop = boardsScrollContainer.value!.scrollTop;

      const itemCenter = itemRect.top - containerRect.top + scrollTop;
      const containerCenter = containerRect.height / 2;
      const targetScrollTop = itemCenter - containerCenter;

      boardsScrollContainer.value!.scrollTo({
        top: Math.max(0, targetScrollTop),
        behavior: 'smooth',
      });
    }, 150);
  }
}

// Watch for when the sidebar expands to scroll to active item
watch(
  () => isRail.value,
  (newIsRail) => {
    if (!newIsRail) {
      nextTick(() => {
        scrollToActiveItem();
      });
    }
  }
);
</script>
<template>
  <v-app>
    <v-app-bar
      v-if="!hideNavigationDrawer && mdAndDown"
      color="accent"
      height="40"
      class="border-b-thin"
    >
      <v-app-bar-nav-icon
        variant="text"
        @click.stop="navigationDrawer = !navigationDrawer"
      />

      <v-toolbar-title>
        <v-img :src="logo.getLogoUrlByTheme()" width="125" />
      </v-toolbar-title>
    </v-app-bar>

    <v-navigation-drawer
      v-if="!hideNavigationDrawer"
      v-model="navigationDrawer"
      v-model:rail="isRail"
      app
      :expand-on-hover="!isRailFrozen"
    >
      <!-- Logo section commented out -->
      <div class="position-relative">
        <v-img
          v-if="isRail"
          :src="logo.getCheckUrl()"
          min-height="25"
          min-width="25"
          height="25"
          width="25"
          class="ma-2 ms-4 mt-4 hidden-md-and-down"
        />
        <v-img
          v-if="!isRail"
          :src="logo.getLogoUrlByTheme()"
          min-height="35"
          min-width="125"
          height="35"
          width="125"
          class="ma-1 ms-2 mt-2 hidden-md-and-down"
        />
      </div>
      <v-divider class="hidden-md-and-down" />
      <navigation-workspace-selector
        v-if="isAuthenticated()"
        v-model:only-icon="isRail"
      />

      <v-list class="mt-2">
        <v-list-item
          v-for="navigationItem in navigationMenuItems"
          :key="navigationItem.title"
          :to="navigationItem.disabled ? undefined : navigationItem.route"
          @click="navigationItem.onClick"
          :exact="navigationItem.activeOnExactMatch"
          :title="
            isRail && navigationItem.appendText
              ? navigationItem.appendText
              : undefined
          "
          :disabled="navigationItem.disabled"
          rounded="md"
        >
          <template #prepend v-if="navigationItem.icon">
            <v-icon :icon="navigationItem.icon" class="ms-1" />
          </template>
          <v-list-item-title v-if="!isRail">{{
            navigationItem.title
          }}</v-list-item-title>
          <template #append v-if="navigationItem.appendText && !isRail">
            <v-chip rounded="md" size="x-small" class="px-2 font-weight-bold">
              {{ navigationItem.appendText }}
            </v-chip>
          </template>
        </v-list-item>

        <v-divider />

        <!-- Departments Menu -->
        <template v-if="isAuthenticated()">
          <v-list-subheader class="my-2 ml-6">Departments</v-list-subheader>

          <div
            ref="boardsScrollContainer"
            class="boards-scroll-container"
            :class="{ 'hide-scroll': isRail }"
          >
            <v-list-item
              v-for="navigationItem in salesMenuItems"
              :key="navigationItem.title"
              :to="navigationItem.route"
              @click="navigationItem.onClick"
              :exact="navigationItem.activeOnExactMatch"
            >
              <template #prepend v-if="navigationItem.icon">
                <v-icon
                  :icon="navigationItem.icon"
                  :color="navigationItem.list?.iconColor"
                  class="ms-1"
                />
              </template>
              <v-list-item-title>{{ navigationItem.title }}</v-list-item-title>
              <template #append v-if="navigationItem.list">
                <v-menu
                  v-model="menuRefs[`list-${navigationItem.list.id}`]"
                  :close-on-content-click="false"
                >
                  <template #activator="{ props }">
                    <v-btn
                      v-bind="props"
                      icon="mdi-dots-vertical"
                      size="small"
                      variant="text"
                      @click.stop.prevent
                    />
                  </template>
                  <v-card>
                    <v-list>
                      <v-list-item
                        @click.stop="
                          openEditListDialog(
                            navigationItem.list,
                            `list-${navigationItem.list.id}`
                          )
                        "
                      >
                        <template #prepend>
                          <v-icon icon="mdi-playlist-edit" />
                        </template>
                        <v-list-item-title>Edit</v-list-item-title>
                      </v-list-item>
                    </v-list>
                  </v-card>
                </v-menu>
              </template>
            </v-list-item>
          </div>
        </template>
      </v-list>

      <template v-slot:append>
        <user-menu />
      </template>
    </v-navigation-drawer>

    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>

<style scoped>
.boards-scroll-container {
  max-height: calc(100vh - 450px); /* limit height for scrolling */
  overflow-y: auto;
  overflow-x: hidden; /* Prevent horizontal scroll */
  width: 100%; /* Ensure container fits within sidebar width */
  /* Firefox thin scrollbar */
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.3) transparent;
}

.boards-scroll-container::-webkit-scrollbar-track {
  background: transparent;
}

/* Hide scrollbar when sidebar is in rail mode */
.boards-scroll-container.hide-scroll {
  overflow: hidden;
}

:deep(.v-navigation-drawer) {
  overflow: visible !important;
  background: var(--v-theme-navigation);
}

:deep(.v-navigation-drawer__content),
:deep(.v-navigation-drawer__body) {
  overflow: visible !important;
  max-height: none !important;
}
</style>
