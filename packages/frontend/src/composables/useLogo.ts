import { useThemeStore } from '@/stores/theme';

export const useLogo = () => {
  const themeStore = useThemeStore();

  function getLogoUrlByTheme() {
    if (themeStore.theme === 'dark') {
      return 'https://res.cloudinary.com/drm5hecqg/image/upload/dravox_logo_hmkxyc.png';
    } else {
      return 'https://res.cloudinary.com/drm5hecqg/image/upload/dravox_logo_hmkxyc.png';
    }
  }

  function getCheckUrl() {
    return 'https://res.cloudinary.com/drm5hecqg/image/upload/dravox_logo_hmkxyc.png';
  }

  return {
    getLogoUrlByTheme,
    getCheckUrl,
  };
};
