// Automatic players. The generator uses them to prove a level can be cleared
// before anyone sees it, and the Hint button uses them to find a move that
// still leads to a clear from wherever the player is now.

/** For each chisel id: [lane, position in lane]. */
function laneIndex(sim) {
  if (sim._laneOf) return sim._laneOf;
  const total = sim.chColor.length;
  const lane = new Int16Array(total), pos = new Int16Array(total);
  sim.lanes.forEach((ids, l) => ids.forEach((id, k) => { lane[id] = l; pos[id] = k; }));
  const out = { lane, pos };
  // Shared by clones: lanes never change shape.
  Object.defineProperty(sim, '_laneOf', { value: out, enumerable: false });
  return out;
}

export function isDeployed(sim, id) {
  const { lane, pos } = laneIndex(sim);
  return pos[id] < sim.laneHead[lane[id]];
}

/**
 * Play `order` (chisel ids, consistent with lane order) to the end.
 * patient: only deploy the next chisel once its colour is reachable, unless
 * nothing else is working (otherwise the game would stall).
 * Returns true if the picture gets cleared.
 */
export function runOrder(sim, order, { patient = true } = {}) {
  const { lane } = laneIndex(sim);
  let i = 0;
  for (let guard = 0; guard < 100000; guard++) {
    if (sim.solved) return true;
    for (;;) {
      while (i < order.length && isDeployed(sim, order[i])) i++;
      if (i >= order.length || sim.freeSlot() < 0) break;
      const id = order[i];
      if (sim.front(lane[id]) !== id) return false; // order doesn't match the lanes
      if (patient && !sim.canWork(id) && sim.working) break;
      sim.deploy(lane[id]);
    }
    if (sim.stuck) return false;
    if (!sim.tick().length) return sim.solved;
  }
  return false;
}

/** How deep (pixels below it in its column) the shallowest remaining pixel of colour c is. */
function shallowest(sim, c) {
  let best = Infinity;
  for (let p = 0; p < sim.n; p++) if (sim.cell[p] === c && sim.depth[p] < best) best = sim.depth[p];
  return best;
}

/** A sensible lane to play now with no plan: reachable colours first. */
export function greedyChoice(sim) {
  let best = -1, bestScore = -Infinity;
  for (let l = 0; l < sim.lanes.length; l++) {
    const id = sim.front(l);
    if (id < 0) continue;
    const c = sim.chColor[id];
    // Colour already being worked on by chisels in slots: less urgent.
    let claimed = 0;
    for (let s = 0; s < sim.slotCount; s++) {
      const j = sim.slots[s];
      if (j >= 0 && sim.chColor[j] === c) claimed += sim.chLeft[j];
    }
    const reach = sim.exp[c].length;
    const score = reach > 0 ? 1000 + Math.min(reach, sim.chLeft[id]) - claimed * 0.5 : -shallowest(sim, c);
    if (score > bestScore) { bestScore = score; best = l; }
  }
  return best;
}

/** Plays without a plan; used as a fallback and to measure difficulty. */
export function runGreedy(sim) {
  for (let guard = 0; guard < 100000; guard++) {
    if (sim.solved) return true;
    while (sim.freeSlot() >= 0) {
      const l = greedyChoice(sim);
      if (l < 0) break;
      const id = sim.front(l);
      if (!sim.canWork(id) && sim.working) break;
      sim.deploy(l);
    }
    if (sim.stuck) return false;
    if (!sim.tick().length) return sim.solved;
  }
  return false;
}

/**
 * Best next move from the current state.
 *  { type: 'lane', lane }  tap this lane's front chisel
 *  { type: 'wait' }        every slot is busy, or waiting is the winning move
 *  { type: 'none' }        no clear is possible without an extra slot
 */
export function findHint(sim, order) {
  if (sim.solved) return null;
  if (sim.freeSlot() < 0) return sim.stuck ? { type: 'none' } : { type: 'wait' };
  const rest = order.filter((id) => !isDeployed(sim, id));
  const fronts = [];
  for (let l = 0; l < sim.lanes.length; l++) if (sim.front(l) >= 0) fronts.push(l);
  if (!fronts.length) return { type: 'wait' };

  // Reachable colours first, each group in plan order.
  const planPos = (l) => {
    const k = rest.indexOf(sim.front(l));
    return k < 0 ? Infinity : k;
  };
  const byPlan = (a, b) => planPos(a) - planPos(b);
  const reachable = fronts.filter((l) => sim.canWork(sim.front(l))).sort(byPlan);
  const buried = fronts.filter((l) => !sim.canWork(sim.front(l))).sort(byPlan);
  const tryLane = (l, play) => {
    const t = sim.clone();
    const id = t.front(l);
    t.deploy(l);
    return play(t, id);
  };
  const planned = (t, id) => runOrder(t, rest.filter((x) => x !== id));

  for (const l of reachable) if (tryLane(l, planned)) return { type: 'lane', lane: l };
  // Waiting is the right call when the plan's next colour is still buried
  // and the chisels already running will uncover it.
  if (sim.working && runOrder(sim.clone(), rest)) return { type: 'wait' };
  for (const l of buried) if (tryLane(l, planned)) return { type: 'lane', lane: l };
  for (const l of fronts) if (tryLane(l, (t) => runGreedy(t))) return { type: 'lane', lane: l };
  return { type: 'none' };
}

/**
 * A typical first-time player: taps a lane as soon as a slot is free, usually
 * one whose colour shows on the picture's edge, sometimes any. Used to tune
 * slot counts so levels feel fair.
 */
export function runCasual(sim, rnd, { focus = 0.75, patience = 0.5 } = {}) {
  for (let guard = 0; guard < 100000; guard++) {
    if (sim.solved) return true;
    while (sim.freeSlot() >= 0) {
      const fronts = [];
      for (let l = 0; l < sim.lanes.length; l++) if (sim.front(l) >= 0) fronts.push(l);
      if (!fronts.length) break;
      const reach = fronts.filter((l) => sim.canWork(sim.front(l)));
      let l;
      if (reach.length && rnd() < focus) l = reach[Math.floor(rnd() * reach.length)];
      else if (!reach.length && sim.working && rnd() < patience) break;
      else l = fronts[Math.floor(rnd() * fronts.length)];
      sim.deploy(l);
    }
    if (sim.stuck) return false;
    if (!sim.tick().length) return sim.solved;
  }
  return false;
}
