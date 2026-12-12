import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  calculate,
  DEFAULT_GOAL,
  parseInput,
  requiredMonthlyContribution,
  toCalcParams,
  toGoalParams,
  validateGoalSettings,
  validateSettings,
  type CalcSettings,
  type FieldErrors,
  type GoalSettings,
  type RatePeriod,
  type TermMode,
} from './calculations';
import { Field, Segmented } from './components/Field';
import { GrowthChart, type ChartScenario } from './components/GrowthChart';
import { formatMoney } from './format';
import {
  createId,
  loadCurrentSettings,
  loadPlans,
  saveCurrentSettings,
  savePlans,
  type SavedPlan,
} from './storage';

type Tab = 'calc' | 'goal' | 'saved';

const TABS: { id: Tab; label: string }[] = [
  { id: 'calc', label: 'Hisoblash' },
  { id: 'goal', label: 'Maqsad' },
  { id: 'saved', label: 'Saqlangan rejalar' },
];

const PERIOD_OPTIONS: { value: RatePeriod; label: string }[] = [
  { value: 'monthly', label: 'Oylik' },
  { value: 'effectiveAnnual', label: 'Yillik samarali' },
];

const TERM_OPTIONS: { value: TermMode; label: string }[] = [
  { value: 'months', label: 'Oy' },
  { value: 'years', label: 'Yil' },
];

const DISCLAIMER = 'Bu siz kiritgan foizga asoslangan taxmin. Haqiqiy daromad o‘zgarishi mumkin.';

function percentLabel(value: number): string {
  return `${Number(value.toFixed(4))}%`;
}

function monthsLabel(months: number): string {
  return `${months} oy`;
}

interface AdvancedToggleProps {
  open: boolean;
  onClick: () => void;
  controls: string;
  hasError?: boolean;
}

function AdvancedToggle({ open, onClick, controls, hasError }: AdvancedToggleProps) {
  return (
    <button
      type="button"
      className="advanced-toggle"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onClick}
    >
      <span>Qo‘shimcha sozlamalar{hasError ? ' · xatolar bor' : ''}</span>
      <span aria-hidden="true">{open ? '−' : '+'}</span>
    </button>
  );
}

interface CalcInputsProps {
  prefix: string;
  settings: CalcSettings;
  errors: FieldErrors;
  onChange: (patch: Partial<CalcSettings>) => void;
  showAdvanced: boolean;
  onToggleAdvanced: () => void;
  title?: string;
  extraTop?: ReactNode;
}

function CalcInputs({
  prefix,
  settings,
  errors,
  onChange,
  showAdvanced,
  onToggleAdvanced,
  title,
  extraTop,
}: CalcInputsProps) {
  return (
    <div className="card">
      {title ? <h2 className="card-title">{title}</h2> : null}
      {extraTop}
      <Field
        id={`${prefix}-initial`}
        label="Boshlang‘ich summa"
        value={settings.initial}
        suffix="so‘m"
        error={errors.initial}
        onChange={(value) => onChange({ initial: value })}
      />
      <Field
        id={`${prefix}-monthly`}
        label="Har oy qo‘shiladigan summa"
        value={settings.monthly}
        suffix="so‘m"
        error={errors.monthly}
        onChange={(value) => onChange({ monthly: value })}
      />
      <Field
        id={`${prefix}-rate`}
        label="Taxminiy daromad foizi"
        value={settings.rate}
        suffix="%"
        error={errors.rate}
        hint="Manfiy foiz ham kiritish mumkin."
        onChange={(value) => onChange({ rate: value })}
      />
      <Segmented
        idPrefix={`${prefix}-period`}
        label="Foiz davri"
        value={settings.period}
        options={PERIOD_OPTIONS}
        onChange={(value) => onChange({ period: value })}
      />
      <Segmented
        idPrefix={`${prefix}-term-mode`}
        label="Muddat birligi"
        value={settings.termMode}
        options={TERM_OPTIONS}
        onChange={(value) => onChange({ termMode: value })}
      />
      <Field
        id={`${prefix}-term`}
        label={settings.termMode === 'months' ? 'Muddat' : 'Muddat (yilda)'}
        value={settings.term}
        suffix={settings.termMode === 'months' ? 'oy' : 'yil'}
        error={errors.term}
        onChange={(value) => onChange({ term: value })}
      />
      <AdvancedToggle
        open={showAdvanced}
        onClick={onToggleAdvanced}
        controls={`${prefix}-advanced`}
        hasError={Boolean(errors.inflation || errors.commission)}
      />
      {showAdvanced ? (
        <div className="advanced-body" id={`${prefix}-advanced`}>
          <Field
            id={`${prefix}-inflation`}
            label="Yillik inflyatsiya foizi"
            value={settings.inflation}
            suffix="%"
            error={errors.inflation}
            onChange={(value) => onChange({ inflation: value })}
          />
          <Field
            id={`${prefix}-commission`}
            label="Oylik komissiya foizi"
            value={settings.commission}
            suffix="%"
            error={errors.commission}
            onChange={(value) => onChange({ commission: value })}
          />
        </div>
      ) : null}
    </div>
  );
}

function ResultCard({
  label,
  value,
  badge,
  note,
}: {
  label: string;
  value: string;
  badge?: 'positive' | 'negative';
  note?: string;
}) {
  return (
    <div className="card result-card">
      <span className="result-label">{label}</span>
      <strong className={`result-value${badge === 'negative' ? ' is-negative' : ''}`}>{value}</strong>
      {badge ? <span className={`badge badge-${badge}`}>{badge === 'negative' ? 'Zarar' : 'Foyda'}</span> : null}
      {note ? <span className="result-note">{note}</span> : null}
    </div>
  );
}

function InvalidResult({ errors }: { errors: FieldErrors }) {
  const firstError = Object.values(errors)[0];
  return (
    <div className="card invalid-card" role="status">
      <h2 className="card-title">Natija</h2>
      <p>Natijani ko‘rish uchun maydonlarni tuzating.</p>
      {firstError ? <p className="field-error">{firstError}</p> : null}
    </div>
  );
}

function signBadge(value: number): 'positive' | 'negative' | undefined {
  if (value > 0) return 'positive';
  if (value < 0) return 'negative';
  return undefined;
}

function CalculationResults({
  result,
  inflation,
}: {
  result: NonNullable<ReturnType<typeof calculate>>;
  inflation: number;
}) {
  return (
    <>
      <div className="result-hero">
        <span className="hero-label">Muddat oxiridagi summa</span>
        <strong className="hero-amount">{formatMoney(result.finalBalance)}</strong>
        <span className="hero-meta">
          {monthsLabel(result.months)} · oyiga {percentLabel(result.monthlyRate * 100)} daromad
        </span>
      </div>
      <div className="result-grid">
        <ResultCard label="Jami kiritilgan pul" value={formatMoney(result.totalContributed)} />
        <ResultCard
          label="Taxminiy foyda yoki zarar"
          value={formatMoney(result.netResult)}
          badge={signBadge(result.netResult)}
        />
        <ResultCard
          label="Birinchi oy natijasi"
          value={formatMoney(result.firstMonthResult)}
          badge={signBadge(result.firstMonthResult)}
        />
        {inflation > 0 ? (
          <ResultCard
            label="Bugungi pul qiymatida"
            value={formatMoney(result.todayValue)}
            note="Inflyatsiya hisobga olindi"
          />
        ) : null}
      </div>
      <p className="disclaimer">{DISCLAIMER}</p>
    </>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('calc');
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({
    calc: null,
    goal: null,
    saved: null,
  });

  const [settings, setSettings] = useState<CalcSettings>(loadCurrentSettings);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [comparisonOn, setComparisonOn] = useState(false);
  const [name1, setName1] = useState('Ssenariy 1');
  const [scenario2, setScenario2] = useState<CalcSettings>(() => ({ ...loadCurrentSettings() }));
  const [name2, setName2] = useState('Ssenariy 2');
  const [showAdvanced2, setShowAdvanced2] = useState(false);

  const [goalSettings, setGoalSettings] = useState<GoalSettings>({ ...DEFAULT_GOAL });
  const [goalAdvanced, setGoalAdvanced] = useState(false);

  const [plans, setPlans] = useState<SavedPlan[]>(loadPlans);
  const [planName, setPlanName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => saveCurrentSettings(settings), [settings]);
  useEffect(() => savePlans(plans), [plans]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 3200);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const errors = useMemo(() => validateSettings(settings), [settings]);
  const hasErrors = Object.keys(errors).length > 0;
  const result = useMemo(
    () => (hasErrors ? null : calculate(toCalcParams(settings))),
    [settings, hasErrors],
  );
  const inflation = parseInput(settings.inflation) ?? 0;

  const errors2 = useMemo(() => validateSettings(scenario2), [scenario2]);
  const hasErrors2 = Object.keys(errors2).length > 0;
  const result2 = useMemo(
    () => (hasErrors2 ? null : calculate(toCalcParams(scenario2))),
    [scenario2, hasErrors2],
  );

  useEffect(() => {
    if (errors.inflation || errors.commission) setShowAdvanced(true);
  }, [errors.inflation, errors.commission]);

  useEffect(() => {
    if (errors2.inflation || errors2.commission) setShowAdvanced2(true);
  }, [errors2.inflation, errors2.commission]);

  const chartScenarios = useMemo<ChartScenario[]>(() => {
    const list: ChartScenario[] = [];
    if (result) {
      list.push({ id: 's1', name: name1.trim() || 'Ssenariy 1', color: '#176B4D', result });
    }
    if (comparisonOn && result2) {
      list.push({ id: 's2', name: name2.trim() || 'Ssenariy 2', color: '#B5652A', result: result2 });
    }
    return list;
  }, [result, result2, comparisonOn, name1, name2]);

  const goalErrors = useMemo(() => validateGoalSettings(goalSettings), [goalSettings]);
  const goalHasErrors = Object.keys(goalErrors).length > 0;
  const goalPayment = useMemo(
    () => (goalHasErrors ? null : requiredMonthlyContribution(toGoalParams(goalSettings))),
    [goalSettings, goalHasErrors],
  );

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    else return;
    event.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[TABS[next].id]?.focus();
  }

  function handleSavePlan() {
    const name = planName.trim();
    if (!name) {
      setNotice('Reja nomini kiriting');
      return;
    }
    if (hasErrors) {
      setNotice('Avval hisoblash maydonlarini tuzating');
      return;
    }
    setPlans((previous) => [
      {
        id: createId(),
        name,
        settings: { ...settings },
        savedAt: new Date().toLocaleString('uz-UZ'),
      },
      ...previous,
    ]);
    setPlanName('');
    setNotice('Reja saqlandi');
  }

  function openPlan(plan: SavedPlan) {
    setSettings({ ...plan.settings });
    setTab('calc');
    setNotice(`«${plan.name}» rejasi ochildi`);
  }

  function commitRename() {
    const name = editingName.trim();
    if (!editingId || !name) {
      setNotice('Nom bo‘sh bo‘lmasligi kerak');
      return;
    }
    setPlans((previous) => previous.map((plan) => (plan.id === editingId ? { ...plan, name } : plan)));
    setEditingId(null);
    setNotice('Nom o‘zgartirildi');
  }

  function deletePlan(plan: SavedPlan) {
    if (window.confirm(`«${plan.name}» rejasini o‘chirishni tasdiqlaysizmi?`)) {
      setPlans((previous) => previous.filter((item) => item.id !== plan.id));
      setNotice('Reja o‘chirildi');
    }
  }

  function openGoalInCalc() {
    if (goalPayment === null) return;
    setSettings({
      initial: goalSettings.initial,
      monthly: String(goalPayment),
      rate: goalSettings.rate,
      period: goalSettings.period,
      termMode: goalSettings.termMode,
      term: goalSettings.term,
      inflation: '0',
      commission: goalSettings.commission,
    });
    setComparisonOn(false);
    setTab('calc');
    setNotice('Qiymatlar hisoblashga o‘tkazildi');
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand-mark" aria-hidden="true">
          ↗
        </div>
        <div>
          <h1 className="title">Investitsiya kalkulyatori</h1>
          <p className="subtitle">Daromad, inflyatsiya va komissiyani hisobga olgan holda reja tuzing</p>
        </div>
      </header>

      <nav className="tabs" role="tablist" aria-label="Bo‘limlar">
        {TABS.map((item, index) => (
          <button
            key={item.id}
            id={`tab-${item.id}`}
            ref={(element) => {
              tabRefs.current[item.id] = element;
            }}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            className={`tab${tab === item.id ? ' tab-active' : ''}`}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'calc' ? (
        <section role="tabpanel" id="panel-calc" aria-labelledby="tab-calc" className="panel">
          <div className="calc-grid">
            <div className="column">
              <CalcInputs
                prefix="main"
                settings={settings}
                errors={errors}
                onChange={(patch) => setSettings((previous) => ({ ...previous, ...patch }))}
                showAdvanced={showAdvanced}
                onToggleAdvanced={() => setShowAdvanced((value) => !value)}
              />
            </div>
            <div className="column">
              <h2 className="section-title">Natijalar</h2>
              {result ? (
                <CalculationResults result={result} inflation={inflation} />
              ) : (
                <InvalidResult errors={errors} />
              )}
              <div className="card chart-card">
                <h2 className="card-title">O‘sish grafigi</h2>
                {chartScenarios.length > 0 ? (
                  <GrowthChart scenarios={chartScenarios} />
                ) : (
                  <p className="muted">Natija bo‘lmagani uchun grafik ko‘rsatilmaydi.</p>
                )}
              </div>
            </div>
          </div>

          <div className="comparison-section">
            <div className="comparison-head">
              <div>
                <h2 className="section-title">Ssenariylarni taqqoslash</h2>
                <p className="muted">Joriy hisob asosida ikkinchi ssenariy yarating va solishtiring.</p>
              </div>
              <button
                type="button"
                className={`btn ${comparisonOn ? 'btn-outline' : 'btn-primary'}`}
                aria-pressed={comparisonOn}
                onClick={() => {
                  if (!comparisonOn) setScenario2({ ...settings });
                  setComparisonOn((value) => !value);
                }}
              >
                {comparisonOn ? 'Taqqoslashni yopish' : 'Taqqoslash'}
              </button>
            </div>

            {comparisonOn ? (
              <>
                <div className="comparison-grid">
                  <div className="card scenario-card">
                    <h2 className="card-title">Ssenariy 1</h2>
                    <Field
                      id="s1-name"
                      label="Ssenariy nomi"
                      value={name1}
                      onChange={setName1}
                      inputMode="text"
                      hint="Asosiy hisoblash maydonlaridan foydalanadi."
                    />
                    <div className="scenario-hint">
                      Boshlang‘ich: {formatMoney(parseInput(settings.initial) ?? 0)}
                      <br />
                      Muddat: {result ? monthsLabel(result.months) : '—'}
                    </div>
                  </div>
                  <CalcInputs
                    prefix="s2"
                    title="Ssenariy 2"
                    settings={scenario2}
                    errors={errors2}
                    onChange={(patch) => setScenario2((previous) => ({ ...previous, ...patch }))}
                    showAdvanced={showAdvanced2}
                    onToggleAdvanced={() => setShowAdvanced2((value) => !value)}
                    extraTop={
                      <Field
                        id="s2-name"
                        label="Ssenariy nomi"
                        value={name2}
                        onChange={setName2}
                        inputMode="text"
                      />
                    }
                  />
                </div>
                <div className="comparison-results">
                  {[
                    { key: 's1', name: name1.trim() || 'Ssenariy 1', value: result, color: '#176B4D' },
                    { key: 's2', name: name2.trim() || 'Ssenariy 2', value: result2, color: '#B5652A' },
                  ].map((item) => (
                    <div className="card compare-result" key={item.key}>
                      <div className="compare-name">
                        <span className="legend-dot" style={{ backgroundColor: item.color }} />
                        <strong>{item.name}</strong>
                      </div>
                      {item.value ? (
                        <>
                          <span className="result-label">Yakuniy balans</span>
                          <strong className="compare-amount">{formatMoney(item.value.finalBalance)}</strong>
                          <span className="compare-meta">
                            {monthsLabel(item.value.months)} · sof foyda {formatMoney(item.value.netResult)}
                          </span>
                        </>
                      ) : (
                        <p className="field-error">Natija yo‘q: maydonlarni tuzating.</p>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </section>
      ) : null}

      {tab === 'goal' ? (
        <section role="tabpanel" id="panel-goal" aria-labelledby="tab-goal" className="panel">
          <div className="calc-grid">
            <div className="column">
              <div className="card">
                <h2 className="card-title">Maqsad parametrlari</h2>
                <Field
                  id="goal-amount"
                  label="Maqsad summasi"
                  value={goalSettings.goal}
                  suffix="so‘m"
                  error={goalErrors.goal}
                  onChange={(value) => setGoalSettings((previous) => ({ ...previous, goal: value }))}
                />
                <Field
                  id="goal-initial"
                  label="Hozirgi jamg‘arma"
                  value={goalSettings.initial}
                  suffix="so‘m"
                  error={goalErrors.initial}
                  onChange={(value) => setGoalSettings((previous) => ({ ...previous, initial: value }))}
                />
                <Segmented
                  idPrefix="goal-term-mode"
                  label="Muddat birligi"
                  value={goalSettings.termMode}
                  options={TERM_OPTIONS}
                  onChange={(value) => setGoalSettings((previous) => ({ ...previous, termMode: value }))}
                />
                <Field
                  id="goal-term"
                  label={goalSettings.termMode === 'months' ? 'Muddat' : 'Muddat (yilda)'}
                  value={goalSettings.term}
                  suffix={goalSettings.termMode === 'months' ? 'oy' : 'yil'}
                  error={goalErrors.term}
                  onChange={(value) => setGoalSettings((previous) => ({ ...previous, term: value }))}
                />
                <Field
                  id="goal-rate"
                  label="Taxminiy daromad foizi"
                  value={goalSettings.rate}
                  suffix="%"
                  error={goalErrors.rate}
                  onChange={(value) => setGoalSettings((previous) => ({ ...previous, rate: value }))}
                />
                <Segmented
                  idPrefix="goal-period"
                  label="Foiz davri"
                  value={goalSettings.period}
                  options={PERIOD_OPTIONS}
                  onChange={(value) => setGoalSettings((previous) => ({ ...previous, period: value }))}
                />
                <AdvancedToggle
                  open={goalAdvanced}
                  onClick={() => setGoalAdvanced((value) => !value)}
                  controls="goal-advanced"
                  hasError={Boolean(goalErrors.commission)}
                />
                {goalAdvanced ? (
                  <div className="advanced-body" id="goal-advanced">
                    <Field
                      id="goal-commission"
                      label="Oylik komissiya foizi"
                      value={goalSettings.commission}
                      suffix="%"
                      error={goalErrors.commission}
                      onChange={(value) =>
                        setGoalSettings((previous) => ({ ...previous, commission: value }))
                      }
                    />
                  </div>
                ) : null}
              </div>
            </div>
            <div className="column">
              <h2 className="section-title">Natija</h2>
              {goalPayment !== null ? (
                <>
                  <div className="result-hero">
                    <span className="hero-label">Har oy qo‘shish kerak</span>
                    <strong className="hero-amount">{formatMoney(goalPayment)}</strong>
                    <span className="hero-meta">
                      {goalPayment === 0
                        ? 'Boshlang‘ich jamg‘arma maqsadga yetadi'
                        : 'Keyingi butun so‘mgacha yuqoriga yaxlitlandi'}
                    </span>
                  </div>
                  <div className="card goal-note">
                    <p>
                      Maqsad: {formatMoney(parseInput(goalSettings.goal) ?? 0)} · muddat:{' '}
                      {goalSettings.termMode === 'months'
                        ? monthsLabel(parseInput(goalSettings.term) ?? 0)
                        : monthsLabel((parseInput(goalSettings.term) ?? 0) * 12)}
                    </p>
                    <p>Barcha hisoblar oy oxirida qo‘shiladigan pul uchun amalga oshirildi.</p>
                  </div>
                  <button type="button" className="btn btn-primary full-width" onClick={openGoalInCalc}>
                    Hisoblashda ochish
                  </button>
                  <p className="disclaimer">{DISCLAIMER}</p>
                </>
              ) : (
                <InvalidResult errors={goalErrors} />
              )}
            </div>
          </div>
        </section>
      ) : null}

      {tab === 'saved' ? (
        <section role="tabpanel" id="panel-saved" aria-labelledby="tab-saved" className="panel">
          <div className="saved-layout">
            <div className="card">
              <h2 className="card-title">Yangi reja saqlash</h2>
              <p className="muted">Joriy hisoblash qiymatlari saqlanadi.</p>
              <Field
                id="plan-name"
                label="Reja nomi"
                value={planName}
                onChange={setPlanName}
                inputMode="text"
              />
              <button type="button" className="btn btn-primary full-width" onClick={handleSavePlan}>
                Saqlash
              </button>
            </div>
            <div>
              <h2 className="section-title">Saqlangan rejalar ({plans.length})</h2>
              {plans.length === 0 ? (
                <div className="card empty-card">
                  Hali saqlangan reja yo‘q. Birinchi hisobingizni saqlang.
                </div>
              ) : (
                <div className="plan-list">
                  {plans.map((plan) => {
                    const term = parseInput(plan.settings.term) ?? 0;
                    const months = plan.settings.termMode === 'months' ? term : term * 12;
                    return (
                      <div className="card plan-card" key={plan.id}>
                        <div className="plan-head">
                          {editingId === plan.id ? (
                            <input
                              className="rename-input"
                              aria-label="Yangi reja nomi"
                              value={editingName}
                              onChange={(event) => setEditingName(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') commitRename();
                                if (event.key === 'Escape') setEditingId(null);
                              }}
                            />
                          ) : (
                            <h3 className="plan-name">{plan.name}</h3>
                          )}
                          <span className="plan-date">{plan.savedAt}</span>
                        </div>
                        <div className="plan-summary">
                          <span>Boshlang‘ich: {formatMoney(parseInput(plan.settings.initial) ?? 0)}</span>
                          <span>Oylik: {formatMoney(parseInput(plan.settings.monthly) ?? 0)}</span>
                          <span>
                            Foiz: {percentLabel(parseInput(plan.settings.rate) ?? 0)} ·{' '}
                            {plan.settings.period === 'monthly' ? 'oylik' : 'yillik samarali'}
                          </span>
                          <span>Muddat: {monthsLabel(months)}</span>
                        </div>
                        <div className="plan-actions">
                          {editingId === plan.id ? (
                            <>
                              <button type="button" className="btn btn-primary" onClick={commitRename}>
                                Saqlash
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline"
                                onClick={() => setEditingId(null)}
                              >
                                Bekor qilish
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary"
                                onClick={() => openPlan(plan)}
                              >
                                Ochish
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline"
                                onClick={() => {
                                  setEditingId(plan.id);
                                  setEditingName(plan.name);
                                }}
                              >
                                Nomini o‘zgartirish
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger"
                                onClick={() => deletePlan(plan)}
                              >
                                O‘chirish
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      ) : null}

      {notice ? (
        <div className="toast" role="status" aria-live="polite">
          <span>{notice}</span>
          <button type="button" aria-label="Xabarni yopish" onClick={() => setNotice(null)}>
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
