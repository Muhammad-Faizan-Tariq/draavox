export const useThemeStore = defineStore('theme', {
  persist: true,
  state: () => {
    return {
      // Force default to light regardless of system preference
      theme: 'light',
    };
  },
  actions: {
    toggleTheme() {
      this.theme = this.theme === 'light' ? 'dark' : 'light';
    },
  },
});
