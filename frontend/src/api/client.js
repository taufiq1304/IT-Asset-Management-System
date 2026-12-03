import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api/v1';

let accessToken = null;
let csrfToken = null;
let refreshPromise = null;

export function setTokens({ access, csrf }) {
  if (access !== undefined) accessToken = access;
  if (csrf !== undefined) csrfToken = csrf;
}

export function getAccessToken() {
  return accessToken;
}

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  const csrf = csrfToken || readCookie('csrfToken');
  if (csrf) {
    config.headers['X-CSRF-Token'] = csrf;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401
      && !original?._retry
      && !original?.url?.includes('/auth/login')
      && !original?.url?.includes('/auth/refresh')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          const csrf = csrfToken || readCookie('csrfToken');
          refreshPromise = axios.post(
            `${API_BASE}/auth/refresh`,
            {},
            { withCredentials: true, headers: csrf ? { 'X-CSRF-Token': csrf } : {} },
          ).then((res) => {
            const payload = res.data?.data;
            setTokens({ access: payload.accessToken, csrf: payload.csrfToken });
            return payload;
          }).finally(() => {
            refreshPromise = null;
          });
        }
        await refreshPromise;
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch (refreshError) {
        setTokens({ access: null, csrf: null });
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  },
);

export function errorMessage(err, fallback = 'Request failed') {
  return err?.response?.data?.message || err?.message || fallback;
}

export async function downloadBlob(url, filename) {
  const res = await api.get(url, { responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export default api;
