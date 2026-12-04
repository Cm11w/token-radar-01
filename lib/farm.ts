// The farm plans: eight steps per protocol, each an action with what it
// costs and how long it takes. Every variation is derived from the
// protocol's own snapshot record — its category, its chains, its TVL, its
// age, its 7-day change — and from the model's own reading of that record
// (its confidence, its peer count, its implied multiple), never from a
// hand-written list of names, and never from a fact the snapshot does
// not carry.
//
// The plan's shape, and what changes it:
//   1. set up a fresh wallet, verify the app from the protocol's own
//      links, and prove the route with a $10 test deposit first
//   2. the core action for the protocol's category, sized by its TVL and
//      by the model's confidence: a Low-confidence price starts at half
//      size, because the board itself says the evidence is thin
//   3. a second position: the second chain when the record names one, else
//      a second pool or vault in the same protocol on the same chain
//   4. a decision gate: a threshold, in dollars or days, that must hold
//      before more capital goes in — the threshold comes from this
//      protocol's TVL, growth and age, so no two gates read alike
//   5. a weekly qualifying action, matched to the category
//   6. an exit trigger: a dollar TVL line, 30% under today's, that ends
//      the farm instead of letting it ride a collapse
//   7. a hold sized by the protocol's age: young records hold longest
//   8. verify before withdrawing — including whether a token has since
//      launched, which the snapshot cannot know — and keep a log so the
//      position can be repeated or unwound
//
// Costs are estimates in dollars of capital and gas; times are active
// minutes unless a step says days. Nothing here claims the protocol runs
// a points program, an airdrop, or any reward: the plan farms the
// protocol's own activity, and step 8 says to check the protocol's own
// pages before believing any claim about rewards.

import type { FarmStep, SnapshotProtocol } from './model.ts';

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 597)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase when it names none. */
function firstChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** The second chain a protocol names, or null when it names fewer than two. */
function secondChain(p: SnapshotProtocol): string | null {
  return p.chains.length > 1 ? p.chains[1]! : null;
}

/** How much capital the core position needs, from the protocol's own TVL. */
export function capitalTier(tvlUsd: number): number {
  if (tvlUsd >= 5_000_000_000) return 250;
  if (tvlUsd >= 1_000_000_000) return 150;
  if (tvlUsd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger records hold longest. */
export function holdDays(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** A gas estimate for one simple transaction on a chain, by chain family. */
export function gasEstimate(chain: string): { setup: number; action: number; weekly: number } {
  if (chain === 'Ethereum') return { setup: 12, action: 10, weekly: 6 };
  if (chain === 'Solana') return { setup: 1, action: 1, weekly: 1 };
  return { setup: 3, action: 4, weekly: 2 };
}

/** Dollars with commas, no cents: thresholds a reader can compare at a glance. */
function dollars(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

/** The category's core action, in words a farmer can follow. */
export function coreAction(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return `Supply ${dollars(capital)} of USDC to ${name} on ${chain} and leave the supply position open.`;
  }
  if (c.includes('dex')) {
    return `Provide ${dollars(capital)} of liquidity to ${name}'s largest pool on ${chain} and keep the position open.`;
  }
  if (c.includes('leveraged farm')) {
    return `Open a ${dollars(capital)} leveraged position on ${name} on ${chain} at the lowest leverage the app offers.`;
  }
  if (c.includes('yield aggregator') || c.includes('yield')) {
    return `Deposit ${dollars(capital)} into ${name}'s highest-TVL vault on ${chain} and keep the vault shares.`;
  }
  if (c.includes('bridge')) {
    return `Bridge ${dollars(capital)} of USDC through ${name} to ${chain} and use the bridged funds in its app.`;
  }
  if (c.includes('restak') || c.includes('staking')) {
    return `Stake ${dollars(capital)} of the chain's staking asset through ${name} and keep the receipt token.`;
  }
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) {
    return `Deposit ${dollars(capital)} of USDC as margin on ${name} and open one small hedged position.`;
  }
  if (c.includes('prediction')) {
    return `Fund ${dollars(capital)} on ${name} and place one position in its largest open market.`;
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return `Deposit ${dollars(capital)} into a ${name} vault on ${chain} and keep the vault shares.`;
  }
  if (c.includes('stable')) {
    return `Mint or deposit ${dollars(capital)} of the stable asset through ${name} on ${chain} and hold it.`;
  }
  if (c.includes('rwa')) {
    return `Mint ${dollars(capital)} of the protocol's yield-bearing asset on ${chain} and hold it.`;
  }
  if (c.includes('insurance')) {
    return `Buy ${dollars(capital)} of cover from ${name} on ${chain} and keep the policy active.`;
  }
  if (c.includes('index')) {
    return `Buy ${dollars(capital)} of the ${name} index token on ${chain} and hold it.`;
  }
  if (c.includes('payment')) {
    return `Route ${dollars(capital)} of payments through ${name} on ${chain} over the next two weeks.`;
  }
  if (c.includes('launchpad')) {
    return `Commit ${dollars(capital)} to ${name}'s next launch allocation on ${chain} and hold through the sale.`;
  }
  if (c.includes('privacy')) {
    return `Deposit ${dollars(capital)} through ${name}'s private pool on ${chain} and hold the position.`;
  }
  return `Deposit ${dollars(capital)} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The weekly action, matched to the category. */
function weeklyAction(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return 'Adjust the supply or borrow once, so the position shows fresh activity.';
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) {
    return 'Add or rebalance a small amount in the pool or vault, so the position shows fresh activity.';
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return 'Add or withdraw a small amount in the vault, so the shares show fresh activity.';
  }
  if (c.includes('basis')) {
    return 'Roll the basis position once: close the hedged pair and reopen it, so the account shows fresh activity.';
  }
  if (c.includes('rwa')) {
    return 'Mint or redeem a small amount of the yield-bearing asset, so the position shows fresh activity.';
  }
  if (c.includes('stable')) {
    return 'Mint or redeem a small amount of the stable asset, so the position shows fresh activity.';
  }
  if (c.includes('index')) {
    return 'Buy or sell a small amount of the index token, so the holding shows fresh activity.';
  }
  if (c.includes('insurance')) {
    return 'Extend or top up the cover once, so the policy shows fresh activity.';
  }
  if (c.includes('payment')) {
    return 'Route one more payment through the protocol, so the volume shows fresh activity.';
  }
  if (c.includes('launchpad')) {
    return 'Commit a small amount to the next launch or sale, so the wallet stays in the allocation flow.';
  }
  if (c.includes('privacy')) {
    return 'Move a small amount through the private pool again, so the position shows fresh activity.';
  }
  if (c.includes('bridge')) return 'Bridge a small amount again, so the route shows fresh activity.';
  if (c.includes('restak') || c.includes('staking')) {
    return 'Claim or restake any accrued yield, so the stake shows fresh activity.';
  }
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) {
    return 'Open and close one small position, so the account shows fresh activity.';
  }
  if (c.includes('prediction')) return 'Place one small position in a new market each week.';
  return 'Make one qualifying action in the app, such as a deposit, a swap or a vote, so the wallet shows fresh activity.';
}

/**
 * The decision gate: the one step that must hold before more capital goes
 * in. Fast growers must prove the TVL stuck; falling protocols must recover;
 * young protocols earn their second tranche with time; steady ones with a
 * fortnight of clean operation. The threshold is this protocol's own number.
 */
export function decisionGate(p: SnapshotProtocol, age: number | null, secondCapital: number): FarmStep {
  const growth = p.change_7d;
  if (growth !== null && growth > 50) {
    const floor = Math.round(p.tvl_usd * 0.8);
    return {
      text: `Wait 7 days before adding anything: this record grew ${growth.toFixed(1)}% in 7 days, so only add a second tranche of ${dollars(secondCapital)} if TVL is still above ${dollars(floor)} after the week. If it fell below that line, stay at the first position and re-check weekly.`,
      cost: `no new capital until the ${dollars(floor)} line holds`,
      time: '7 days of waiting, 5 minutes to check',
    };
  }
  if (growth !== null && growth < -30) {
    return {
      text: `Add nothing while the record is falling: it lost ${Math.abs(growth).toFixed(1)}% of TVL in 7 days, so only consider a second tranche of ${dollars(secondCapital)} once the 7-day change is back above -10%. Until then, hold the first position and check weekly.`,
      cost: 'no new capital until the 7-day change recovers above -10%',
      time: '10 minutes a week to check',
    };
  }
  if (age !== null && age < 180) {
    return {
      text: `Stage the entry: this record is only ${age} days old, so keep the first position small and only add a second tranche of ${dollars(secondCapital)} after 30 days with no pause, exploit or withdrawal problem. If any problem appears, unwind instead of adding.`,
      cost: `no new capital for the first 30 days`,
      time: '30 days of waiting, 5 minutes a week to check',
    };
  }
  return {
    text: `Only increase the position after 14 days: if the first position is still earning and withdrawing works, add a second tranche of ${dollars(secondCapital)}; if anything about deposits or withdrawals misbehaves, unwind instead of adding.`,
    cost: `a second tranche of ${dollars(secondCapital)} only after 14 clean days`,
    time: '14 days, 5 minutes a week to check',
  };
}

/** What the model concluded about this protocol, so the plan can size itself by it. */
export interface FarmContext {
  confidence: 'High' | 'Medium' | 'Low';
  peerCount: number;
  impliedMultiple: number;
}

/**
 * The exit trigger: the dollar TVL line that ends the farm. Set 30% under
 * today's TVL, so a protocol in freefall is left instead of ridden down;
 * a withdrawal pause longer than 48 hours ends it at any TVL.
 */
export function exitTrigger(p: SnapshotProtocol, gasWeekly: number): FarmStep {
  const line = Math.round(p.tvl_usd * 0.7);
  return {
    text: `Set the exit line now: if ${p.name}'s TVL falls below ${dollars(line)} (30% under today's ${dollars(p.tvl_usd)}), or withdrawals pause for more than 48 hours, withdraw everything and stop. Re-enter only after 14 stable days above that line.`,
    cost: `about ${dollars(gasWeekly)} of gas to withdraw`,
    time: '5 minutes a week to check the line',
  };
}

/** The whole plan: eight steps plus the effort summary the detail view shows. */
export function farmPlan(
  p: SnapshotProtocol,
  age: number | null,
  ctx: FarmContext,
): {
  steps: FarmStep[];
  effort: { capital_usd: number; gas_usd: number; active_minutes: number; hold_days: number };
} {
  const chain = firstChain(p);
  const second = secondChain(p);
  const tier = capitalTier(p.tvl_usd);
  // A Low-confidence price is the model's own warning that the evidence is
  // thin, so the first position starts at half size and earns the rest
  // through the decision gate.
  const capital = ctx.confidence === 'Low' ? Math.max(25, Math.round(tier / 2)) : tier;
  const secondCapital = Math.max(25, Math.round(capital / 2));
  const hold = holdDays(age);
  const gas = gasEstimate(chain);
  const secondGas = second === null ? gas : gasEstimate(second);
  const action = coreAction(p, capital, chain);
  const sizing =
    ctx.confidence === 'Low'
      ? ` This board prices ${p.name} at ${ctx.impliedMultiple.toFixed(2)}x TVL on ${ctx.peerCount} traded peer${ctx.peerCount === 1 ? '' : 's'} (confidence Low), so the first position is half the usual size for its TVL; the decision gate below earns the rest.`
      : ` This board prices ${p.name} at ${ctx.impliedMultiple.toFixed(2)}x TVL on ${ctx.peerCount} traded peers (confidence ${ctx.confidence}).`;

  const steps: FarmStep[] = [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, keep its seed phrase offline, open ${p.name}'s app only from the links on its own site or docs, and prove the route with a $10 test deposit and a test withdrawal before any real size.`,
      cost: `$10 test capital (recoverable) and about ${dollars(gas.setup)} of gas on ${chain}`,
      time: '15 minutes',
    },
    {
      text: action + sizing,
      cost: `${dollars(capital)} of capital and about ${dollars(gas.action)} of gas`,
      time: '20 minutes to set up',
    },
    second === null
      ? {
          text: `Open a second, smaller position of ${dollars(secondCapital)} in a different pool or vault of ${p.name} on ${chain}, so the wallet's activity is not a single deposit.`,
          cost: `${dollars(secondCapital)} of capital and about ${dollars(secondGas.action)} of gas`,
          time: '15 minutes',
        }
      : {
          text: `Repeat the core position with ${dollars(secondCapital)} on ${second}, the second chain this record names, so the wallet is active on more than one chain.`,
          cost: `${dollars(secondCapital)} of capital and about ${dollars(secondGas.action)} of gas`,
          time: '15 minutes',
        },
    decisionGate(p, age, secondCapital),
    {
      text: weeklyAction(p),
      cost: `about ${dollars(gas.weekly)} of gas a week`,
      time: '10 minutes a week',
    },
    exitTrigger(p, gas.weekly),
    {
      text: `Hold the positions for at least ${hold} days so the activity is counted in more than one snapshot, unless the exit line above is crossed first.`,
      cost: `the ${dollars(capital + secondCapital)} stays in the positions`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, check whether ${p.name} has announced a token since the snapshot (the snapshot records none, and a record can lag), open the protocol's own points or rewards page and claim only from the link it publishes, and write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
  ];

  const weeks = Math.max(1, Math.round(hold / 7));
  return {
    steps,
    effort: {
      capital_usd: capital + secondCapital,
      gas_usd: gas.setup + gas.action + secondGas.action + gas.weekly * weeks,
      active_minutes: 15 + 20 + 15 + 10 * weeks + 5 * weeks + 10,
      hold_days: hold,
    },
  };
}
