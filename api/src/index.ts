/**
 * Tip Jar API (adapted from the example-bboard scaffold).
 *
 * @packageDocumentation
 */

import * as BBoard from '../../contract/src/managed/bboard/contract/index.js';

import { type ContractAddress } from '@midnight-ntwrk/compact-runtime';
import { type Logger } from 'pino';
import {
  type BBoardDerivedState,
  type BBoardContract,
  type BBoardProviders,
  type DeployedBBoardContract,
  bboardPrivateStateKey,
} from './common-types.js';
import { CompiledBBoardContractContract } from '../../contract/src/index';
import * as utils from './utils/index.js';
import { deployContract, findDeployedContract } from '@midnight-ntwrk/midnight-js-contracts';
import { combineLatest, map, tap, from, type Observable } from 'rxjs';
import { BBoardPrivateState, createBBoardPrivateState } from '../../contract/src/witnesses.js';

/**
 * An API for a deployed tip jar.
 */
export interface DeployedBBoardAPI {
  readonly deployedContractAddress: ContractAddress;
  readonly state$: Observable<BBoardDerivedState>;

  setGoal: (goal: bigint) => Promise<void>;
  pledge: (amount: bigint) => Promise<void>;
}

export class BBoardAPI implements DeployedBBoardAPI {
  /** @internal */
  private constructor(
    public readonly deployedContract: DeployedBBoardContract,
    providers: BBoardProviders,
    private readonly logger?: Logger,
  ) {
    this.deployedContractAddress = deployedContract.deployTxData.public.contractAddress;
    providers.privateStateProvider.setContractAddress(this.deployedContractAddress);
    this.state$ = combineLatest(
      [
        providers.publicDataProvider.contractStateObservable(this.deployedContractAddress, { type: 'latest' }).pipe(
          map((contractState) => BBoard.ledger(contractState.data)),
          tap((ledgerState) =>
            logger?.trace({
              ledgerStateChanged: {
                goal: ledgerState.goal,
                total: ledgerState.total,
                pledgeCount: ledgerState.pledgeCount,
                uniquePledgers: ledgerState.uniquePledgers,
              },
            }),
          ),
        ),
        from(providers.privateStateProvider.get(bboardPrivateStateKey) as Promise<BBoardPrivateState>),
      ],
      (ledgerState, privateState) => {
        const myId = BBoard.pureCircuits.accountId(privateState.secretKey);
        return {
          goal: ledgerState.goal,
          goalSet: ledgerState.goalSet,
          total: ledgerState.total,
          pledgeCount: ledgerState.pledgeCount,
          uniquePledgers: ledgerState.uniquePledgers,
          goalReached: ledgerState.goalSet && ledgerState.total >= ledgerState.goal,
          youArePledger: ledgerState.pledgers.member(myId),
        };
      },
    );
  }

  readonly deployedContractAddress: ContractAddress;
  readonly state$: Observable<BBoardDerivedState>;

  /** Owner-only: set the funding goal (once). */
  async setGoal(goal: bigint): Promise<void> {
    this.logger?.info(`setGoal: ${goal}`);
    const txData = await this.deployedContract.callTx.setGoal(goal);
    this.logger?.trace({
      transactionAdded: {
        circuit: 'setGoal',
        txHash: txData.public.txHash,
        blockHeight: txData.public.blockHeight,
      },
    });
  }

  /** Pledge `amount` toward the jar (a real on-chain transaction). */
  async pledge(amount: bigint): Promise<void> {
    this.logger?.info(`pledge: ${amount}`);
    const txData = await this.deployedContract.callTx.pledge(amount);
    this.logger?.trace({
      transactionAdded: {
        circuit: 'pledge',
        txHash: txData.public.txHash,
        blockHeight: txData.public.blockHeight,
      },
    });
  }

  static async deploy(providers: BBoardProviders, logger?: Logger): Promise<BBoardAPI> {
    logger?.info('deployContract');

    const deployedBBoardContract = await deployContract(providers, {
      compiledContract: CompiledBBoardContractContract,
      privateStateId: bboardPrivateStateKey,
      initialPrivateState: createBBoardPrivateState(utils.randomBytes(32)),
    });

    logger?.trace({
      contractDeployed: {
        finalizedDeployTxData: deployedBBoardContract.deployTxData.public,
      },
    });

    return new BBoardAPI(deployedBBoardContract, providers, logger);
  }

  static async join(providers: BBoardProviders, contractAddress: ContractAddress, logger?: Logger): Promise<BBoardAPI> {
    logger?.info({ joinContract: { contractAddress } });

    const deployedBBoardContract = await findDeployedContract<BBoardContract>(providers, {
      contractAddress,
      compiledContract: CompiledBBoardContractContract,
      privateStateId: bboardPrivateStateKey,
      initialPrivateState: await BBoardAPI.getPrivateState(providers, contractAddress),
    });

    logger?.trace({
      contractJoined: {
        finalizedDeployTxData: deployedBBoardContract.deployTxData.public,
      },
    });

    return new BBoardAPI(deployedBBoardContract, providers, logger);
  }

  private static async getPrivateState(
    providers: BBoardProviders,
    contractAddress: ContractAddress,
  ): Promise<BBoardPrivateState> {
    providers.privateStateProvider.setContractAddress(contractAddress);
    const existingPrivateState = await providers.privateStateProvider.get(bboardPrivateStateKey);
    return existingPrivateState ?? createBBoardPrivateState(utils.randomBytes(32));
  }
}

export * as utils from './utils/index.js';

export * from './common-types.js';
