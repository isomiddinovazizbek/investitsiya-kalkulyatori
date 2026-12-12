/**
 * Hisoblash mantig'i UI'dan butunlay ajratilgan: bu modul React'ga bog'liq emas.
 * Barcha oraliq hisoblar yaxlitlanmaydi, yaxlitlash faqat ekranda chiqarishda amalga oshiriladi.
 */

export type RatePeriod = 'monthly' | 'effectiveAnnual';
export type TermMode = 'months' | 'years';

export interface CalcSettings {
  initial: string;
  monthly: string;
  rate: string;
  period: RatePeriod;
  termMode: TermMode;
  term: string;
  inflation: string;
  commission: string;
}

export interface GoalSettings {
  goal: string;
  initial: string;
  term: string;
  termMode: TermMode;
  rate: string;
  period: RatePeriod;
  commission: string;
}

export const DEFAULT_SETTINGS: CalcSettings = {
  initial: '1000000',
  monthly: '100000',
  rate: '2',
  period: 'monthly',
  termMode: 'months',
  term: '12',
  inflation: '0',
  commission: '0',
};

export const DEFAULT_GOAL: GoalSettings = {
  goal: '1200000',
  initial: '0',
  term: '12',
  termMode: 'months',
  rate: '0',
  period: 'monthly',
  commission: '0',
};

export type FieldName = 'initial' | 'monthly' | 'rate' | 'term' | 'inflation' | 'commission' | 'goal';
export type FieldErrors = Partial<Record<FieldName, string>>;

export interface CalcParams {
  initial: number;
  monthlyContribution: number;
  ratePercent: number;
  period: RatePeriod;
  months: number;
  annualInflationPercent: number;
  monthlyCommissionPercent: number;
}

export interface MonthPoint {
  month: number;
  balance: number;
  contributed: number;
  interest: number;
  commission: number;
}

export interface CalculationResult {
  finalBalance: number;
  totalContributed: number;
  netResult: number;
  firstMonthResult: number;
  todayValue: number;
  months: number;
  monthlyRate: number;
  points: MonthPoint[];
}

export interface GoalParams {
  goal: number;
  initial: number;
  months: number;
  ratePercent: number;
  period: RatePeriod;
  monthlyCommissionPercent: number;
}

/** Vergul va nuqta bilan yozilgan kasrlarni, shuningdek bo'shliqlarni qabul qiladi. */
export function parseInput(raw: string): number | null {
  const normalized = raw.replace(/\s/g, '').replace(',', '.');
  if (normalized === '' || normalized === '-' || normalized === '.' || normalized === '-.') return null;
  if (!/^-?\d*\.?\d*$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Oylik ekvivalent daromad: Oylik uchun r/100, Yillik samarali uchun (1+r)^(1/12)-1. */
export function monthlyRateFromPercent(ratePercent: number, period: RatePeriod): number {
  const decimal = ratePercent / 100;
  return period === 'monthly' ? decimal : Math.pow(1 + decimal, 1 / 12) - 1;
}

function monthsFromTerm(term: number, mode: TermMode): number {
  return mode === 'months' ? term : term * 12;
}

function validateTerm(term: number | null, mode: TermMode, errors: FieldErrors): void {
  if (term === null) {
    errors.term = 'Muddatni kiriting';
    return;
  }
  const months = monthsFromTerm(term, mode);
  if (months <= 0) {
    errors.term = 'Muddat 0 dan katta bo‘lishi kerak';
  } else if (!Number.isInteger(months)) {
    errors.term = 'Muddat butun oylarga aylanishi kerak';
  } else if (months > 1200) {
    errors.term = 'Muddat juda katta (eng ko‘pi 1200 oy)';
  }
}

function validateMoney(value: number | null, field: FieldName, errors: FieldErrors): void {
  if (value === null) {
    errors[field] = 'Summani kiriting';
  } else if (value < 0) {
    errors[field] = 'Summa manfiy bo‘lmasligi kerak';
  }
}

function validateRate(value: number | null, errors: FieldErrors): void {
  if (value === null) {
    errors.rate = 'Foizni kiriting';
  } else if (value < -100) {
    errors.rate = 'Daromad −100% dan past bo‘lmasligi kerak';
  }
}

function validateCommission(value: number | null, errors: FieldErrors): void {
  if (value === null) {
    errors.commission = 'Komissiyani kiriting';
  } else if (value < 0 || value > 100) {
    errors.commission = 'Komissiya 0–100% oralig‘ida bo‘lishi kerak';
  }
}

export function validateSettings(s: CalcSettings): FieldErrors {
  const errors: FieldErrors = {};
  validateMoney(parseInput(s.initial), 'initial', errors);
  validateMoney(parseInput(s.monthly), 'monthly', errors);
  validateRate(parseInput(s.rate), errors);
  validateCommission(parseInput(s.commission), errors);

  const inflation = parseInput(s.inflation);
  if (inflation === null) errors.inflation = 'Inflyatsiyani kiriting';
  else if (inflation < 0) errors.inflation = 'Inflyatsiya manfiy bo‘lmasligi kerak';

  validateTerm(parseInput(s.term), s.termMode, errors);
  return errors;
}

export function validateGoalSettings(s: GoalSettings): FieldErrors {
  const errors: FieldErrors = {};
  const goal = parseInput(s.goal);
  if (goal === null) errors.goal = 'Maqsad summasini kiriting';
  else if (goal <= 0) errors.goal = 'Maqsad summasi 0 dan katta bo‘lishi kerak';

  validateMoney(parseInput(s.initial), 'initial', errors);
  validateRate(parseInput(s.rate), errors);
  validateCommission(parseInput(s.commission), errors);
  validateTerm(parseInput(s.term), s.termMode, errors);
  return errors;
}

export function toCalcParams(s: CalcSettings): CalcParams {
  return {
    initial: parseInput(s.initial) ?? 0,
    monthlyContribution: parseInput(s.monthly) ?? 0,
    ratePercent: parseInput(s.rate) ?? 0,
    period: s.period,
    months: monthsFromTerm(parseInput(s.term) ?? 0, s.termMode),
    annualInflationPercent: parseInput(s.inflation) ?? 0,
    monthlyCommissionPercent: parseInput(s.commission) ?? 0,
  };
}

export function toGoalParams(s: GoalSettings): GoalParams {
  return {
    goal: parseInput(s.goal) ?? 0,
    initial: parseInput(s.initial) ?? 0,
    months: monthsFromTerm(parseInput(s.term) ?? 0, s.termMode),
    ratePercent: parseInput(s.rate) ?? 0,
    period: s.period,
    monthlyCommissionPercent: parseInput(s.commission) ?? 0,
  };
}

/** Asosiy hisoblash: daromad -> komissiya -> oy oxirida qo'shimcha pul. */
export function calculate(params: CalcParams): CalculationResult {
  const monthlyRate = monthlyRateFromPercent(params.ratePercent, params.period);
  const commissionRate = params.monthlyCommissionPercent / 100;
  const inflationRate = params.annualInflationPercent / 100;

  let balance = params.initial;
  let contributed = params.initial;
  let firstMonthResult = 0;

  const points: MonthPoint[] = [
    { month: 0, balance, contributed, interest: 0, commission: 0 },
  ];

  for (let month = 1; month <= params.months; month += 1) {
    const interest = balance * monthlyRate;
    const afterReturn = balance + interest;
    const commission = afterReturn * commissionRate;

    balance = afterReturn - commission;
    contributed += params.monthlyContribution;
    balance += params.monthlyContribution;

    if (month === 1) firstMonthResult = interest - commission;

    points.push({ month, balance, contributed, interest, commission });
  }

  const finalBalance = balance;
  const netResult = finalBalance - contributed;
  const todayValue = finalBalance / Math.pow(1 + inflationRate, params.months / 12);

  return {
    finalBalance,
    totalContributed: contributed,
    netResult,
    firstMonthResult,
    todayValue,
    months: params.months,
    monthlyRate,
    points,
  };
}

/**
 * Maqsadga yetish uchun kerakli oylik qo'shimcha.
 * Har oy oxirida qo‘shiladi, natija keyingi butun so‘mga yuqoriga yaxlitlanadi.
 */
export function requiredMonthlyContribution(params: GoalParams): number {
  const monthlyRate = monthlyRateFromPercent(params.ratePercent, params.period);
  const growth = (1 + monthlyRate) * (1 - params.monthlyCommissionPercent / 100);
  const n = params.months;
  const power = Math.pow(growth, n);
  const initialAtEnd = params.initial * power;

  if (initialAtEnd >= params.goal) return 0;

  let needed: number;
  if (Math.abs(growth - 1) < 1e-12 || Math.abs(power - 1) < 1e-12) {
    needed = (params.goal - params.initial) / n;
  } else {
    needed = ((params.goal - initialAtEnd) * (growth - 1)) / (power - 1);
  }

  if (!Number.isFinite(needed) || needed <= 0) return 0;

  const epsilon = Math.max(1e-9, Math.abs(needed) * 1e-12);
  return Math.ceil(needed - epsilon);
}
