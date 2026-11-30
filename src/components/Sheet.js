import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '../ui/theme';
import useSheetAccessibility from '../hooks/useSheetAccessibility';

// Bottom sheet rendered inside the screen (not a native Modal) so Reanimated
// entry animations work identically on Android, iOS and web. Closing removes
// interactive content immediately so a quick reopen cannot retain old buttons.
export default function Sheet({ visible, onClose, title, subtitle, children, dismissable = true }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const sheetRef = useSheetAccessibility(visible, onClose, dismissable);
  if (!visible) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 300 }]} pointerEvents="box-none">
      <Animated.View entering={FadeIn.duration(180)} style={StyleSheet.absoluteFill}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.scrim]}
          onPress={dismissable ? onClose : undefined}
          accessibilityLabel="Close"
          accessible={false}
          {...(Platform.OS === 'web' ? { tabIndex: -1, 'aria-hidden': true } : null)}
        />
      </Animated.View>
      <Animated.View
        ref={sheetRef}
        accessibilityViewIsModal
        onAccessibilityEscape={dismissable ? onClose : undefined}
        {...(Platform.OS === 'web' ? { role: 'dialog', 'aria-modal': true, 'aria-label': title } : null)}
        entering={SlideInDown.springify().damping(20).stiffness(220)}
        style={[styles.sheet, { maxHeight: height - insets.top, paddingBottom: Math.max(insets.bottom, 16) + 8 }]}
      >
        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled">
          <View style={styles.handle} />
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(3,5,14,0.62)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '100%',
    backgroundColor: colors.glassStrong, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 20, paddingTop: 10,
  },
  handle: {
    alignSelf: 'center', width: 42, height: 4.5, borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.22)', marginBottom: 14,
  },
  title: { fontFamily: fonts.display, color: colors.text, fontSize: 24, textAlign: 'center' },
  subtitle: {
    fontFamily: fonts.regular, color: colors.textMuted, fontSize: 14,
    textAlign: 'center', marginTop: 4, marginBottom: 6,
  },
});
