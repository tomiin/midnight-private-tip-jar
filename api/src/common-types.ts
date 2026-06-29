// Tip Jar common types (adapted from the example-bboard scaffold).

import { type MidnightProviders } from '@midnight-ntwrk/midnight-js-types';
import { type FoundContract } from '@midnight-ntwrk/midnight-js-contracts';
import type { BBoardPrivateState, Contract, Witnesses } from '../../contract/src/index';

export const bboardPrivateStateKey = 'bboardPrivateState';
export type PrivateStateId = typeof bboardPrivateStateKey;

export type PrivateStates = {
  readonly bboardPrivateState: BBoardPrivateState;
};

export type BBoardContract = Contract<BBoardPrivateState, Witnesses<BBoardPrivateState>>;

export type BBoardCircuitKeys = Exclude<keyof BBoardContract['impureCircuits'], number | symbol>;

export type BBoardProviders = MidnightProviders<BBoardCircuitKeys, PrivateStateId, BBoardPrivateState>;

export type DeployedBBoardContract = FoundContract<BBoardContract>;

/**
 * The public, derived view of the tip jar.
 */
export type BBoardDerivedState = {
  readonly goal: bigint;
  readonly goalSet: boolean;
  readonly total: bigint;
  readonly pledgeCount: bigint;
  readonly uniquePledgers: bigint;
  readonly goalReached: boolean;
  /** Whether the current user (per their secret key) has already pledged. */
  readonly youArePledger: boolean;
};
