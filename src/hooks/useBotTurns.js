import { useLayoutEffect } from 'react';
import { scheduleBotTurn } from './scheduleBotTurn';
import { scheduleSpectatorRound } from './scheduleSpectatorRound';
import { useGame } from '../state/GameContext';

export default function useBotTurns(enabled = true) {
  const { state, dispatch } = useGame();
  // Cancel during commit on state replacement/unmount, before another timer
  // callback can run. The reducer also rejects actions from an older state.
  useLayoutEffect(() => {
    // Forward every bot action (PLAY_CARD, DRAW, or PASS) through the same
    // cancellable timer. Drawing already ends the turn in the engine.
    if (!enabled) return undefined;
    return scheduleBotTurn(state, dispatch) ?? scheduleSpectatorRound(state, dispatch);
  }, [state, dispatch, enabled]);
}
