import { useAuthStore } from '@/stores/auth';
import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { storeToRefs } from 'pinia';

let axiosInstance: AxiosInstance;

/**
 * Tries to refresh the user access token
 * if a 401 is returned from the API
 * and a user token is saved in store
 * @param error onReject param from Axios
 * @returns AxiosInstance
 */
const refreshTokenInterceptor = async (error: any) => {
  const authStore = useAuthStore();
  const { login, logout } = authStore;
  const { token } = storeToRefs(authStore);

  if (error.response?.status === 401 && !error.config._retry && token.value) {
    // try {
    //   const newToken = await refreshToken();
    //   if (newToken) {
    //     setToken(newToken);
    //     error.config._retry = true;
    //     error.config.headers['Authorization'] = `Bearer ${newToken}`;
    //     return axiosInstance(error.config);
    //   }
    // } catch (refreshError) {
    //   return Promise.reject(refreshError);
    // }
    logout();
  }
  return Promise.reject(error);
};

/**
 * Creates a new Axios instance,
 * sets the base URL,
 * and injects the user access token saved in store
 * in the request headers
 * @returns AxiosInstance
 */
const createAxiosInstance = () => {
  const authStore = useAuthStore();
  const { token } = storeToRefs(authStore);

  const instance = axios.create({
    baseURL: import.meta.env.TW_VITE_API_URL,
  });

  instance.interceptors.request.use(
    (config) => {
      if (token.value) {
        config.headers['Authorization'] = `Bearer ${token.value}`;
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      // Let refresh handler take care of 401
      if (error.response?.status === 401) {
        return refreshTokenInterceptor(error);
      }

      // Show a user-facing snackbar for permission (403) errors
      if (error.response?.status === 403) {
        try {
          const { useSnackbarStore } = await import('@/stores/snackbar');
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
          const snackbar = useSnackbarStore();
          snackbar.showSnackbar({
            message:
              'You do not have sufficient permissions to perform this action.',
            color: 'error',
          });
        } catch (_) {
          // ignore any errors when trying to show snackbar
        }
      }

      return Promise.reject(error);
    }
  );

  return instance;
};

export function useHttp() {
  axiosInstance = createAxiosInstance();

  /**
   * Sends an HTTP request using the created Axios instance.
   * and returns the response data.
   * Errors are not caught here.
   * @param endpoint The endpoint to send the request to
   * @param options AxiosRequestConfig
   */
  const sendRequest = async (
    endpoint: string,
    options?: AxiosRequestConfig
  ) => {
    const response = await axiosInstance.request({
      url: `${endpoint}`,
      method: options?.method || 'get',
      headers: options?.headers,
      data: options?.data,
      ...options, // Spreading the rest of options in case there are other Axios-specific properties
    });

    return response.data;
  };

  return {
    sendRequest,
  };
}
