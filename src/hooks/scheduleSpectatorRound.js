// Once the human is out, finish the normal game without requiring them to
// acknowledge every bot-only round. Call only while the table is focused/unpaused.
function scheduleSpectatorRound(state, dispatch, schedule = setTimeout, cancel = clearTimeout) {
  const human = state?.players?.find((player) => !player.isBot);
  const active = state?.players?.filter((player) => !player.eliminated) ?? [];
  if (state?.phase !== 'roundOver' || !human?.eliminated || active.length < 2 ||
      active.some((player) => !player.isBot) || state.lastEvent?.type === 'INVALID') return;
  let activeTimer = true;
  const timer = schedule(() => {
    if (!activeTimer) return;
    activeTimer = false;
    dispatch({ type: 'NEXT_ROUND', expectedState: state });
  }, 3000);
  return () => {
    activeTimer = false;
    cancel(timer);
  };
}
module.exports = { scheduleSpectatorRound };
