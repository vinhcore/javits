import { create } from 'zustand';

interface JavitsState {
  isThinking: boolean;
  setIsThinking: (isThinking: boolean) => void;
}

export const useJavitsStore = create<JavitsState>((set) => ({
  isThinking: false,
  setIsThinking: (isThinking) => set({ isThinking }),
}));
