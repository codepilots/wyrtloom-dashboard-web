import { createContext, useContext } from 'react';

// Opens the enrollment screen again, for a browser whose stored identity the
// server does not know (its store was reset, or this is another server).
export const ReenrollContext = createContext<() => void>(() => {});

export const useReenroll = () => useContext(ReenrollContext);
