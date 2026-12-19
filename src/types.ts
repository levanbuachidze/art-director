export type ColorMode = "light" | "dark";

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

export interface DesignStyle {
  id: string;
  name: string;
  tagline: string;
  domains: string[];
  tones: string[];
  mode: ColorMode;
  palette: StylePalette;
  typography: StyleTypography;
  radii: StyleRadii;
  spacing: StyleSpacing;
  motion: StyleMotion;
  antiPatterns: string[];
  signatureDetails: string[];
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
  summary: string;
  gridSystem: string;
  aboveTheFoldRule: string;
  sections: LayoutSection[];
  avoid: string[];
}

export interface PickStyleInput {
  product: string;
  domain?: string;
  tone?: string;
  mode?: ColorMode;
}

export interface PickStyleResult {
  style: DesignStyle;
  score: number;
  matchedReasons: string[];
  cssVariables: string;
  tailwindTheme: string;
  implementationRules: string[];
}

export interface GetLayoutInput {
  pageType: string;
  product?: string;
  density?: "airy" | "balanced" | "compact";
}

export interface GetLayoutResult {
  layout: LayoutBlueprint;
  score: number;
  matchedReasons: string[];
  wireframe: string;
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
  | "media";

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
  rect?: AuditRect;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface CheckUiOptions {
  url: string;
  viewport?: ViewportSize;
  screenshotPath?: string;
  fullPage?: boolean;
  timeoutMs?: number;
}

export interface CheckUiMetrics {
  horizontalOverflowPx: number;
  fontFamilies: string[];
  brokenImages: number;
  totalElementsChecked: number;
}

export interface CheckUiResult {
  url: string;
  viewport: ViewportSize;
  passed: boolean;
  score: number;
  summary: {
    errors: number;
    warnings: number;
    total: number;
  };
  issues: AuditIssue[];
  screenshotPath?: string;
  metrics: CheckUiMetrics;
}
