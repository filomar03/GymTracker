/**
 * The app's single source of visual values: colours, radii, type, sizes and
 * spacing. Components read them from here and write no colour, radius or font
 * size of their own (a test enforces it).
 *
 * `Colors` are the values that differ between light and dark mode, read through
 * `useTheme()`. The constants below them are the same in both modes.
 */

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    destructive: '#FF3B30',
    /** Hairlines and dividers. */
    border: '#E0E1E6',
    /** Soft filled input fields (no border). */
    field: '#E6E7EB',
    /** Dialog button text. */
    dialogButton: '#3c87f7',
    dialogDestructive: '#FF3B30',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    destructive: '#FF453A',
    border: '#2E3135',
    field: '#2C2E33',
    dialogButton: '#3c87f7',
    dialogDestructive: '#FF453A',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/** The app accent (buttons, links, highlights), the same in both modes. */
export const Accent = '#3c87f7';
/** Text and icons drawn on the accent colour. */
export const OnAccent = '#ffffff';
/** A finished rest timer. */
export const Success = '#30a46c';
/** A ringing rest timer, and the heaviest-weight graph line. */
export const Alert = '#e5484d';
/** The average-weight graph line. */
export const ChartAverage = Accent;
/** The heaviest-weight graph line. */
export const ChartMax = Alert;
/** The dimmed backdrop behind dialogs. */
export const Overlay = 'rgba(0,0,0,0.5)';
/** The press ripple on tab buttons. */
export const Ripple = 'rgba(127, 127, 127, 0.25)';
/**
 * Plan chain colours (R-PLAN-COLOR): a chain with colour slot `s` takes
 * `PlanPalette[s mod 5]` (see `planColor`). The same in both modes, light
 * enough to keep a dark (`OnPlanColor`) day number readable, and clearly
 * apart from `Accent` and from one another: cyan, pink, orange, yellow, lime.
 */
export const PlanPalette = ["#70eeff", "#ff70a6", "#ff9c5e", "#ffe863", "#c1f34b"] as const;
/** Text on a plan colour (a calendar day filled with its chain's colour), in both modes. */
export const OnPlanColor = '#111111';
/** The splash overlay background. */
export const SplashBackground = '#208AEF';

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/** Border radii; `pill` makes any square a circle and any bar fully round. */
export const Radius = {
  small: 8,
  medium: 12,
  large: 16,
  pill: 999,
} as const;

/**
 * Text styles. `title` is the app bar's, `heading` the in-content title shared
 * by every screen (plan view, tracking, session detail, the plan name field).
 */
export const Type = {
  title: { fontSize: 28, fontWeight: 700, lineHeight: 34 },
  heading: { fontSize: 26, fontWeight: 600, lineHeight: 32 },
  subheading: { fontSize: 18, fontWeight: 600, lineHeight: 24 },
  body: { fontSize: 16, fontWeight: 500, lineHeight: 24 },
  bodySmall: { fontSize: 15, fontWeight: 500, lineHeight: 20 },
  label: { fontSize: 14, fontWeight: 500, lineHeight: 20 },
  small: { fontSize: 13, fontWeight: 500, lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: 500, lineHeight: 16 },
  /** Chart axis and date labels, and chart tooltip captions. */
  micro: { fontSize: 11, fontWeight: 500, lineHeight: 14 },
  tiny: { fontSize: 10, fontWeight: 500, lineHeight: 12 },
  /** A number read at a glance mid-workout (the tracking weight). */
  figure: { fontSize: 22, fontWeight: 700, lineHeight: 28 },
  /** A large icon-like glyph (a plus or chevron drawn as text). */
  glyph: { fontSize: 24, fontWeight: 600, lineHeight: 28 },
} as const;

/** Component sizes. */
export const Size = {
  appBarHeight: 64,
  /** Filled input fields. */
  inputHeight: 44,
  /** Round icon buttons and their touch target. */
  iconButton: 40,
  /** The weight slider's touch height and thumb. */
  sliderHeight: 64,
  sliderThumb: 32,
  /** The weight slider's drawn track thickness. */
  sliderTrack: 6,
  /** The icon size inside an icon button. */
  icon: 22,
  /** One of two icons side by side in a badge. */
  badgeIcon: 16,
  /** The 7-column calendar's day circle. */
  calendarDay: 36,
  /** The colour circle in a home plan card's corner. */
  planMark: 16,
  /** Small round step buttons (reps −/+, set arrows). */
  stepButton: 36,
  /**
   * A tracking card's placeholder while the screen slides in: about a card
   * showing one set, so the swap to the real card moves little.
   */
  trackingPlaceholder: 360,
} as const;
