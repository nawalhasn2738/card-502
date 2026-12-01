import { createContext } from 'react';

// Share the existing root autosave status without mounting another save hook.
export const HistorySaveStatusContext = createContext('idle');
