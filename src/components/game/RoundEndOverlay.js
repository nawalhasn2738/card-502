import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Confetti from '../Confetti';
import Avatar from '../Avatar';
import PlayingCard from '../PlayingCard';
import { PrimaryButton, SecondaryButton } from '../Buttons';
import { colors, fonts } from '../../ui/theme';

// Round progression is visible directly from the engine phase, without a timer.
export default function RoundEndOverlay({ winner, winnerColor, isYou, reason, finalCard, gameOver, onPause, players, onNextRound, error, onContinue }) {
  const seven = reason === 'SEVEN_OF_HEARTS';
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = height < 650;
  const paddingTop = Math.max(20, insets.top + 8);
  const paddingBottom = Math.max(20, insets.bottom + 8);
  // Give native ScrollView a bounded panel, after safe-area padding. The
  // score content may shrink/scroll; progression controls must never shrink.
  const panelHeight = Math.max(0, height - paddingTop - paddingBottom);
  const title = `${winner?.name} wins the ${gameOver ? 'game' : 'round'}!`;
  const subtitle = seven
    ? `${isYou ? 'You end' : `${winner?.name} ends`} the round instantly`
    : gameOver ? 'And that settles the game' : 'Round over · counting the cards';
  return (
    <View style={[styles.root, { paddingTop, paddingBottom }]}>
      {(isYou || seven) && <Confetti count={isYou ? 60 : 36} />}
        <View style={[styles.panel, { maxHeight: panelHeight }, compact && { paddingVertical: 16 }]}>
          <ScrollView style={{ width: '100%', minHeight: 0, flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ alignItems: 'center' }}>
          {finalCard && (
            <View style={styles.cardRow}>
              <PlayingCard card={finalCard} width={compact ? 56 : 76} style={{ transform: [{ rotate: '-8deg' }] }} />
            </View>
          )}
          <Avatar name={winner?.name} color={winnerColor} size={compact ? 48 : 56} isBot={winner?.isBot} active />
          <Text style={styles.subtitle}>{gameOver ? 'Game Over' : 'Round over'}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <View style={{ alignSelf: 'stretch', marginTop: 12 }}>
            {players.map((p) => <Text key={p.id} style={styles.subtitle}>{p.name}: {p.score} points / {p.hand.length} cards{p.eliminated ? ' / OUT' : ''}</Text>)}
          </View>
          {error && <Text style={styles.subtitle}>{error}</Text>}
          </ScrollView>
          <View style={{ alignSelf: 'stretch', flexShrink: 0, marginTop: 18, gap: 10 }}>
            <SecondaryButton label="Game menu" size="sm" onPress={onPause} />
            {!gameOver && <PrimaryButton label="Next Round" size="md" onPress={onNextRound} />}
            <SecondaryButton label={gameOver ? 'Game Over - final standings' : 'See round results'} size="md" onPress={onContinue} />
          </View>
        </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    zIndex: 200,
    ...StyleSheet.absoluteFill, backgroundColor: 'rgba(4,6,16,0.72)',
    alignItems: 'center', justifyContent: 'center', padding: 20,
  },
  panel: {
    width: '100%', maxWidth: 360, alignItems: 'center', paddingVertical: 26, paddingHorizontal: 22,
    borderRadius: 28, backgroundColor: colors.glassStrong, borderWidth: 1, borderColor: 'rgba(233,196,106,0.4)',
  },
  cardRow: { marginTop: 0, marginBottom: 14 },
  title: { fontFamily: fonts.display, color: colors.gold, fontSize: 30, marginTop: 14, textAlign: 'center' },
  subtitle: { fontFamily: fonts.regular, color: colors.textSoft, fontSize: 15, marginTop: 6, textAlign: 'center' },
});
