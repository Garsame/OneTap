export type ModelId = 'partner' | 'bank' | 'institution' | 'network' | 'hybrid';

export interface Inputs {
  tx: number;
  amount: number;
  fee: number;
  fxShare: number;
  fxMargin: number;
  /** Per transfer, in dollars. */
  bankCharge: number;
  walletCharge: number;
  settlementCost: number;
  /** Per cent of volume. */
  fraud: number;
  reversal: number;
  /** Per month, in dollars. */
  infrastructure: number;
  staff: number;
  compliance: number;
  regulatory: number;
  float: number;
  floatCost: number;
  /** Per cent of daily volume that runs one way and is not cancelled by return traffic. */
  oneWay: number;
  settleDays: number;
  setup: number;
  /** Licence or regulatory capital. Null means nobody has confirmed a figure. */
  capital: number | null;
  reserveMonths: number;
}
export const DAYS = 30;

/** Published in the Central Bank of Somalia's bank licensing regulation, effective 2 July 2022. */
export const BANK_MINIMUM = 7_000_000;

/** Opening scenario from the first brief: 10,000 transfers x $0.20 = $2,000 a day. Every other figure is an invented placeholder. */
export const DEFAULTS: Inputs = {
  tx: 10_000, amount: 25, fee: 0.2, fxShare: 0, fxMargin: 1,
  bankCharge: 0.03, walletCharge: 0.02, settlementCost: 0.01, fraud: 0.01, reversal: 0.01,
  infrastructure: 3_000, staff: 8_000, compliance: 2_500, regulatory: 1_500,
  float: 500_000, floatCost: 10, oneWay: 20, settleDays: 2,
  setup: 60_000, capital: null, reserveMonths: 6,
};

/** Placeholders that differ in shape, not findings. A bank costs more to run than a contract with one. */
export const MODEL_DEFAULTS: Record<ModelId, Inputs> = {
  partner: DEFAULTS,
  bank: { ...DEFAULTS, bankCharge: 0.01, infrastructure: 40_000, staff: 90_000, compliance: 30_000, regulatory: 12_000, setup: 1_500_000, capital: BANK_MINIMUM },
  institution: { ...DEFAULTS, bankCharge: 0.025, infrastructure: 8_000, staff: 22_000, compliance: 10_000, regulatory: 4_000, setup: 250_000 },
  network: { ...DEFAULTS, infrastructure: 18_000, staff: 30_000, compliance: 5_000, regulatory: 2_500, setup: 400_000 },
  hybrid: { ...DEFAULTS, bankCharge: 0.028, infrastructure: 8_000, staff: 18_000, compliance: 6_000, regulatory: 2_500, float: 650_000, setup: 180_000 },
};

export function calculate(i: Inputs) {
  const month = i.tx * DAYS;
  const fxPerTx = i.amount * (i.fxShare / 100) * (i.fxMargin / 100);
  const revenuePerTx = i.fee + fxPerTx;
  const costs = {
    bank: month * i.bankCharge,
    wallet: month * i.walletCharge,
    settlement: month * i.settlementCost,
    fraud: month * i.amount * (i.fraud / 100),
    reversal: month * i.amount * (i.reversal / 100),
    liquidity: (i.float * (i.floatCost / 100)) / 12,
    infrastructure: i.infrastructure,
    staff: i.staff,
    compliance: i.compliance,
    regulatory: i.regulatory,
  };
  const monthlyGross = month * revenuePerTx;
  const totalCosts = Object.values(costs).reduce((a, b) => a + b, 0);
  const fixed = i.infrastructure + i.staff + i.compliance + i.regulatory + costs.liquidity;
  const variablePerTx = i.bankCharge + i.walletCharge + i.settlementCost + (i.amount * (i.fraud + i.reversal)) / 100;
  const marginPerTx = revenuePerTx - variablePerTx;
  const net = monthlyGross - totalCosts;
  /** Money that has left one side before settlement brings it back. */
  const liquidityNeed = i.tx * i.amount * (i.oneWay / 100) * i.settleDays;
  return {
    dailyGross: i.tx * revenuePerTx,
    monthlyGross,
    feeRevenue: month * i.fee,
    fxRevenue: month * fxPerTx,
    costs,
    totalCosts,
    fixed,
    net,
    revenuePerTx,
    marginPerTx,
    netPerTx: i.tx ? net / month : 0,
    breakEven: marginPerTx > 0 ? fixed / (marginPerTx * DAYS) : null,
    volume: i.tx * i.amount,
    liquidityNeed,
    liquidityGap: Math.max(0, liquidityNeed - i.float),
    cash: i.setup + (i.capital ?? 0) + i.float + i.reserveMonths * fixed,
    cashIncomplete: i.capital === null,
  };
}
export type Result = ReturnType<typeof calculate>;
