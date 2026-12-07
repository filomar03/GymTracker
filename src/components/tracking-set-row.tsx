import Slider from "@react-native-community/slider";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureConfig } from "react-native-gesture-handler";

import { Accent, Radius, Size, Spacing, Type } from "@/constants/theme";
import { FilledInput } from "@/components/filled-input";
import { StepButton } from "@/components/step-button";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import { sliderValueAt, sliderXOf, type SliderRange } from "@/utils/slider";
import { formatWeight, parseWeight } from "@/utils/weight";

/** Thumb diameter (dp), above the platform default of about 20. */
export const SLIDER_THUMB_SIZE = Size.sliderThumb;
/**
 * Height (dp) of the slider's touch area. The native control only takes
 * touches on its own ~18 dp (Android) and from the thumb (iOS), whatever its
 * style says, so a gesture over this whole box drives it instead.
 */
export const SLIDER_HEIGHT = Size.sliderHeight;
/**
 * Distance (dp) from each edge of the slider to the ends of its track: the
 * thumb's centre at `min` and at `max`. Android's SeekBar pads 16 dp; iOS's
 * thumb stops half its width in.
 */
export const SLIDER_TRACK_INSET = Platform.OS === "android" ? 16 : SLIDER_THUMB_SIZE / 2;
/** Thickness (dp) of the track the app draws under the native thumb. */
export const SLIDER_TRACK_THICKNESS = Size.sliderTrack;
/** Opacity of the unfilled part of the track: the reduced alpha Android gives its own unfilled track. */
const SLIDER_REST_OPACITY = 0.3;

/**
 * Horizontal drags activate the slider; vertical ones fail it and scroll the
 * screen, as on the progress graphs. Callbacks run on JS: each move sets
 * React state anyway.
 */
const SLIDER_DRAG = {
  activeOffsetX: [-10, 10] as [number, number],
  failOffsetY: [-10, 10] as [number, number],
  runOnJS: true,
};

export interface TrackingSetRowProps {
  /** 1-based set index, in the controls' accessibility labels. */
  setIdx: number;
  reps: number;
  /** The exercise's RIR target, shown as "RIR <n>" below the reps (display only). */
  targetRir?: number;
  /** Current weight (0 included). */
  weight: number;
  /** Slider range and granularity, in weight units. */
  range: SliderRange;
  onRepsChange: (reps: number) => void;
  /**
   * Slider released, or a valid (≥ 0) weight typed on the tapped weight
   * label. The screen decides whether a typed value re-centres the range.
   */
  onWeightChange: (weight: number) => void;
  /**
   * The set is completed (recorded): its reps, slider and weight label are
   * shown but ignore input.
   */
  readOnly?: boolean;
}

/**
 * One set of the tracking screen (its number is in the exercise card's
 * header): reps with −/+ (min 0) and the exercise's RIR target directly
 * below the reps, and the weight as a slider (live value while sliding,
 * reported on release). The slider is dragged from anywhere in its row
 * (R-CMP-SLIDER).
 * Tapping the weight label swaps it for a numeric field holding the current
 * weight; submit / blur reports it and returns to the label. Invalid input is
 * ignored. A read-only row shows the same values with every control disabled,
 * its slider's thumb and filled track in the secondary text colour.
 */
export function TrackingSetRow({
  setIdx,
  reps,
  targetRir,
  weight,
  range,
  onRepsChange,
  onWeightChange,
  readOnly = false,
}: TrackingSetRowProps) {
  const theme = useTheme();
  // The slider's live value while the thumb is being dragged.
  const [sliding, setSliding] = useState<number | null>(null);
  // The weight label's field text while typing.
  const [text, setText] = useState("");
  // Whether the slider's weight label is swapped for a numeric field.
  const [typing, setTyping] = useState(false);

  const startTyping = () => {
    setText(formatWeight(weight));
    setTyping(true);
  };

  // Submit and blur both fire on "done"; the `typing` guard reports once.
  const submitTyped = () => {
    if (!typing) return;
    const value = parseWeight(text);
    if (value !== null) onWeightChange(value);
    setText("");
    setTyping(false);
  };

  // The slider gets a stable release handler, so a new `onWeightChange`
  // identity (one per parent render) never reaches the native slider.
  const onWeightChangeRef = useRef(onWeightChange);
  useEffect(() => {
    onWeightChangeRef.current = onWeightChange;
  }, [onWeightChange]);
  const handleRelease = useCallback((value: number) => {
    setSliding(null);
    onWeightChangeRef.current(value);
  }, []);

  const shownWeight = sliding ?? weight;

  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <View style={styles.reps}>
          <StepButton
            glyph="−"
            label={`Fewer reps for set ${setIdx}`}
            disabled={readOnly || reps <= 0}
            onPress={() => onRepsChange(reps - 1)}
          />
          <View testID={`reps-column-${setIdx}`} style={styles.repsColumn}>
            <ThemedText style={styles.repsLabel}>{reps} reps</ThemedText>
            {targetRir !== undefined && (
              <ThemedText themeColor="textSecondary" style={styles.rir}>
                RIR {targetRir}
              </ThemedText>
            )}
          </View>
          <StepButton
            glyph="+"
            label={`More reps for set ${setIdx}`}
            disabled={readOnly}
            onPress={() => onRepsChange(reps + 1)}
          />
        </View>
      </View>

      <View style={styles.weightRow}>
        <WeightSlider
          min={range.min}
          max={range.max}
          step={range.step}
          value={shownWeight}
          trackColor={theme.textSecondary}
          disabled={readOnly}
          onSliding={setSliding}
          onRelease={handleRelease}
        />
        {typing && !readOnly ? (
          <FilledInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={submitTyped}
            onBlur={submitTyped}
            autoFocus
            selectTextOnFocus
            keyboardType="decimal-pad"
            returnKeyType="done"
            accessibilityLabel={`Weight for set ${setIdx}`}
            style={styles.typedWeight}
          />
        ) : (
          <Pressable
            accessibilityLabel={`Type weight for set ${setIdx}`}
            disabled={readOnly}
            onPress={startTyping}
            hitSlop={8}
          >
            <ThemedText numberOfLines={1} style={[styles.weightLabel, !readOnly && styles.weightTappable]}>
              {formatWeight(shownWeight)}
            </ThemedText>
          </Pressable>
        )}
      </View>
    </View>
  );
}

interface WeightSliderProps {
  min: number;
  max: number;
  step: number;
  /** The weight shown: the live value while dragging, else the stored one. */
  value: number;
  /** The unfilled track, and the thumb and filled track while disabled (the secondary text colour). */
  trackColor: string;
  /** Drags and the native control's own adjustments are ignored, and the slider looks inactive. */
  disabled: boolean;
  /** Live value while dragging, null when a drag is cancelled (must be stable). */
  onSliding: (value: number | null) => void;
  /** Drag released, or the native control adjusted and let go (must be stable). */
  onRelease: (value: number) => void;
}

/**
 * The weight slider, isolated so it re-renders only when its range, value or
 * colour change: not on timer ticks or parent renders. A horizontal drag
 * anywhere in its 56 dp box moves the value to the finger's position on the
 * track, in the native control's own steps; the native slider under it takes
 * no touches and only shows the value (its accessibility actions still
 * report through `onSliding` / `onRelease`). `value` is clamped into the
 * range and never non-finite, so the native side only ever receives a
 * position it can show. Disabled, its thumb and filled track take
 * `trackColor` instead of Accent (an explicit tint overrides the platform's
 * own disabled look), at the same size and position.
 *
 * The native track is a ~2 dp hairline on Android with no thickness prop, so
 * its tints are transparent and the app draws a 6 dp pill track behind it:
 * the full track between the insets, faint, and the filled part up to the
 * thumb's centre (`sliderXOf`, the same mapping as the drag), in the tint.
 */
const WeightSlider = memo(function WeightSlider({
  min,
  max,
  step,
  value,
  trackColor,
  disabled,
  onSliding,
  onRelease,
}: WeightSliderProps) {
  const tint = disabled ? trackColor : Accent;
  const position = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

  // Read by the drag callbacks, which are rebuilt only when `disabled`
  // changes, so the renders a drag causes never rebuild the active gesture.
  const latest = useRef({ range: { min, max, step }, disabled, onSliding, onRelease });
  useEffect(() => {
    latest.current = { range: { min, max, step }, disabled, onSliding, onRelease };
  });
  const width = useRef(0);
  // The laid-out width, for the drawn track (the ref serves the gesture).
  const [trackWidth, setTrackWidth] = useState(0);
  const fillEnd = trackWidth > 0 ? sliderXOf(position, trackWidth, SLIDER_TRACK_INSET, { min, max, step }) : SLIDER_TRACK_INSET;
  // The value under the finger during a drag, null outside one.
  const dragged = useRef<number | null>(null);

  const gesture = usePanGesture(
    useMemo<PanGestureConfig>(() => {
      const follow = (x: number) => {
        if (latest.current.disabled) return;
        const next = sliderValueAt(x, width.current, SLIDER_TRACK_INSET, latest.current.range);
        if (next === dragged.current) return;
        dragged.current = next;
        latest.current.onSliding(next);
      };
      return {
        ...SLIDER_DRAG,
        enabled: !disabled,
        onActivate: (e) => follow(e.x),
        onUpdate: (e) => follow(e.x),
        onDeactivate: (e) => {
          const released = dragged.current;
          dragged.current = null;
          if (released === null) return;
          if (e.canceled) latest.current.onSliding(null);
          else latest.current.onRelease(released);
        },
      };
    }, [disabled]),
  );

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={styles.slider}
        onLayout={(event) => {
          width.current = event.nativeEvent.layout.width;
          setTrackWidth(event.nativeEvent.layout.width);
        }}
      >
        <View
          testID="weight-slider-track"
          pointerEvents="none"
          style={[
            styles.track,
            { width: Math.max(0, trackWidth - 2 * SLIDER_TRACK_INSET), backgroundColor: trackColor, opacity: SLIDER_REST_OPACITY },
          ]}
        />
        <View
          testID="weight-slider-fill"
          pointerEvents="none"
          style={[styles.track, { width: Math.max(0, fillEnd - SLIDER_TRACK_INSET), backgroundColor: tint }]}
        />
        <View pointerEvents="none">
          <Slider
            minimumValue={min}
            maximumValue={max}
            step={step}
            value={position}
            disabled={disabled}
            thumbSize={SLIDER_THUMB_SIZE}
            onValueChange={onSliding}
            onSlidingComplete={onRelease}
            minimumTrackTintColor="transparent"
            maximumTrackTintColor="transparent"
            thumbTintColor={tint}
          />
        </View>
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  row: {
    gap: Spacing.one,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  reps: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  // The reps text with the exercise's RIR target directly below it, centred
  // between the − and + buttons, which centre on the two lines together.
  repsColumn: {
    alignItems: "center",
  },
  // The exercise's target, below the reps; not a control.
  rir: {
    ...Type.label,
  },
  repsLabel: {
    ...Type.subheading,
    minWidth: Spacing.six + Spacing.three,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  weightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
  },
  slider: {
    flex: 1,
    height: SLIDER_HEIGHT,
    justifyContent: "center",
  },
  // The drawn track, vertically centred under the native thumb.
  track: {
    position: "absolute",
    left: SLIDER_TRACK_INSET,
    top: (SLIDER_HEIGHT - SLIDER_TRACK_THICKNESS) / 2,
    height: SLIDER_TRACK_THICKNESS,
    borderRadius: Radius.pill,
  },
  weightLabel: {
    ...Type.figure,
    width: Spacing.six + Spacing.four,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  weightTappable: {
    color: Accent,
  },
  typedWeight: {
    width: Spacing.six + Spacing.four,
    textAlign: "center",
  },
});
