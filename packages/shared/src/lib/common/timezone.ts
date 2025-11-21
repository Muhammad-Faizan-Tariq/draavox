import dayjs from './date';

export const DEFAULT_TIMEZONE = 'Asia/Dubai';

let configuredTimezone: string = DEFAULT_TIMEZONE;

export function setDayjsDefaultTimezone(timezone?: string): string {
  configuredTimezone = timezone || DEFAULT_TIMEZONE;
  
  // Set the default timezone for dayjs
  try {
    // This sets the default timezone for all dayjs operations
    (dayjs as any).tz.setDefault(configuredTimezone);
    
    // Also set it globally for the timezone plugin
    if (typeof window !== 'undefined') {
      // Frontend: set global timezone
      (window as any).__DAYJS_TIMEZONE__ = configuredTimezone;
    }
  } catch (error) {
    console.warn('Failed to set dayjs default timezone:', error);
  }
  
  return configuredTimezone;
}

export function getConfiguredTimezone(): string {
  return configuredTimezone || DEFAULT_TIMEZONE;
}

// Helper function to get timezone-aware dayjs instance
export function getDayjsWithTimezone(date?: any) {
  const tz = getConfiguredTimezone();
  return date ? dayjs(date).tz(tz) : dayjs().tz(tz);
}
