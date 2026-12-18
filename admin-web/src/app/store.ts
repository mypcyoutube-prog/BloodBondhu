import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { authApi } from '@/api/authApi';
import { statsApi } from '@/api/statsApi';
import { requestsApi } from '@/api/requestsApi';
import { usersApi } from '@/api/usersApi';
import { appointmentsApi } from '@/api/appointmentsApi';
import { deleteRequestsApi } from '@/api/deleteRequestsApi';
import { reportsApi } from '@/api/reportsApi';
import { broadcastsApi } from '@/api/broadcastsApi';
import { eventsApi } from '@/api/eventsApi';
import { noticesApi } from '@/api/noticesApi';
import { hospitalsApi } from '@/api/hospitalsApi';
import { homeContentApi } from '@/api/homeContentApi';
import { notificationsAdminApi } from '@/api/notificationsAdminApi';
import { auditApi } from '@/api/auditApi';
import { settingsApi } from '@/api/settingsApi';
import { locationsApi } from '@/api/locationsApi';

const apiReducers = {
  [authApi.reducerPath]: authApi.reducer,
  [statsApi.reducerPath]: statsApi.reducer,
  [requestsApi.reducerPath]: requestsApi.reducer,
  [usersApi.reducerPath]: usersApi.reducer,
  [appointmentsApi.reducerPath]: appointmentsApi.reducer,
  [deleteRequestsApi.reducerPath]: deleteRequestsApi.reducer,
  [reportsApi.reducerPath]: reportsApi.reducer,
  [broadcastsApi.reducerPath]: broadcastsApi.reducer,
  [eventsApi.reducerPath]: eventsApi.reducer,
  [noticesApi.reducerPath]: noticesApi.reducer,
  [hospitalsApi.reducerPath]: hospitalsApi.reducer,
  [homeContentApi.reducerPath]: homeContentApi.reducer,
  [notificationsAdminApi.reducerPath]: notificationsAdminApi.reducer,
  [auditApi.reducerPath]: auditApi.reducer,
  [settingsApi.reducerPath]: settingsApi.reducer,
  [locationsApi.reducerPath]: locationsApi.reducer,
};

const apiMiddleware = [
  authApi.middleware,
  statsApi.middleware,
  requestsApi.middleware,
  usersApi.middleware,
  appointmentsApi.middleware,
  deleteRequestsApi.middleware,
  reportsApi.middleware,
  broadcastsApi.middleware,
  eventsApi.middleware,
  noticesApi.middleware,
  hospitalsApi.middleware,
  homeContentApi.middleware,
  notificationsAdminApi.middleware,
  auditApi.middleware,
  settingsApi.middleware,
  locationsApi.middleware,
];

export const store = configureStore({
  reducer: apiReducers,
  middleware: (getDefault) => getDefault({ serializableCheck: false }).concat(apiMiddleware),
});

export const allApis = [
  authApi,
  statsApi,
  requestsApi,
  usersApi,
  appointmentsApi,
  deleteRequestsApi,
  reportsApi,
  broadcastsApi,
  eventsApi,
  noticesApi,
  hospitalsApi,
  auditApi,
  settingsApi,
  locationsApi,
];

setupListeners(store.dispatch);

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
