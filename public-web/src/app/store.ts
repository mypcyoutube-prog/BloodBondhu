import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { publicApi } from '@/api/publicApi';
import { authApi } from '@/api/authApi';

export const store = configureStore({
  reducer: {
    [publicApi.reducerPath]: publicApi.reducer,
    [authApi.reducerPath]: authApi.reducer
  },
  middleware: (getDefault) => getDefault({ serializableCheck: false }).concat(publicApi.middleware, authApi.middleware)
});

setupListeners(store.dispatch);

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
