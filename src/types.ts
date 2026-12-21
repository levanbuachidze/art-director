export type ColorMode = "light" | "dark";

export type TokenFormat = "css" | "tailwind-v4" | "tailwind-v3" | "auto";

export interface DetectedStack {
  framework: "next" | "vite" | "astro" | "remix" | "plain";
  styling: "tailwind-v4" | "tailwind-v3" | "css";
  format: "css" | "tailwind-v4" | "tailwind-v3";
  detectedFrom: string[];
}

export interface StylePalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  accentText: string;
  danger: string;
  success: string;
}

export interface StyleTypography {
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  displayWeight: string;
  trackingDisplay: string;
  wordSpacingDisplay?: string;
  scaleRatio: number;
  googleFontsUrl: string;
}

export interface StyleRadii {
  sm: string;
  md: string;
  lg: string;
  pill: string;
}

export interface StyleSpacing {
  baseUnit: string;
  sectionY: string;
  containerMax: string;
}

export interface StyleMotion {
  easing: string;
  durationFast: string;
  durationBase: string;
  philosophy: string;
}

export interface ContrastBand {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  rule: string;
}

export interface TactileButtonSpec {
  shape: "pill" | "sharp" | "rounded";
  iconSpec: string;
  hoverCss: string;
  pressScale: string;
  recipeCss: string;
  secondaryRecipeCss?: string;
}

export interface SurfaceCraftSpec {
  ambientGlow: string;
  glassPanelCss: string;
  tonalElevation: string;
  concentricRadiusRule: string;
  oklchNote: string;
}

export interface MotionSignatureSpec {
  activePillCss: string;
  staggerEntranceCss: string;
  iconSystem: string;
}

export interface AccentVariant {
  role?: "secondary";
  id: string;
  name: string;
  accent: string;
  accentText: string;
  glowRgba: string;
  keywords: string[];
}

export interface ActiveTabTokens {
  trackBg: string;
  activeBg: string;
  activeInk: string;
  activeShadow: string;
  rule: string;
}

export interface DesignStyle {
  id: string;
  name: string;
  tagline: string;
  domains: string[];
  tones: string[];
  mode: ColorMode;
  palette: StylePalette;
  contrastBand: ContrastBand;
  tactileButton: TactileButtonSpec;
  surfaceCraft?: SurfaceCraftSpec;
  motionSignature?: MotionSignatureSpec;
  accentPool?: AccentVariant[];
  selectedAccentVariant?: string;
  activeTabTokens?: ActiveTabTokens;
  typography: StyleTypography;
  radii: StyleRadii;
  spacing: StyleSpacing;
  motion: StyleMotion;
  antiPatterns: string[];
  signatureDetails: string[];
}

export interface InteractiveCenterpiece {
  id: string;
  name: string;
  libraryHint: string;
  polarity: "dark-band" | "light-band" | "full-bleed";
  interactionModel: string;
  fallbackRule: string;
}

export interface ExperiencePattern {
  id: string;
  name: string;
  summary: string;
  implementationHint: string;
}

export interface LayoutSection {
  id: string;
  name: string;
  grid: string;
  purpose: string;
  antiClicheRule: string;
  elements: string[];
}

export interface LayoutBlueprint {
  id: string;
  name: string;
  pageType: string;
  keywords?: string[];
  summary: string;
  gridSystem: string;
  aboveTheFoldRule: string;
  contextGates?: string[];
  visualMediaPlan?: string[];
  interactiveCenterpiece: InteractiveCenterpiece;
  experiencePatterns: ExperiencePattern[];
  sections: LayoutSection[];
  avoid: string[];
  tailwindSkeleton: string;
}

export type AccentMode = "brand" | "ink" | "prismatic";
export type MotionMode = "click-only" | "tactile";

export interface DirectionOptions {
  accentMode?: AccentMode;
  motionMode?: MotionMode;
}

export interface HeroArtifact {
  name: string;
  kind: "avatar-stage" | "editorial-photography" | "hardware-specimen" | "interactive-widget";
  block: string;
  action: string;
  proof: string;
  fallback: string;
}

export interface SignatureDirection {
  heroArtifact: HeroArtifact;
  accentMode: AccentMode;
  accentRule: string;
  motionMode: MotionMode;
  motionRule: string;
}

export interface PickStyleInput extends DirectionOptions {
  styleId?: string;
  product: string;
  domain?: string;
  tone?: string;
  mode?: ColorMode;
  projectDir?: string;
  format?: TokenFormat;
}

export interface PickStyleResult extends SignatureDirection {
  style: DesignStyle;
  score: number;
  matchedReasons: string[];
  detectedStack: DetectedStack;
  tokenSnippet: string;
  cssVariables: string;
  tailwindTheme: string;
  doNotInclude: string[];
  implementationRules: string[];
}

export interface GetLayoutInput extends DirectionOptions {
  pageType: string;
  product?: string;
  density?: "airy" | "balanced" | "compact";
}

export type CraftKitRole =
  | "foundations"
  | "tactile-motion"
  | "ai-native"
  | "data-charts"
  | "atmosphere";

export interface CraftLibrary {
  id: string;
  name: string;
  url: string;
  role: CraftKitRole;
  roleLabel: string;
  summary: string;
  bestFor: string[];
  keywords: string[];
  installHint: string;
}

export interface CraftBudget {
  maxAmbientEffects: number;
  maxInteractiveShowcases: number;
  maxAccentColors: number;
  soundPolicy: string;
  bannedCombinations: string[];
}

export interface CraftKitRecipes {
  recessedSegmentedControl: string;
  stackedDepthCard: string;
  flutedGlassPanel: string;
  tactileSliderToggle: string;
  calmDataChartTokens: string;
  subtleTactileSound: string;
  springTokens: string;
}

export interface CraftKitTsxPrimitives {
  SlidingSegmentedControl: string;
  TactileSwitch: string;
  AppStageFrame: string;
  LivingAtmosphereCanvas: string;
  VisualBentoCard: string;
  PlatformDropdownNav: string;
  PhotoActionHero: string;
  MicroUICard: string;
  DarkGalleryBand: string;
}

export interface CraftMediaBlueprint {
  heroVisualTiers: string[];
  brandEcosystemIcons: string;
  sectionMediaRule: string;
}

export interface GetCraftKitInput extends DirectionOptions {
  query: string;
  polarity?: ColorMode;
  styleId?: string;
}

export interface GetCraftKitResult extends SignatureDirection {
  query: string;
  polarity: ColorMode;
  styleId?: string;
  totalSelected: number;
  recommended: CraftLibrary[];
  recommendedByRole: Partial<Record<CraftKitRole, CraftLibrary[]>>;
  installCommands: string[];
  tsxPrimitives: CraftKitTsxPrimitives;
  mediaBlueprint: CraftMediaBlueprint;
  recipes: CraftKitRecipes;
  craftBudget: CraftBudget;
}

export type CreativeDomain =
  | "commercial-product"
  | "dev-infra"
  | "editorial-ai"
  | "consumer-hardware"
  | "fintech-ops";

export type CreativeTrack =
  | "commercial-product-led"
  | "technical-studio-editorial";

export type NarrativeArcId =
  | "commercial-product-led"
  | "visual-platform-showcase"
  | "editorial-manifesto"
  | "interactive-proof-first"
  | "split-sticky-narrative"
  | "swiss-catalog-index"
  | "cinema-editorial-craft";

export interface PlatformRealismSpec {
  navigationRule: string;
  socialProofRule: string;
  faqAndFooterRule: string;
  copyClarityRule: string;
  darkContrastBandRule: string;
}

export interface CreativeVisualDirection {
  id: string;
  domain: CreativeDomain;
  mediumName: string;
  summary: string;
  authenticVisuals: string[];
  bannedGeneric3DRenders: string[];
  seamAndBlendingRule: string;
  keywords: string[];
}

export interface CreativeCopyDirection {
  id: string;
  domain: CreativeDomain;
  voiceArchetype: string;
  summary: string;
  headlineCadenceRule: string;
  specificityRule: string;
  exampleGoodHeadlines: string[];
  bannedPhrases: string[];
  keywords: string[];
}

export interface NarrativeArcSpec {
  id: NarrativeArcId;
  name: string;
  summary: string;
  domains: CreativeDomain[];
  keywords: string[];
  recommendedPolarity: ColorMode;
  recommendedStyleIds: string[];
  recommendedLayoutId: string;
  recommendedTypographyPairing: string;
  sectionSequence: string[];
  explicitlyOmittedCliches: string[];
}

export interface GetCreativeBriefInput extends DirectionOptions {
  query: string;
  domain?: string;
  tone?: string;
  polarity?: ColorMode;
}

export interface GetCreativeBriefResult extends SignatureDirection {
  query: string;
  track: CreativeTrack;
  matchedDomain: CreativeDomain;
  recommendedPolarity: ColorMode;
  recommendedStyleIds: string[];
  recommendedLayoutId: string;
  recommendedTypographyPairing: string;
  visualDirection: Omit<CreativeVisualDirection, "keywords">;
  copyDirection: Omit<CreativeCopyDirection, "keywords">;
  narrativeArc: Omit<NarrativeArcSpec, "domains" | "keywords">;
  platformRealism?: PlatformRealismSpec;
  bannedVisualCliches: string[];
  antiTemplateLaws: string[];
  rejectionQuestions: string[];
}

export interface GetLayoutResult extends SignatureDirection {
  layout: LayoutBlueprint;
  score: number;
  matchedReasons: string[];
  wireframe: string;
  tailwindSkeleton: string;
  interactiveCenterpiece: InteractiveCenterpiece;
  experiencePatterns: ExperiencePattern[];
  contextGates: string[];
  visualMediaPlan: string[];
  doNotInclude: string[];
}

export type AuditSeverity = "error" | "warning";

export type AuditCategory =
  | "overflow"
  | "overlap"
  | "contrast"
  | "tap-target"
  | "typography"
  | "ai-slop"
  | "accessibility"
  | "ux-integrity"
  | "media"
  | "media-richness"
  | "media-reuse"
  | "copy-slop"
  | "motion-craft"
  | "visual-rhythm"
  | "overlay-clutter"
  | "brand-craft"
  | "mobile-craft"
  | "layout-balance"
  | "alignment"
  | "hierarchy"
  | "style-drift";

export interface AuditRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AuditIssue {
  id: string;
  severity: AuditSeverity;
  category: AuditCategory;
  selector: string;
  message: string;
  details: string;
  suggestedFix: string;
  count?: number;
  rect?: AuditRect;
}

export interface AuditDiff {
  previousScore: number;
  scoreDelta: number;
  fixedCount: number;
  newRegressions: string[];
  remainingCount: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface ExpectedDesignTokens {
  allowedColors?: string[];
  allowedFonts?: string[];
  maxRadiusPx?: number;
}

export type ViewportPreset = "desktop" | "tablet" | "mobile";

export interface CheckUiOptions extends DirectionOptions {
  referenceUrl?: string;
  captureTiles?: boolean;
  includeImages?: boolean;
  url: string;
  viewport?: ViewportSize;
  viewportPreset?: ViewportPreset;
  screenshotPath?: string;
  cleanScreenshotPath?: string;
  annotate?: boolean;
  fullPage?: boolean;
  timeoutMs?: number;
  styleId?: string;
  expectedTokens?: ExpectedDesignTokens;
}

export interface AestheticMetrics {
  whitespaceOccupancy: number;
  mediaAreaRatio: number;
  textAreaRatio: number;
  haslerColorfulness: number;
  quadtreeBalance: number;
  jpegCompressionComplexity: number;
}

export interface CheckUiMetrics extends AestheticMetrics {
  horizontalOverflowPx: number;
  fontFamilies: string[];
  loadedFonts: string[];
  failedFonts: string[];
  brokenImages: number;
  h1FontSizePx: number | null;
  bodyFontSizePx: number;
  borderedBoxCount: number;
  hasVisualCenterpiece: boolean;
  hasHoverTransition: boolean;
  hasReducedMotionRule: boolean;
  distinctSectionBackgrounds: number;
  heroMediaCoveragePct: number;
  uniqueLargeImages: number;
  duplicateImageCount: number;
  mobileHasNavAccess: boolean | null;
  mobileFirstVisualY: number | null;
  totalElementsChecked: number;
}

export interface CheckUiResult {
  referenceDeltas?: AestheticMetrics;
  tiles?: string[];
  visionNote: string;
  url: string;
  viewport: ViewportSize;
  passed: boolean;
  score: number;
  hygieneLabel: string;
  summary: {
    errors: number;
    warnings: number;
    total: number;
  };
  issues: AuditIssue[];
  diff?: AuditDiff;
  screenshotPath?: string;
  cleanScreenshotPath?: string;
  visualCritiqueChecklist: string[];
  critiqueReminder: string;
  metrics: CheckUiMetrics;
}

export type ExtractViewportPreset = "desktop" | "mobile";

export interface ExtractStyleInput {
  depth?: "tokens" | "anatomy";
  brandPrimaryHex?: string;
  emitDesignMd?: boolean;
  url: string;
  viewport?: ExtractViewportPreset;
  timeoutMs?: number;
  projectDir?: string;
  format?: TokenFormat;
}

export interface ExtractedTypographyRole {
  fontFamily: string;
  fontSize: string;
  lineHeight: string;
  fontWeight: string;
}

export interface ExtractedPalette {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  accent: string;
}

export interface ExtractedGeometry {
  radii: string[];
  dominantRadius: string;
  surfaceTreatment: "hairline-borders" | "elevated-shadows" | "mixed";
  containerMaxWidth: string;
}

export interface DetailedAnatomy {
  navigation: { linkCount: number; dropdownCount: number; sticky: boolean; heightPx: number };
  hero: { openTypeFeatures: string; h1TrackingPx: number; hasInput: boolean; alignment: string };
  sectionSequence: Array<{ heading: string; polarity: ColorMode; bgHex: string; grid: string; mediaAreaRatio: number }>;
  elevationSystem: { treatment: ExtractedGeometry["surfaceTreatment"]; shadows: string[]; borderCount: number };
  footer: { type: "none" | "compact" | "directory"; columnCount: number; linkCount: number;
    hasLocalePicker: boolean; hasLegalRow: boolean; invertedDark: boolean };
}

export interface ExtractedCommercialAnatomy extends Partial<DetailedAnatomy> {
  hasPhotographicHero: boolean;
  hasDarkContrastBand: boolean;
  hasDropdownNav: boolean;
  ctaColorStrategy: "brand-vivid" | "solid-ink" | "ivory-dark";
  surfaceElevation: "soft-shadow" | "hairline-flat";
  styleId: string;
  layoutId: string;
}

export interface ExtractStyleResult {
  designMd?: string;
  url: string;
  viewport: ViewportSize;
  mode: ColorMode;
  palette: ExtractedPalette;
  typography: {
    displayFont: string;
    bodyFont: string;
    monoFont: string | null;
    loadedFonts: string[];
    scale: {
      h1: ExtractedTypographyRole | null;
      h2: ExtractedTypographyRole | null;
      body: ExtractedTypographyRole;
    };
  };
  geometry: ExtractedGeometry;
  anatomy: ExtractedCommercialAnatomy;
  detectedStack: DetectedStack;
  tokenSnippet: string;
  cssVariables: string;
  tailwindTheme: string;
  styleContract: string[];
}
