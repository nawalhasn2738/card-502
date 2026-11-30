import { createContext, useContext, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { gameReducer, initialState } from './gameReducer';
import { Platform } from 'react-native';
import { createGuardedDispatch } from './guardedDispatch';

const GameContext = createContext(undefined);
export function GameProvider({ children }) {
  const [harness] = useState(() =>
    __DEV__ && process.env.EXPO_PUBLIC_E2E === '1' && Platform.OS === 'web'
      ? require('../testing/gameHarness').createGameHarness()
      : null);
  const [state, dispatch] = useReducer((previous, action) =>
    harness ? harness.reduce(previous, action, gameReducer) : gameReducer(previous, action), initialState);
  const stateRef = useRef(state);
  useLayoutEffect(() => { stateRef.current = state; harness?.record(state); }, [state, harness]);
  const guardedDispatch = useRef(null);
  if (!guardedDispatch.current) {
    guardedDispatch.current = createGuardedDispatch(dispatch, () => stateRef.current);
  }
  useLayoutEffect(() => harness?.attach(window, guardedDispatch.current), [harness]);
  // Stable identity preserves existing effects that depend on dispatch.
  return <GameContext.Provider value={{ state, dispatch: guardedDispatch.current }}>{children}</GameContext.Provider>;
}
export function useGame() {
  const game = useContext(GameContext);
  if (game === undefined) throw new Error('useGame must be used inside GameProvider');
  return game;
}
