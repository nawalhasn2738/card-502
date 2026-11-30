import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Backdrop from '../components/Backdrop';
import { PrimaryButton } from '../components/Buttons';
import { fetchGames } from '../services/historyService';
import { colors, fonts, radius } from '../ui/theme';

const objectOrEmpty = (value) => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const nameOrUnknown = (value) => typeof value === 'string' && value.trim() ? value : 'Unknown player';
const playerType = (value) => value === true ? 'Bot' : value === false ? 'Human' : 'Type unavailable';
const countLabel = (value, unit) => Number.isSafeInteger(value) && value > 0
  ? `${value} ${unit}${value === 1 ? '' : 's'}` : `${unit === 'player' ? 'Player' : 'Round'} count unavailable`;

function formatDate(value) {
  try {
    return value instanceof Date && Number.isFinite(value.getTime())
      ? value.toLocaleString() : 'Date unavailable';
  } catch {
    return 'Date unavailable';
  }
}

function GameCard({ game }) {
  const record = objectOrEmpty(game);
  const players = Array.isArray(record.players) ? record.players : [];
  // Records contain no player IDs. Only highlight a unique surviving match;
  // duplicate names or malformed rows must not identify the wrong winner.
  const winnerMatches = players.map(objectOrEmpty).filter((player) =>
    typeof record.winnerName === 'string' && typeof record.winnerIsBot === 'boolean' &&
    player.name === record.winnerName && player.isBot === record.winnerIsBot && player.eliminated === false);

  return (
    <View style={styles.card}>
      <Text style={styles.winnerLabel}>WINNER · {playerType(record.winnerIsBot)}</Text>
      <Text style={styles.winnerName}>{nameOrUnknown(record.winnerName)}</Text>
      <Text style={styles.date}>{formatDate(record.finishedAt)}</Text>
      <Text style={styles.detail}>Human player: {nameOrUnknown(record.humanName)}</Text>
      <Text style={styles.detail}>{countLabel(record.playerCount, 'player')} · {countLabel(record.rounds, 'round')}</Text>
      <Text style={styles.scoresTitle}>FINAL SCORES</Text>
      {players.length === 0 ? <Text style={styles.detail}>Player scores unavailable.</Text> : players.map((entry, index) => {
        const player = objectOrEmpty(entry);
        const isWinner = winnerMatches.length === 1 && winnerMatches[0] === player;
        const score = typeof player.score === 'number' && Number.isFinite(player.score) && player.score >= 0
          ? String(player.score) : 'Unavailable';
        return (
          <View key={index} style={[styles.playerRow, isWinner && styles.winnerRow]}>
            <View style={styles.playerInfo}>
              <Text style={[styles.playerName, isWinner && styles.gold]}>{nameOrUnknown(player.name)}</Text>
              <Text style={styles.playerDetail}>
                {playerType(player.isBot)}{isWinner ? ' · Winner' : player.eliminated === true ? ' · Eliminated' : ''}
              </Text>
            </View>
            <Text style={[styles.score, isWinner && styles.gold]} accessibilityLabel={`Score: ${score}`}>{score}</Text>
          </View>
        );
      })}
    </View>
  );
}

export default function History() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: 'loading', games: [], error: '' });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetchGames();
        if (!active) return;
        if (response?.success === true && Array.isArray(response.games)) {
          // Preserve the newest-first ordering supplied by the service.
          setResult({ status: 'ready', games: response.games, error: '' });
        } else {
          setResult({ status: 'error', games: [], error: typeof response?.error === 'string' && response.error.trim()
            ? response.error : 'Please check your connection and try again.' });
        }
      } catch {
        if (active) setResult({ status: 'error', games: [], error: 'Please check your connection and try again.' });
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  const retry = () => {
    setResult({ status: 'loading', games: [], error: '' });
    setAttempt((previous) => previous + 1);
  };

  return (
    <Backdrop>
      <SafeAreaView style={styles.screen}>
        <FlatList
          style={styles.screen}
          contentContainerStyle={styles.content}
          data={result.games}
          keyExtractor={(game, index) => `${typeof game?.id === 'string' ? game.id : 'game'}-${index}`}
          renderItem={({ item }) => <GameCard game={item} />}
          ListHeaderComponent={
            <View style={styles.header}>
              <Text style={styles.kicker}>502 · PAST GAMES</Text>
              <Text accessibilityRole="header" style={styles.title}>History</Text>
              <Text style={styles.subtitle}>Your latest 50 saved games, newest first.</Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.message} accessibilityLiveRegion="polite">
              {result.status === 'loading' ? (
                <>
                  <ActivityIndicator size="large" color={colors.gold} accessibilityLabel="Loading game history" />
                  <Text style={styles.messageTitle}>Loading your games…</Text>
                </>
              ) : result.status === 'error' ? (
                <>
                  <Text accessibilityRole="header" style={styles.messageTitle}>History is unavailable</Text>
                  <Text style={styles.messageText}>{result.error}</Text>
                  <PrimaryButton label="Retry" onPress={retry} size="md" style={styles.retry} />
                </>
              ) : (
                <>
                  <Text accessibilityRole="header" style={styles.messageTitle}>No games yet</Text>
                  <Text style={styles.messageText}>Once a completed game is saved, its results will appear here.</Text>
                </>
              )}
            </View>
          }
        />
      </SafeAreaView>
    </Backdrop>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 20, paddingBottom: 32, width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { marginBottom: 24, gap: 8 },
  kicker: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 2, color: colors.textMuted },
  title: { fontFamily: fonts.display, fontSize: 38, color: colors.gold },
  subtitle: { fontFamily: fonts.regular, fontSize: 15, color: colors.textSoft },
  card: { padding: 18, marginBottom: 16, borderRadius: radius.lg, backgroundColor: colors.glassStrong,
    borderWidth: 1, borderColor: colors.navyBorder },
  winnerLabel: { fontFamily: fonts.bold, fontSize: 12, color: colors.gold, letterSpacing: 1 },
  winnerName: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.gold, marginTop: 6 },
  date: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted, marginTop: 6, marginBottom: 14 },
  detail: { fontFamily: fonts.regular, fontSize: 14, color: colors.textSoft, marginBottom: 4 },
  scoresTitle: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.5, color: colors.textMuted, marginTop: 16, marginBottom: 8 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, marginTop: 6,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.navyBorder },
  winnerRow: { borderColor: colors.goldDeep, backgroundColor: 'rgba(233,196,106,0.08)' },
  playerInfo: { flex: 1, minWidth: 0 },
  playerName: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text },
  playerDetail: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted, marginTop: 2 },
  score: { fontFamily: fonts.bold, fontSize: 15, color: colors.textSoft, maxWidth: '45%', flexShrink: 1, textAlign: 'right' },
  gold: { color: colors.gold },
  message: { paddingVertical: 32, alignItems: 'center', gap: 14 },
  messageTitle: { fontFamily: fonts.bold, fontSize: 20, color: colors.text, textAlign: 'center' },
  messageText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: colors.textSoft, textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: 6 },
});
