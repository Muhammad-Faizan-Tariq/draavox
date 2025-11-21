import type {
  RouteLocationNormalized,
  NavigationGuardNext,
} from 'vue-router/auto';
import { useAuthStore } from '@/stores/auth';
import { useDialogStore } from '@/stores/dialog';
import { getCookie } from '@/utils/cookies';

export const requireGuestGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext
) => {
  const { isAuthenticated } = useAuthStore(); // Get the isAuthenticated method from the composable

  if (
    to.matched.some((record) => record.meta.requiresGuest) &&
    isAuthenticated()
  ) {
    // If the route requires no authentication and the user is authenticated
    next('/'); // Redirect to home page
  } else {
    // Otherwise, proceed as normal
    next();
  }
};

export const requireAuthGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext
) => {
  const { isAuthenticated } = useAuthStore(); // Get the isAuthenticated method from the composable

  if (
    to.matched.some((record) => record.meta.requiresAuth) &&
    !isAuthenticated()
  ) {
    // If the route requires authentication and the user is not authenticated
    next('/login'); // Redirect to the login page
  } else {
    // Otherwise, proceed as normal
    next();
  }
};

export const preventOnboardingNavigationGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext
) => {
  const dialogStore = useDialogStore();

  // If onboarding dialog is open, block navigation and optionally show a snackbar or toast
  const onboardingIndex = dialogStore.getDialogIndex('ONBOARDING' as any);
  if (onboardingIndex !== -1) {
    // stay on the same page
    next(false as any);
  } else {
    next();
  }
};

export const requirePasswordResetCookieGuard = (
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
  next: NavigationGuardNext
) => {
  // Check if the route requires password reset cookie
  if (to.matched.some((record) => record.meta.requiresPasswordResetCookie)) {
    const pendingEmail = getCookie('pending_password_reset_email');
    if (!pendingEmail) {
      // If no cookie, redirect to forgot password page
      next('/forgot-password');
    } else {
      next();
    }
  } else {
    next();
  }
};
