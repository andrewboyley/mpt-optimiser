import { checkPricing } from "./fees/fee-profile.ts";
import { hrpDetails, type HrpDetails, type HrpMerge, type HrpSplit } from "./hrp.ts";
import { planTrades, type TradePlan } from "./trade-plan.ts";

/** Fictional tickers; the Help page never uses the user's holdings. */
/** Listed in a deliberately mixed order, as a user might enter holdings. */
export const EXAMPLE_TICKERS = ["CCC", "AAA", "EEE", "DDD", "BBB"] as const;
export type ExampleTicker = (typeof EXAMPLE_TICKERS)[number];

const DAYS = 250;
/** Each asset: weights on two shared drivers, then its own noise, then a scale. */
const LOADINGS: Record<
  ExampleTicker,
  { first: number; second: number; own: number; scale: number }
> = {
  AAA: { first: 1, second: 0.1, own: 0.55, scale: 1.4 },
  BBB: { first: 0.9, second: 0.2, own: 0.45, scale: 0.9 },
  CCC: { first: 0.1, second: 1, own: 0.5, scale: 1.1 },
  DDD: { first: 0.2, second: 0.9, own: 0.6, scale: 0.6 },
  EEE: { first: 0.1, second: 0.55, own: 0.9, scale: 0.8 },
};

/** Small seeded generator, so the example never changes between page loads. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 - 0.5;
  };
}

export function exampleReturns(): Record<ExampleTicker, number[]> {
  const draw = seeded(20261216);
  const series = (): number[] => Array.from({ length: DAYS }, () => draw() * 2);
  const first = series();
  const second = series();
  return Object.fromEntries(
    EXAMPLE_TICKERS.map((ticker) => {
      const { first: a, second: b, own, scale } = LOADINGS[ticker];
      const noise = series();
      return [
        ticker,
        noise.map((e, day) => (0.01 * scale * (a * first[day] + b * second[day] + own * e)) / 1),
      ];
    }),
  ) as Record<ExampleTicker, number[]>;
}

export function correlationMatrix(returns: Record<string, readonly number[]>, names: string[]) {
  const mean = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const centred = names.map((name) => {
    const m = mean(returns[name]);
    return returns[name].map((x) => x - m);
  });
  const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
  return centred.map((a) => centred.map((b) => dot(a, b) / Math.sqrt(dot(a, a) * dot(b, b))));
}

export const hrpDistance = (correlation: number) => Math.sqrt(Math.max(0, (1 - correlation) / 2));

export const EXAMPLE_FEES = { rate: 0.5, minimum: 10 };
export const EXAMPLE_HOLDINGS: Record<ExampleTicker, number> = {
  AAA: 4200,
  BBB: 2800,
  CCC: 1400,
  DDD: 900,
  EEE: 700,
};
export const EXAMPLE_CASH = 500;
/** Made-up amounts, shown in the currency of the reader's first wallet. */
export const EXAMPLE_CURRENCY = "USD";

export type HelpExample = {
  tickers: readonly ExampleTicker[];
  correlation: number[][];
  hrp: HrpDetails;
  currentWeights: Record<string, number>;
  plan: TradePlan;
};

export function buildHelpExample(): HelpExample {
  const returns = exampleReturns();
  const tickers = EXAMPLE_TICKERS;
  const hrp = hrpDetails(returns);
  const total = Object.values(EXAMPLE_HOLDINGS).reduce((s, v) => s + v, 0) + EXAMPLE_CASH;
  const pricing = checkPricing(
    {
      buyFee: EXAMPLE_FEES.rate,
      sellFee: EXAMPLE_FEES.rate,
      buyMinimum: EXAMPLE_FEES.minimum,
      sellMinimum: EXAMPLE_FEES.minimum,
    },
    [...tickers],
    EXAMPLE_CURRENCY,
  );
  if (!pricing.ok) throw new Error(pricing.message);
  return {
    tickers,
    correlation: correlationMatrix(returns, [...tickers]),
    hrp,
    currentWeights: Object.fromEntries(tickers.map((t) => [t, EXAMPLE_HOLDINGS[t] / total])),
    plan: planTrades({
      holdings: Object.entries(EXAMPLE_HOLDINGS).map(([ticker, value]) => ({
        ticker,
        value,
        currency: EXAMPLE_CURRENCY,
        walletId: EXAMPLE_CURRENCY,
      })),
      targetWeights: hrp.weights,
      wallets: [
        {
          id: EXAMPLE_CURRENCY,
          name: EXAMPLE_CURRENCY,
          currency: EXAMPLE_CURRENCY,
          amount: EXAMPLE_CASH,
        },
      ],
      feeSchedules: { [EXAMPLE_CURRENCY]: pricing.schedule },
      fxRates: {},
      homeCurrency: EXAMPLE_CURRENCY,
    }),
  };
}

export type JoinNode<T> = { members: string[]; join?: T; children: JoinNode<T>[] };

/** Rebuilds the nested groups from flat joins whose left and right halves partition a group. */
export function joinTree<T extends { left: string[]; right: string[] }>(
  members: string[],
  joins: T[],
): JoinNode<T> {
  if (members.length === 1) return { members, children: [] };
  const key = members.join();
  const join = joins.find((j) => [...j.left, ...j.right].join() === key);
  if (!join) throw new Error(`No join for ${key}`);
  return { members, join, children: [joinTree(join.left, joins), joinTree(join.right, joins)] };
}

export type DendrogramJoin = {
  xLeft: number;
  heightLeft: number;
  xRight: number;
  heightRight: number;
  height: number;
  distance: number;
};

/** Leaf positions are indexes in `order`; a join sits midway between its children. */
export function dendrogram(tree: JoinNode<HrpMerge>, order: string[]) {
  const joins: DendrogramJoin[] = [];
  const place = (node: JoinNode<HrpMerge>): { x: number; height: number } => {
    if (!node.join) return { x: order.indexOf(node.members[0]), height: 0 };
    const left = place(node.children[0]);
    const right = place(node.children[1]);
    const height = node.join.distance;
    joins.push({
      xLeft: left.x,
      heightLeft: left.height,
      xRight: right.x,
      heightRight: right.height,
      height,
      distance: height,
    });
    return { x: (left.x + right.x) / 2, height };
  };
  place(tree);
  return joins;
}

export type SplitNode = {
  depth: number;
  /** Row position: leaves are indexes in `order`, groups sit midway between their halves. */
  row: number;
  /** Share of the whole portfolio. */
  share: number;
  parent?: number;
  leaf?: string;
};

/** Flat list of nodes, parents before children; shares multiply down the splits. */
export function splitNodes(tree: JoinNode<HrpSplit>, order: string[]) {
  const nodes: SplitNode[] = [];
  const place = (
    node: JoinNode<HrpSplit>,
    depth: number,
    share: number,
    parent?: number,
  ): number => {
    const index = nodes.push({ depth, row: 0, share, parent }) - 1;
    if (!node.join) {
      Object.assign(nodes[index], { row: order.indexOf(node.members[0]), leaf: node.members[0] });
      return nodes[index].row;
    }
    const left = place(node.children[0], depth + 1, share * node.join.leftShare, index);
    const right = place(node.children[1], depth + 1, share * (1 - node.join.leftShare), index);
    nodes[index].row = (left + right) / 2;
    return nodes[index].row;
  };
  place(tree, 0, 1);
  return nodes;
}
