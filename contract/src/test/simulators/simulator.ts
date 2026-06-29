import { deployerCoinPublicKey } from "../tip-jar.test.js";

import {
  Contract,
  type Ledger,
  ledger,
  pureCircuits
} from "../../managed/bboard/contract/index.js";
import {
  type BBoardPrivateState,
  createBBoardPrivateState,
  witnesses
} from "../../witnesses.js";

import {
  type CircuitContext,
  QueryContext,
  sampleContractAddress,
  createConstructorContext,
  CostModel,
  CircuitResults,
  ContractAddress
} from "@midnight-ntwrk/compact-runtime";

export const deriveAccountId = (secretKey: Uint8Array): Uint8Array =>
  pureCircuits.accountId(secretKey);

/** In-memory harness around the generated Tip Jar contract. `as(name)` swaps the
 *  active caller so `callerId()` inside the contract resolves to that user. */
export class TipJarSimulator {
  readonly contract: Contract<BBoardPrivateState>;
  circuitContext: CircuitContext<BBoardPrivateState>;
  userPrivateStates: Record<string, BBoardPrivateState>;
  updateUserPrivateState: (newPrivateState: BBoardPrivateState) => void;
  contractAddress: ContractAddress;

  constructor(privateState: BBoardPrivateState) {
    this.contract = new Contract<BBoardPrivateState>(witnesses);
    this.contractAddress = sampleContractAddress();
    const { currentPrivateState, currentContractState, currentZswapLocalState } =
      this.contract.initialState(createConstructorContext(privateState, deployerCoinPublicKey));
    this.circuitContext = {
      currentPrivateState,
      currentZswapLocalState,
      currentQueryContext: new QueryContext(currentContractState.data, this.contractAddress),
      costModel: CostModel.initialCostModel()
    };
    this.userPrivateStates = { ["owner"]: currentPrivateState };
    this.updateUserPrivateState = (_n: BBoardPrivateState) => {};
  }

  static deploy(ownerSecretKey: Uint8Array): TipJarSimulator {
    return new TipJarSimulator(createBBoardPrivateState(ownerSecretKey));
  }

  registerUser(name: string, secretKey: Uint8Array): void {
    this.userPrivateStates[name] = createBBoardPrivateState(secretKey);
  }

  private buildTurnContext(ps: BBoardPrivateState): CircuitContext<BBoardPrivateState> {
    return { ...this.circuitContext, currentPrivateState: ps };
  }

  private updateUserPrivateStateByName =
    (name: string) =>
    (ps: BBoardPrivateState): void => {
      this.userPrivateStates[name] = ps;
    };

  as(name: string): TipJarSimulator {
    const ps = this.userPrivateStates[name];
    if (!ps) throw new Error(`No private state for '${name}'. Register them first.`);
    this.circuitContext = this.buildTurnContext(ps);
    this.updateUserPrivateState = this.updateUserPrivateStateByName(name);
    return this;
  }

  public getLedger(): Ledger {
    return ledger(this.circuitContext.currentQueryContext.state);
  }

  private updateStateAndGetLedger<T>(results: CircuitResults<BBoardPrivateState, T>): Ledger {
    this.circuitContext = results.context;
    this.updateUserPrivateState(results.context.currentPrivateState);
    return this.getLedger();
  }

  public setGoal(newGoal: bigint): Ledger {
    return this.updateStateAndGetLedger(this.contract.impureCircuits.setGoal(this.circuitContext, newGoal));
  }

  public pledge(amount: bigint): Ledger {
    return this.updateStateAndGetLedger(this.contract.impureCircuits.pledge(this.circuitContext, amount));
  }

  public hasPledged(accountId: Uint8Array): boolean {
    const r = this.contract.impureCircuits.hasPledged(this.circuitContext, accountId);
    this.circuitContext = r.context;
    return r.result;
  }

  public goalReached(): boolean {
    const r = this.contract.impureCircuits.goalReached(this.circuitContext);
    this.circuitContext = r.context;
    return r.result;
  }
}
