import type { RouteLocationRaw } from 'vue-router';

export interface NavigationMenuItem {
  title: string;
  icon?: string;
  route?: RouteLocationRaw;
  activeOnExactMatch?: boolean;
  onClick?: () => unknown;
  appendText?: string;
  disabled?: boolean;
  list?: any; // Add list property for editing
}
