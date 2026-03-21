import MaskedView from "@react-native-masked-view/masked-view";
import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";

// ─── Deterministic hash — replaces Math.random() ──────────────
// Returns a stable float in [0, 1) for any (index, variant) pair.
// Same input always gives same output → positions never reshuffle on re-render.
function dRand(i, variant) {
  const x = Math.sin(i * 127.1 + variant * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ─── Position generator ───────────────────────────────────────
// Grid-based layout: 4 per row, growing upward from baseY.
// Tight spacingY so emojis sit on top of each other like objects in a jar.
function generatePositions(count) {
  const cols     = 4;
  const spacingX = 36;   // horizontal gap between emoji centres
  const spacingY = 22;   // tight vertical gap → emojis touch/overlap slightly
  const baseY    = 195;  // bottom row sits near the floor of the jar body
  const startX   = 28;

  const positions = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;

    // Tiny horizontal nudge per row so columns aren't perfectly aligned
    const rowOffset = (row % 2) * 6;

    positions.push({
      top:    baseY - row * spacingY,
      left:   startX + col * spacingX + rowOffset,
      rotate: `${Math.round((dRand(i, 0) * 8) - 4)}deg`, // -4° .. +4°
      zIndex: i,
    });
  }
  return positions;
}

// ─── Component ────────────────────────────────────────────────
export default function MoodJar({ emojis = [], moods = [] }) {
  // Accept either a plain string array (emojis) or mood objects with .emoji
  const items =
    emojis.length > 0
      ? emojis
      : moods.map((m) => (typeof m === "string" ? m : m.emoji));

  const capped    = items.slice(0, 12);
  const positions = generatePositions(capped.length);  // stable, no useState needed

  // One Animated.Value per slot; lives in a ref so it survives re-renders
  const anims = useRef([]);

  // Tracks which indices have already dropped — prevents re-animating on re-render
  const seen = useRef(new Set());

  // Initialise any missing animation values before render (ref mutation is safe here)
  capped.forEach((_, i) => {
    if (!anims.current[i]) {
      // New emoji → start above the jar; already-seen emoji → already at rest
      anims.current[i] = new Animated.Value(seen.current.has(i) ? 0 : -280);
    }
  });

  useEffect(() => {
    // Find indices that haven't animated yet
    const fresh = capped.map((_, i) => i).filter((i) => !seen.current.has(i));
    fresh.forEach((i) => seen.current.add(i));

    if (fresh.length === 0) return;

    // Drop all fresh emojis with a staggered spring — lands and settles, no flying
    Animated.stagger(
      60,
      fresh.map((i) =>
        Animated.spring(anims.current[i], {
          toValue:        0,
          speed:          14,
          bounciness:      1,
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [capped.length]); // re-runs only when count changes

  return (
    <View style={styles.container}>
      {/*
        MaskedView clips the emoji layer to the jar shape.
        jar-mask.png must be a white-on-transparent silhouette.
      */}
      <MaskedView
        style={styles.jar}
        maskElement={
          <Image
            source={require("../assets/images/jar-mask.png")}
            style={styles.jar}
            resizeMode="contain"
          />
        }
      >
        <View style={styles.inner}>
          {capped.map((emoji, i) => {
            const pos  = positions[i];
            const anim = anims.current[i];
            if (!pos || !anim) return null;

            return (
              <Animated.Text
                key={i}
                style={[
                  styles.emoji,
                  {
                    top:     pos.top,
                    left:    pos.left,
                    zIndex:  pos.zIndex,
                    transform: [
                      { translateY: anim },
                      { rotate: pos.rotate },
                    ],
                  },
                ]}
              >
                {emoji}
              </Animated.Text>
            );
          })}
        </View>
      </MaskedView>

      {/*
        jar.png paints the glass rim and highlights on top of the emojis.
        Must have a transparent interior in the PNG.
      */}
      <Image
        source={require("../assets/images/jar.png")}
        style={styles.overlay}
        resizeMode="contain"
        pointerEvents="none"
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: {
    alignItems:     "center",
    justifyContent: "center",
  },
  jar: {
    width:  200,
    height: 260,
  },
  inner: {
    flex: 1,
  },
  emoji: {
    position:          "absolute",
    fontSize:           22,
    includeFontPadding: false,
    lineHeight:         22,
  },
  overlay: {
    position: "absolute",
    width:    200,
    height:   260,
  },
});
