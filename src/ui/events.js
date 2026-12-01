// Turns engine events and pending state into short, friendly UI text.
// Read-only: everything here describes state produced by the engine.
import { SUIT_NAME, SUIT_SYMBOL, shortLabel } from './cards';
import { findPlayer } from './players';
import { topCard, getPlayableCards } from '../logic/rules';

const who = (state, id, humanId) => (id === humanId ? 'You' : findPlayer(state, id)?.name ?? 'Someone');

const INVALID_TEXT = {
  ILLEGAL_CARD: 'That card can’t be played right now',
  JACK_NEEDS_DEMAND: 'Pick exactly one suit or value for your Jack',
  SKIP_PENDING: 'Play an 8 or accept the skip',
  NOTHING_TO_PASS: 'There is no skip to accept',
  CARD_NOT_IN_HAND: 'That card is no longer in your hand',
  NOT_PLAYING: 'The round is over',
};

// Returns { text, tone, card } or null when the event needs no toast.
export function describeEvent(event, state, humanId) {
  if (!event || !state) return null;
  switch (event.type) {
    case 'PLAY': {
      const name = who(state, event.playerId, humanId);
      const c = event.card;
      if (event.skippedId) {
        const skipped = event.skippedId === humanId ? 'you' : who(state, event.skippedId, humanId);
        return { text: `${name} skipped ${skipped}`, tone: 'blue', card: c };
      }
      if (c.rank === 'J') return { text: event.chosenRank ? `${name} called value ${event.chosenRank}`
        : `${name} called ${SUIT_SYMBOL[event.chosenSuit]} ${SUIT_NAME[event.chosenSuit]}`, tone: 'gold', card: c };
      if (c.rank === '2') return { text: `${name} played ${shortLabel(c)} · penalty now +${state.pendingDraw}`, tone: 'red', card: c };
      if (c.rank === 'A' && state.pendingType === 'ace') {
        return { text: `${name} played ${shortLabel(c)} · penalty now +${state.pendingDraw}`, tone: 'red', card: c };
      }
      if (c.rank === '8' && state.pendingSkip) return { text: `${name} played an 8 · counter or be skipped`, tone: 'blue', card: c };
      if (event.playerId === humanId) return null; // your own plain plays are obvious
      return { text: `${name} played ${shortLabel(c)}`, tone: 'neutral', card: c };
    }
    case 'DRAW':
      if (event.playerId === humanId) return { text: `You drew ${shortLabel(event.card)}`, tone: 'neutral', card: event.card };
      return { text: `${who(state, event.playerId, humanId)} drew a card`, tone: 'neutral' };
    case 'PENALTY_DRAW': {
      const name = who(state, event.playerId, humanId);
      return { text: `${name} took ${event.count} card${event.count === 1 ? '' : 's'}`, tone: 'red' };
    }
    case 'SKIP':
      return { text: `${who(state, event.playerId, humanId)} ${event.playerId === humanId ? 'were' : 'was'} skipped`, tone: 'blue' };
    case 'DRAW_EMPTY':
      return { text: 'No cards left to draw · turn passes', tone: 'neutral' };
    case 'ROUND_START': {
      const starter = state.players[state.currentPlayer];
      const starts = starter?.id === humanId ? 'You start' : `${starter?.name} starts`;
      return { text: `Round ${event.round} · ${starts}`, tone: 'gold' };
    }
    case 'INVALID':
      return { text: INVALID_TEXT[event.reason] ?? 'That move isn’t allowed', tone: 'red' };
    default:
      return null;
  }
}

// What the human may do right now, in one line.
export function turnHint(state, playableCount) {
  const top = topCard(state);
  if (state.pendingDraw > 0 || state.pendingSkip) {
    const legal = getPlayableCards(state, state.currentPlayer);
    const options = [];
    if (legal.some((c) => c.rank === '2')) options.push('Stack a 2');
    if (legal.some((c) => c.rank === 'A')) options.push('Stack an Ace');
    if (legal.some((c) => c.rank === '8')) options.push('Counter with an 8');
    if (legal.some((c) => c.rank === 'J')) options.push('Play a Jack');
    if (legal.some((c) => c.id === '7H')) options.push('End with 7♥');
    const fallback = state.pendingSkip ? 'accept the skip' : `take ${state.pendingDraw} cards`;
    return options.length ? `${options.join(', ')}, or ${fallback}` : fallback[0].toUpperCase() + fallback.slice(1);
  }
  if (!playableCount) return 'Nothing matches · draw a card';
  if (state.chosenSuit) return `Play a ${SUIT_SYMBOL[state.chosenSuit]}, a Jack or the 7♥ · or draw`;
  if (state.chosenRank) return `Play value ${state.chosenRank}, a Jack or the 7♥ · or draw`;
  return `Match ${SUIT_SYMBOL[top?.suit] ?? ''} or ${top?.rank ?? ''} · or draw`;
}
