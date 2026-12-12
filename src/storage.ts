import { DEFAULT_SETTINGS, type CalcSettings } from './calculations';

export interface SavedPlan {
  id: string;
  name: string;
  settings: CalcSettings;
  savedAt: string;
}

const PLANS_KEY = 'investitsiya-kalkulyatori-rejalar-v1';
const SESSION_KEY = 'investitsiya-kalkulyatori-joriy-v1';

function isCalcSettings(value: unknown): value is CalcSettings {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.initial === 'string' &&
    typeof v.monthly === 'string' &&
    typeof v.rate === 'string' &&
    typeof v.term === 'string' &&
    typeof v.inflation === 'string' &&
    typeof v.commission === 'string' &&
    (v.period === 'monthly' || v.period === 'effectiveAnnual') &&
    (v.termMode === 'months' || v.termMode === 'years')
  );
}

export function loadPlans(): SavedPlan[] {
  try {
    const raw = localStorage.getItem(PLANS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedPlan => {
      if (typeof item !== 'object' || item === null) return false;
      const p = item as Record<string, unknown>;
      return (
        typeof p.id === 'string' &&
        typeof p.name === 'string' &&
        typeof p.savedAt === 'string' &&
        isCalcSettings(p.settings)
      );
    });
  } catch {
    return [];
  }
}

export function savePlans(plans: SavedPlan[]): void {
  try {
    localStorage.setItem(PLANS_KEY, JSON.stringify(plans));
  } catch {
    /* brauzer xotirasi mavjud bo'lmasa, hech narsa qilmaymiz */
  }
}

export function loadCurrentSettings(): CalcSettings {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed: unknown = JSON.parse(raw);
    return isCalcSettings(parsed) ? parsed : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveCurrentSettings(settings: CalcSettings): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(settings));
  } catch {
    /* e'tiborsiz */
  }
}

export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
