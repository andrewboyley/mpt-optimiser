import { assign, createActor, fromPromise, setup } from "xstate";
import {
  runAnalysis,
  type Analysis,
  type AnalysisOptions,
  type AnalysisOutcome,
  type FxLoader,
  type HistoryLoader,
  type Portfolio,
} from "./analysis.ts";

/** What the view renders: one value for the whole run. */
export type AnalysisState =
  | { status: "idle" }
  | { status: "running" }
  | {
      status: "success";
      analysis: Analysis;
      /** An input changed after this result was calculated; it stays on screen, marked. */
      outdated: boolean;
    }
  | {
      status: "failure";
      message: string;
      /** Set only for a stale-history failure that an explicit opt-in can resolve. */
      offerStaleRetry: boolean;
    };

type Input = { portfolio: Portfolio } & AnalysisOptions;

const unexpected: AnalysisOutcome = {
  kind: "failure",
  message: "Unable to analyse this portfolio.",
  offerStaleRetry: false,
};

/**
 * idle -> running -> success | failure. Starting again or resetting leaves
 * `running`, which stops the invoked promise and aborts its signal, so a
 * superseded run can never publish.
 */
export function createAnalysisLifecycle(loadHistory: HistoryLoader, loadFx?: FxLoader) {
  const machine = setup({
    types: {
      context: {} as { outcome?: AnalysisOutcome; outdated?: boolean },
      events: {} as { type: "ANALYSE"; input: Input } | { type: "RESET" } | { type: "INVALIDATE" },
    },
    actors: {
      run: fromPromise<AnalysisOutcome, Input>(({ input, signal }) =>
        runAnalysis(input, loadHistory, signal, loadFx),
      ),
    },
  }).createMachine({
    context: {},
    initial: "idle",
    on: {
      ANALYSE: {
        target: ".running",
        reenter: true,
        actions: assign({ outdated: false }),
      },
      RESET: { target: ".idle", actions: assign({ outcome: undefined, outdated: false }) },
    },
    states: {
      idle: {},
      running: {
        invoke: {
          src: "run",
          input: ({ event }) => (event as { input: Input }).input,
          onDone: {
            target: "settled",
            actions: assign({ outcome: ({ event }) => event.output }),
          },
          onError: {
            target: "settled",
            actions: assign({ outcome: () => unexpected }),
          },
        },
      },
      settled: {
        on: {
          // A result survives an edit, marked; a failure describes inputs that no longer exist.
          INVALIDATE: [
            {
              guard: ({ context }) => context.outcome?.kind === "success",
              actions: assign({ outdated: true }),
            },
            { target: "idle", actions: assign({ outcome: undefined }) },
          ],
        },
      },
    },
  });

  const actor = createActor(machine).start();
  const toState = (snapshot: ReturnType<typeof actor.getSnapshot>): AnalysisState => {
    if (snapshot.matches("running")) return { status: "running" };
    const outcome = snapshot.context.outcome;
    if (!snapshot.matches("settled") || !outcome) return { status: "idle" };
    return outcome.kind === "success"
      ? { status: "success", analysis: outcome.analysis, outdated: !!snapshot.context.outdated }
      : { status: "failure", ...outcomeFlags(outcome) };
  };

  return {
    /** Svelte store contract. */
    subscribe(run: (state: AnalysisState) => void) {
      const subscription = actor.subscribe((snapshot) => run(toState(snapshot)));
      run(toState(actor.getSnapshot()));
      return () => subscription.unsubscribe();
    },
    /** Copies the portfolio before the first await so later edits cannot reach the run. */
    analyse(portfolio: Portfolio, options: AnalysisOptions) {
      actor.send({
        type: "ANALYSE",
        input: { portfolio: structuredClone(portfolio), ...options },
      });
    },
    reset() {
      actor.send({ type: "RESET" });
    },
    /** An input changed: keep a finished result as out of date, stop a run in progress, drop a failure. */
    invalidate() {
      if (actor.getSnapshot().matches("running")) actor.send({ type: "RESET" });
      else actor.send({ type: "INVALIDATE" });
    },
  };
}

const outcomeFlags = (outcome: Extract<AnalysisOutcome, { kind: "failure" }>) => ({
  message: outcome.message,
  offerStaleRetry: outcome.offerStaleRetry,
});
