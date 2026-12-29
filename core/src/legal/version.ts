/**
 * Single source of truth for the active legal terms & disclaimer version.
 *
 * Shared between Electron main process (which gates background services,
 * updater checks, hotkeys, and macros until acceptance) and the renderer UI
 * (OnboardingPage, LegalConsentGate, LegalModal).
 *
 * Bump this value whenever material legal terms or risk disclosures change,
 * and keep DISCLAIMER.md, PRIVACY.md, and build/installer-license.txt in sync
 * (enforced by src/legal/legalSync.test.ts).
 */
export const CURRENT_LEGAL_VERSION = "2026-12-29-v1";
