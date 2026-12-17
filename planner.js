/* BellPocket · A seven-place, undirected campus with integer minutes. */
(function (host) {
  'use strict';

  const defaults = {
    campus: '晴川校区',
    places: ['一教', '文印店', '咖啡亭', '图书馆', '驿站', '二教', '食堂'],
    // Edges are in the same order as the paths in campus.js.
    edges: [
      [0, 1, 3],
      [0, 2, 4],
      [1, 2, 2],
      [1, 3, 4],
      [2, 4, 4],
      [2, 6, 3],
      [3, 4, 3],
      [3, 5, 4],
      [4, 5, 4],
      [4, 6, 3],
      [5, 6, 5],
    ],
    tasks: [
      { at: 1, title: '打印讲义', service: 3, queue: 2 },
      { at: 2, title: '买咖啡', service: 2, queue: 3 },
      { at: 4, title: '取快递', service: 3, queue: 4 },
      { at: 3, title: '还书', service: 2, queue: 0 },
      { at: 6, title: '打包午饭', service: 5, queue: 5 },
    ],
  };
  const samplePlan = {
    from: 0,
    to: 5,
    start: 810,
    end: 840,
    buffer: 5,
    slow: false,
    wanted: [0, 1, 2],
    priority: 0,
    delayAt: 1,
    delay: 0,
  };
  const copy = (obj) => JSON.parse(JSON.stringify(obj));
  const clock = (minute) => {
    const m = ((minute % 1440) + 1440) % 1440;
    return [Math.floor(m / 60), m % 60].map((n) => String(n).padStart(2, '0')).join(':');
  };
  const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  function validate(map, plan) {
    const label = (t) => typeof t === 'string' && t.trim() && t.length <= 12;
    if (
      !map ||
      !label(map.campus) ||
      !Array.isArray(map.places) ||
      map.places.length !== 7 ||
      !map.places.every(label) ||
      new Set(map.places.map((t) => t.trim())).size !== 7
    ) {
      throw new Error('校区和地点名称不能为空，七个地点需要分别命名。');
    }
    if (
      !Array.isArray(map.edges) ||
      map.edges.length !== defaults.edges.length ||
      !map.edges.every(
        (e, i) =>
          Array.isArray(e) &&
          e[0] === defaults.edges[i][0] &&
          e[1] === defaults.edges[i][1] &&
          integer(e[2], 1, 45),
      )
    ) {
      throw new Error('每段步行时间应为 1 至 45 的整数。');
    }
    if (
      !Array.isArray(map.tasks) ||
      map.tasks.length !== 5 ||
      !map.tasks.every(
        (t, i) =>
          t &&
          t.at === defaults.tasks[i].at &&
          label(t.title) &&
          integer(t.service, 1, 60) &&
          integer(t.queue, 0, 60),
      )
    ) {
      throw new Error('给每件事命名，办理用时填 1 至 60 分钟，排队填 0 至 60 分钟的整数。');
    }
    if (!plan || !integer(plan.start, 0, 1439) || !integer(plan.end, 0, 1439) || plan.end <= plan.start)
      throw new Error('上课时间要晚于出发时间，仅支持同一天。');
    if (
      !integer(plan.from, 0, 6) ||
      !integer(plan.to, 0, 6) ||
      !integer(plan.buffer, 0, 20) ||
      !Array.isArray(plan.wanted) ||
      !plan.wanted.every((i) => integer(i, 0, 4)) ||
      new Set(plan.wanted).size !== plan.wanted.length ||
      !(plan.priority === null || plan.wanted.includes(plan.priority)) ||
      typeof plan.slow !== 'boolean' ||
      !integer(plan.delayAt, 0, 4) ||
      !integer(plan.delay, 0, 20)
    )
      throw new Error('请检查路线、预留时间和待办设置。');
  }

  // Floyd–Warshall retains route geometry. Passing a shop never buys anything.
  function network(map, slow) {
    const n = map.places.length;
    const dist = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => (i === j ? 0 : Infinity)),
    );
    const next = dist.map((row) => row.map((_, i) => i));
    for (const [a, b, m] of map.edges) dist[a][b] = dist[b][a] = slow ? Math.ceil(m * 1.25) : m;
    for (let k = 0; k < n; k++)
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const via = dist[i][k] + dist[k][j];
          if (via < dist[i][j]) {
            dist[i][j] = via;
            next[i][j] = next[i][k];
          }
        }
    function path(a, b) {
      const result = [a];
      while (a !== b) {
        a = next[a][b];
        result.push(a);
      }
      return result;
    }
    return { dist, path };
  }

  function solve(map, plan) {
    validate(map, plan);
    const { start, end, buffer, from, to, wanted, priority, delay, delayAt } = plan;
    const { dist, path } = network(map, plan.slow);
    const deadline = end - buffer;
    const available = deadline - start;
    const direct = dist[from][to];
    const cost = (i) => map.tasks[i].service + map.tasks[i].queue + (i === delayAt ? delay : 0);
    const candidates = [];
    // Five errands give at most 326 ordered subsets, including going straight.
    function expand(at, order, elapsed, walking) {
      const last = dist[at][to];
      const minutes = elapsed + last;
      if (minutes > available) return; // triangle inequality + positive task cost
      candidates.push({
        order,
        minutes,
        walk: walking + last,
        preferred: priority !== null && order.includes(priority),
      });
      for (const i of wanted) {
        if (order.includes(i)) continue;
        const place = map.tasks[i].at;
        expand(place, [...order, i], elapsed + dist[at][place] + cost(i), walking + dist[at][place]);
      }
    }
    expand(from, [], 0, 0);
    candidates.sort(
      (a, b) =>
        Number(b.preferred) - Number(a.preferred) ||
        b.order.length - a.order.length ||
        a.minutes - b.minutes ||
        a.walk - b.walk ||
        a.order.join('').localeCompare(b.order.join('')),
    );
    const best = candidates[0] || { order: [], minutes: direct, walk: direct, preferred: false };
    const slack = available - best.minutes;
    let at = from;
    let now = start;
    const route = [from];
    const legs = [];
    for (const i of [...best.order, null]) {
      const task = i === null ? null : map.tasks[i];
      const stop = task ? task.at : to;
      const walk = dist[at][stop];
      const segment = path(at, stop);
      route.push(...segment.slice(1));
      const arrive = now + walk;
      const stay = task ? cost(i) : 0;
      const depart = arrive + stay;
      // Extra waiting is shared across stops, never a new allowance per stop.
      legs.push({
        i,
        stop,
        walk,
        segment,
        arrive,
        depart,
        stay,
        leaveBy: depart + slack,
        joinBy: depart + slack - (task?.service || 0),
        directBy: deadline - dist[stop][to],
      });
      at = stop;
      now = depart;
    }
    const skipped = wanted
      .filter((i) => !best.order.includes(i))
      .map((i) => {
        const stop = map.tasks[i].at;
        const alone = dist[from][stop] + cost(i) + dist[stop][to];
        // Cheapest insertion anywhere in the suggested route, retaining all other stops.
        const stops = [from, ...best.order.map((j) => map.tasks[j].at), to];
        const extra = Math.min(
          ...stops
            .slice(1)
            .map((b, j) => dist[stops[j]][stop] + cost(i) + dist[stop][b] - dist[stops[j]][b]),
        );
        return { i, alone, shortBy: extra - slack, aloneShort: alone - available };
      });
    return {
      ...best,
      slack,
      legs,
      route,
      deadline,
      available,
      direct,
      skipped,
      arrive: now,
      feasible: slack >= 0,
      late: Math.max(0, now - end),
      margin: end - now,
      priorityMissed: priority !== null && !best.preferred,
    };
  }

  function ticket(map, plan, result) {
    const where = (i) => map.places[i];
    const time = (n) => (n >= 1440 ? '次日 ' : '') + clock(n);
    const lines = [
      `课间口袋 · ${map.campus}${JSON.stringify(map) === JSON.stringify(defaults) ? '（示例）' : ''}`,
      `${time(plan.start)} 从${where(plan.from)}出发，${time(plan.end)} 在${where(plan.to)}上课。`,
      `预留 ${plan.buffer} 分钟 · ${plan.slow ? '慢走' : '正常步速'} · 预计到达 ${time(result.arrive)}`,
    ];
    if (!result.feasible)
      lines.push(
        result.late ? `直达也预计迟到 ${result.late} 分钟。` : `直达将占用 ${-result.slack} 分钟预留。`,
      );
    for (const leg of result.legs) {
      const via = leg.segment.slice(1, -1).map(where);
      lines.push(
        `步行 ${leg.walk} 分钟${via.length ? '，经' + via.join('、') : ''} → ${time(leg.arrive)} ${where(leg.stop)}`,
      );
      if (leg.i !== null)
        lines.push(
          `${map.tasks[leg.i].title} · 预计停留 ${leg.stay} 分钟，最晚 ${time(leg.joinBy)} 轮到你，${time(leg.leaveBy)} 前离开。`,
        );
    }
    if (result.skipped.length)
      lines.push('留到下次：' + result.skipped.map((s) => map.tasks[s.i].title).join('、'));
    lines.push('按手填时间估算。各站共享机动时间，超时请跳过待办或重新规划。');
    return lines.join('\n');
  }

  const api = { defaults, samplePlan, copy, clock, validate, network, solve, ticket };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else host.BellPocket = api;
})(globalThis);
