import { create } from 'zustand';

interface ConnectionState {
  online: boolean;
  serverDown: boolean;
  setOnline: (v: boolean) => void;
  setServerDown: (v: boolean) => void;
}

export const useConnectionStore = create<ConnectionState>()((set) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  serverDown: false,
  setOnline: (online) => set({ online }),
  setServerDown: (serverDown) => set({ serverDown }),
}));