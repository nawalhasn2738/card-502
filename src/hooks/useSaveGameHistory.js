import { useEffect, useRef, useState } from 'react';

import { useGame } from '../state/GameContext';
import { buildGameRecord } from '../services/gameRecord';
import { saveGame } from '../services/historyService';

export default function useSaveGameHistory() {
  const { state } = useGame();
  const submitted = useRef(null);
  const mounted = useRef(false);
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (state?.phase !== 'gameOver') {
      submitted.current = null;
      setStatus('idle');
      return;
    }
    if (submitted.current !== null) return;

    // Claim this game before building or saving. Effect replay and failures
    // must keep this claim; only leaving gameOver permits another attempt.
    const attempt = {};
    submitted.current = attempt;
    setStatus('saving');

    async function save() {
      let nextStatus = 'failed';
      try {
        const record = buildGameRecord(state);
        const result = await saveGame(record);
        if (result?.success === true) nextStatus = 'saved';
      } catch {
        // Record validation and unexpected service errors cannot block play.
      }
      // A previous game's request may finish after Restart or another game.
      if (mounted.current && submitted.current === attempt) setStatus(nextStatus);
    }
    void save();
  }, [state]);

  return status;
}
