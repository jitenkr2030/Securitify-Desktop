// ============================================
// Securitify Platform - Shared Package
// ============================================

// Export all types
export * from './types/index.js';

// Export all utilities
export * from './utils/index.js';

// Package version
export const VERSION = '1.0.0';

// Platform identification
export const PLATFORM = {
  DESKTOP: 'desktop',
  MOBILE: 'mobile',
  WEB: 'web',
  SERVER: 'server'
} as const;

export type PlatformType = typeof PLATFORM.DESKTOP | typeof PLATFORM.MOBILE | typeof PLATFORM.WEB | typeof PLATFORM.SERVER;
