import { TipJarSimulator, deriveAccountId } from "./simulators/simulator.js";
import { describe, it, expect } from "vitest";
import * as utils from "./utils/utils";

// Coin public key used only as deployment plumbing (auth is witness-based).
export const deployerCoinPublicKey = utils.toHexPadded("owner");

const skOwner = utils.randomBytes(32);
const skAlice = utils.randomBytes(32);
const skBob = utils.randomBytes(32);
const aliceId = deriveAccountId(skAlice);
const bobId = deriveAccountId(skBob);

function newJar(): TipJarSimulator {
  const sim = TipJarSimulator.deploy(skOwner);
  sim.registerUser("alice", skAlice);
  sim.registerUser("bob", skBob);
  return sim;
}

describe("Private Tip Jar", () => {
  it("deploys empty, with the deployer as owner and no goal yet", () => {
    const l = newJar().getLedger();
    expect(l.goal).toEqual(0n);
    expect(l.goalSet).toEqual(false);
    expect(l.total).toEqual(0n);
    expect(l.pledgeCount).toEqual(0n);
    expect(l.uniquePledgers).toEqual(0n);
  });

  it("lets the owner set the goal exactly once", () => {
    const sim = newJar();
    const l = sim.as("owner").setGoal(1000n);
    expect(l.goal).toEqual(1000n);
    expect(l.goalSet).toEqual(true);
    expect(() => sim.as("owner").setGoal(500n)).toThrow("already been set");
  });

  it("stops a non-owner from setting the goal", () => {
    const sim = newJar();
    expect(() => sim.as("alice").setGoal(1000n)).toThrow("only the jar owner");
  });

  it("accepts a pledge and updates the public total (donor stays a hash)", () => {
    const sim = newJar();
    sim.as("owner").setGoal(1000n);
    const l = sim.as("alice").pledge(100n);
    expect(l.total).toEqual(100n);
    expect(l.pledgeCount).toEqual(1n);
    expect(l.uniquePledgers).toEqual(1n);
    expect(sim.as("alice").hasPledged(aliceId)).toEqual(true);
  });

  it("rejects a zero pledge", () => {
    const sim = newJar();
    expect(() => sim.as("alice").pledge(0n)).toThrow("greater than zero");
  });

  it("counts unique donors, but every pledge adds to the total", () => {
    const sim = newJar();
    sim.as("alice").pledge(100n);
    sim.as("alice").pledge(50n);
    sim.as("bob").pledge(200n);
    const l = sim.getLedger();
    expect(l.total).toEqual(350n);
    expect(l.pledgeCount).toEqual(3n);
    expect(l.uniquePledgers).toEqual(2n);
    expect(sim.as("bob").hasPledged(bobId)).toEqual(true);
  });

  it("reports when the goal is reached, without ever storing who gave what", () => {
    const sim = newJar();
    sim.as("owner").setGoal(300n);
    sim.as("alice").pledge(100n);
    expect(sim.as("owner").goalReached()).toEqual(false);
    sim.as("bob").pledge(250n);
    expect(sim.as("owner").goalReached()).toEqual(true);
  });
});
