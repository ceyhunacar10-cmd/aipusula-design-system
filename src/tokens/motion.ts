// ==========================================
// AIPUSULA DESIGN SYSTEM - MOTION SSOT (Master)
// ==========================================

export const motionMasterTokens = {
  duration: {
    instant: { ms: 75, s: 0.075, css: "75ms" },
    fast: { ms: 150, s: 0.15, css: "150ms" },
    normal: { ms: 300, s: 0.3, css: "300ms" },
    slow: { ms: 500, s: 0.5, css: "500ms" },
    extraSlow: { ms: 800, s: 0.8, css: "800ms" },
  },
  aurora: {
    slowLoop: { s: 12, css: "12s" },
    normalLoop: { s: 15, css: "15s" },
  },
  ease: {
    standard: { values: [0.2, 0, 0, 1] as const, css: "cubic-bezier(0.2, 0, 0, 1)" },
    emphasized: { values: [0.3, 0, 0.1, 1] as const, css: "cubic-bezier(0.3, 0, 0.1, 1)" },
    decelerate: { values: [0, 0, 0.2, 1] as const, css: "cubic-bezier(0, 0, 0.2, 1)" },
    accelerate: { values: [0.4, 1, 1, 1] as const, css: "cubic-bezier(0.4, 1, 1, 1)" },
    spring: { values: [0.175, 0.885, 0.32, 1.275] as const, css: "cubic-bezier(0.175, 0.885, 0.32, 1.275)" },
  },
  scale: {
    hover: 1.02,
    press: 0.97,
    focus: 1.01,
  },
  opacity: {
    fadeIn: 1,
    fadeOut: 0,
    disabled: 0.4,
    muted: 0.7,
  },
  blur: {
    sm: "8px",
    md: "16px",
    lg: "24px",
    xl: "40px",
  },
  translate: {
    yExit: "var(--space-2)",
    xExit: "var(--space-2)",
  }
} as const;

// Framer Motion için optimize edilmiş türetilmiş adaptör (Drift-free)
export const motionTokens = {
  duration: {
    instant: motionMasterTokens.duration.instant.s,
    fast: motionMasterTokens.duration.fast.s,
    normal: motionMasterTokens.duration.normal.s,
    slow: motionMasterTokens.duration.slow.s,
    extraSlow: motionMasterTokens.duration.extraSlow.s,
  },
  aurora: {
    slowLoop: motionMasterTokens.aurora.slowLoop.s,
    normalLoop: motionMasterTokens.aurora.normalLoop.s,
  },
  ease: {
    standard: motionMasterTokens.ease.standard.values,
    emphasized: motionMasterTokens.ease.emphasized.values,
    decelerate: motionMasterTokens.ease.decelerate.values,
    accelerate: motionMasterTokens.ease.accelerate.values,
    spring: motionMasterTokens.ease.spring.values,
  },
  scale: motionMasterTokens.scale,
  opacity: motionMasterTokens.opacity,
  blur: motionMasterTokens.blur,
};
