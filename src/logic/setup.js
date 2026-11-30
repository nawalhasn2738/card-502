// @ts-check
const { RULES } = require('./constants');
const NAME_LIMIT = 14;
/** @param {unknown} players */
function validatePlayers(players) {
  if (!Array.isArray(players) || players.length < RULES.minPlayers || players.length > RULES.maxPlayers ||
      players.some((p) => !p || typeof p.name !== 'string')) return 'INVALID_PLAYERS';
  if (players.some((p) => !p.isBot && !p.name.trim())) return 'NAME_REQUIRED';
  if (players.some((p) => !p.isBot && p.name.trim().length > NAME_LIMIT)) return 'NAME_TOO_LONG';
  return null;
}
module.exports = { NAME_LIMIT, validatePlayers };
