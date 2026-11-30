const { RULES } = require('../logic/constants');

function buildGameRecord(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    throw new Error('Invalid game state: expected an object');
  }
  if (state.phase !== 'gameOver') {
    throw new Error('Invalid game state: game must be gameOver');
  }
  if (!Array.isArray(state.players) || state.players.length < RULES.minPlayers ||
      state.players.length > RULES.maxPlayers) {
    throw new Error('Invalid game state: players must contain 2 to 6 players');
  }
  if (!Number.isSafeInteger(state.round) || state.round < 1) {
    throw new Error('Invalid game state: round must be a positive integer');
  }

  const ids = new Set();
  for (const player of state.players) {
    if (!player || typeof player !== 'object' || Array.isArray(player) ||
        typeof player.id !== 'string' || !player.id.trim() ||
        typeof player.name !== 'string' || !player.name.trim() ||
        typeof player.isBot !== 'boolean' || typeof player.eliminated !== 'boolean' ||
        !Number.isSafeInteger(player.score) || player.score < 0) {
      throw new Error('Invalid game state: each player needs an id, name, boolean flags and nonnegative integer score');
    }
    if (ids.has(player.id)) throw new Error('Invalid game state: duplicate player id');
    ids.add(player.id);
  }

  const winner = state.players.find((player) => player.id === state.winnerId);
  if (!winner) throw new Error('Invalid game state: winnerId must identify a player');
  if (winner.eliminated || state.players.filter((player) => !player.eliminated).length !== 1) {
    throw new Error('Invalid game state: winner must be the only non-eliminated player');
  }
  const humans = state.players.filter((player) => !player.isBot);
  if (humans.length !== 1) throw new Error('Invalid game state: expected exactly one human player');

  return {
    winnerName: winner.name,
    winnerIsBot: winner.isBot,
    humanName: humans[0].name,
    playerCount: state.players.length,
    // The engine increments round at round start, including the first round.
    rounds: state.round,
    players: state.players.map(({ name, isBot, score, eliminated }) => ({
      name, isBot, score, eliminated,
    })).sort((a, b) => a.score - b.score),
  };
}

module.exports = { buildGameRecord };
