'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { defaults, samplePlan, copy, validate, network, solve, ticket, clock } = require('./planner.js');
const plan = (patch) => solve(defaults, { ...samplePlan, ...patch });

test('30-minute gap leaves two spare minutes across both stops', () => {
  const result = plan({});
  assert.deepEqual(result.order, [0, 1]);
  assert.equal(result.walk, 13);
  assert.equal(result.slack, 2);
  assert.equal(result.arrive, 833);
  assert.equal(result.skipped[0].shortBy, 5);
  assert.deepEqual(result.route, [0, 1, 2, 4, 5]);
  assert.equal(clock(result.legs[0].joinBy), '13:37');
  assert.equal(clock(result.legs[1].leaveBy), '13:47');
  assert.match(ticket(defaults, samplePlan, result), /13:53/);
  for (const leg of result.legs) assert.equal(leg.leaveBy - leg.depart, result.slack);
});
test('one minute above the shared allowance changes the second stop', () => {
  assert.deepEqual(plan({ delay: 2 }).order, [0, 1]);
  assert.equal(plan({ delay: 2 }).slack, 0);
  assert.deepEqual(plan({ delay: 3 }).order, [0, 2]);
  assert.equal(plan({ delay: 3 }).arrive, 835);
});
test('priority outranks quantity, but an impossible priority does not block others', () => {
  const requested = { wanted: [0, 1, 2, 3, 4], priority: 4 };
  assert.deepEqual(plan(requested).order, [4]);
  const changed = plan({ ...requested, delayAt: 4, delay: 20 });
  assert.equal(changed.priorityMissed, true);
  assert.equal(changed.order.length, 2);
});
test('direct arrival can eat the buffer or be late', () => {
  const direct = plan({ end: 822 });
  assert.equal(direct.feasible, false);
  assert.equal(direct.late, 0);
  assert.equal(direct.slack, -4);
  const late = plan({ end: 815 });
  assert.equal(late.late, 6);
  assert.equal(late.order.length, 0);
  assert.equal(plan({ end: 826 }).slack, 0);
});
test('a return trip and a no-walk errand at the start are valid', () => {
  assert.equal(plan({ to: 0, wanted: [], priority: null }).walk, 0);
  const here = plan({ from: 1, to: 1, wanted: [0] });
  assert.equal(here.walk, 0);
  assert.equal(here.minutes, 5);
  assert.deepEqual(here.route, [1]);
});
test('shortest paths price slow walks on each edge', () => {
  const n = network(defaults, true);
  assert.equal(n.dist[1][2], 3);
  assert.equal(n.dist[0][5], 14);
  const map = copy(defaults);
  map.edges[0][2] = 30;
  assert.deepEqual(network(map, false).path(0, 1), [0, 2, 1]);
  assert.equal(defaults.edges[0][2], 3);
});
test('rejects repeated places, fractional minutes and nonpositive windows', () => {
  const map = copy(defaults);
  map.places[1] = map.places[0];
  assert.throws(() => validate(map, samplePlan));
  assert.throws(() => plan({ end: 810 }));
  assert.throws(() => plan({ end: NaN }));
  assert.throws(() => plan({ delay: 1.5 }));
  assert.throws(() => plan({ wanted: [0, 0] }));
  assert.throws(() => plan({ priority: 4 }));
});
test('late arrivals across midnight are marked as next day', () => {
  const p = { ...samplePlan, start: 1437, end: 1439 };
  assert.match(ticket(defaults, p, solve(defaults, p)), /次日 00:08/);
});

// Independent reference: find all simple paths by DFS and price every prefix
// of every permutation. No all-pairs relaxation or feasibility pruning here.
function brute(map, p) {
  const D = map.places.map((_, s) => {
    const row = map.places.map(() => Infinity);
    function visit(a, spent, visited) {
      row[a] = Math.min(row[a], spent);
      for (const [x, y, m] of map.edges) {
        const b = x === a ? y : y === a ? x : -1;
        if (b !== -1 && !visited.includes(b))
          visit(b, spent + Math.ceil(m * (p.slow ? 1.25 : 1)), [...visited, b]);
      }
    }
    visit(s, 0, [s]);
    return row;
  });
  let maximum = -Infinity;
  function visit(order) {
    let at = p.from,
      walk = 0,
      stay = 0;
    for (const i of order) {
      const t = map.tasks[i];
      walk += D[at][t.at];
      stay += t.service + t.queue + (p.delayAt === i ? p.delay : 0);
      at = t.at;
    }
    walk += D[at][p.to];
    if (p.start + walk + stay + p.buffer <= p.end) {
      maximum = Math.max(
        maximum,
        (order.includes(p.priority) ? 1e9 : 0) + order.length * 1e6 - (walk + stay) * 1000 - walk,
      );
    }
    for (const i of p.wanted) if (!order.includes(i)) visit([...order, i]);
  }
  visit([]);
  return maximum;
}
test('192 generated timetables agree with the independent route search', () => {
  for (let seed = 0; seed < 192; seed++) {
    const wanted = [0, 1, 2, 3, 4].filter((i) => (seed >> i) & 1);
    const p = {
      ...samplePlan,
      from: seed % 7,
      to: (seed * 3 + 4) % 7,
      end: 811 + ((seed * 37) % 85),
      buffer: seed % 15,
      wanted,
      priority: seed % 3 === 0 ? null : (wanted.at(-1) ?? null),
      delayAt: seed % 5,
      delay: seed % 13,
      slow: seed % 2 === 1,
    };
    const r = solve(defaults, p);
    const merit = r.feasible
      ? (r.preferred ? 1e9 : 0) + r.order.length * 1e6 - r.minutes * 1000 - r.walk
      : -Infinity;
    assert.ok(merit === brute(defaults, p), 'seed ' + seed);
    assert.equal(r.arrive, p.start + r.minutes);
    assert.equal(r.slack, p.end - p.buffer - r.arrive);
    if (r.feasible) for (const s of r.skipped) assert.ok(s.shortBy > 0);
  }
});
