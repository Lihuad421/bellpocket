'use strict';
(() => {
  const { copy, defaults, samplePlan, clock, solve, ticket, validate } = BellPocket;
  const $ = (id) => document.getElementById(id);
  const escape = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const storageKey = 'bellpocket.plan.v1';
  let map = copy(defaults);
  let plan = copy(samplePlan);
  let current = '';
  let toastTimer;
  const say = (message) => {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    toastTimer = setTimeout(() => ($('toast').textContent = ''), 3200);
  };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved) {
      validate(saved.map, saved.plan);
      map = saved.map;
      plan = saved.plan;
    }
  } catch {
    $('save-state').textContent = '使用示例';
  }
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ map, plan }));
      $('save-state').textContent = '仅存本机';
    } catch {
      $('save-state').textContent = '本次有效';
    }
  }
  function minutes(value) {
    if (!value) return NaN;
    const [h, m] = value.split(':').map(Number);
    return h * 60 + m;
  }
  const time = (n) => (n >= 1440 ? '次日 ' : '') + clock(n);
  const place = (i) => escape(map.places[i]);
  const title = (i) => escape(map.tasks[i].title);
  function init() {
    const options = map.places.map((_, i) => `<option value="${i}">${place(i)}</option>`).join('');
    for (const id of ['from', 'to']) {
      $(id).innerHTML = options;
      $(id).value = plan[id];
    }
    for (const id of ['start', 'end']) $(id).value = clock(plan[id]);
    for (const id of ['buffer', 'delay']) $(id).value = plan[id];
    $('slow').checked = plan.slow;
    $('campus').innerHTML =
      escape(map.campus) +
      (JSON.stringify(map) === JSON.stringify(defaults)
        ? '<small>示例校区</small>'
        : '<small>自定义</small>');
    $('tasks').innerHTML = map.tasks
      .map(
        (t, i) => `<div class="task" id="task-${i}">
      <label class="task-label"><input type="checkbox" data-pick="${i}"><span>
        <strong>${title(i)}</strong><small id="duration-${i}"></small></span></label>
      <button class="star" data-star="${i}" aria-label="优先安排${title(i)}" title="优先安排${title(i)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.5 7 1-5 5 .9 7L12 18l-6 3.5 1-7-5-5 7-1z"/></svg></button>
      </div>`,
      )
      .join('');
    updateTasks();
    render();
  }
  function updateTasks() {
    if (!plan.wanted.includes(plan.delayAt)) {
      plan.delayAt = plan.wanted[0] ?? 0;
      plan.delay = 0;
    }
    $('delay-at').innerHTML = plan.wanted.length
      ? plan.wanted.map((i) => `<option value="${i}">${title(i)}</option>`).join('')
      : '<option value="0">先选待办</option>';
    $('delay-at').value = plan.delayAt;
    $('delay').value = plan.delay;
    $('delay').disabled = $('delay-at').disabled = !plan.wanted.length;
    map.tasks.forEach((_, i) => {
      const active = plan.wanted.includes(i);
      $('task-' + i).classList.toggle('chosen', active);
      document.querySelector(`[data-pick="${i}"]`).checked = active;
      document
        .querySelector(`[data-star="${i}"]`)
        .setAttribute('aria-pressed', String(plan.priority === i));
    });
  }
  function render() {
    const gap = plan.end - plan.start;
    $('gap').textContent = gap > 0 ? gap : '—';
    $('buffer-label').textContent = plan.buffer + ' 分钟';
    $('extra').textContent = '+' + plan.delay + ' 分钟';
    $('delay-clear').disabled = plan.delay === 0;
    map.tasks.forEach((t, i) => {
      const wait = t.queue + (i === plan.delayAt ? plan.delay : 0);
      $('duration-' + i).textContent = `办理 ${t.service} · 等 ${wait} 分`;
    });
    let result;
    try {
      result = solve(map, plan);
    } catch (e) {
      $('map').innerHTML = drawCampus(map, plan, null, escape);
      $('to-receipt').textContent = '请检查时段 ↓';
      document.querySelector('.map-key').textContent = '暂无路线';
      $('path').textContent = '请先设置有效的时段。';
      $('timeline').innerHTML = $('skipped').innerHTML = $('effect').innerHTML = '';
      $('summary').textContent = e.message;
      document.querySelector('.stub').classList.add('warning');
      $('copy').disabled = $('download').disabled = true;
      return;
    }
    save();
    $('copy').disabled = $('download').disabled = false;
    current = ticket(map, plan, result);
    $('map').innerHTML = drawCampus(map, plan, result, escape);
    $('to-receipt').textContent = `预计 ${time(result.arrive)} 到 · 查看路线票 ↓`;
    const key = document.querySelector('.map-key');
    key.innerHTML = '<i></i>' + (result.feasible ? '推荐路线' : '直接前往');
    key.classList.toggle('warn', !result.feasible);
    const path = [place(plan.from)];
    result.legs.forEach((leg) => {
      for (const n of leg.segment.slice(1, -1)) path.push(place(n) + '（路过）');
      if (leg.walk) path.push(place(leg.stop));
    });
    $('path').innerHTML = `<b>步行 ${result.walk} 分钟</b>${path.join(' → ')}`;
    document.querySelector('.stub').classList.toggle('warning', !result.feasible);
    const state = result.feasible
      ? `可办 ${result.order.length} / ${plan.wanted.length} 件　·　预留 ${plan.buffer} 分　·　机动 ${result.slack} 分`
      : result.late
        ? `直达仍会晚 ${result.late} 分钟，建议尽早出发`
        : `只能直达，将占用 ${-result.slack} 分钟预留`;
    $('summary').innerHTML =
      `<div class="arrival"><strong class="big">${time(result.arrive)}</strong>预计到达</div><p class="stats">${state}</p>`;
    const step = (when, what, desc = '') => `<div class="step"><span class="dot"></span>
      <div><time>${time(when)}</time><b>${what}</b>${desc}</div></div>`;
    $('timeline').innerHTML =
      step(plan.start, place(plan.from) + '出发') +
      result.legs
        .map((l) => {
          const isEnd = l.i === null;
          const what = isEnd ? '到达' + place(l.stop) : title(l.i);
          const description = isEnd
            ? `<small>步行 ${l.walk} 分 · ${time(plan.end)} 上课</small>`
            : `<small>步行 ${l.walk} 分到${place(l.stop)} · 停留 ${l.stay} 分</small>
         <small class="limit">${time(l.joinBy)} 前轮到你 · ${time(l.leaveBy)} 前走</small>`;
          return step(l.arrive, what, description);
        })
        .join('');
    $('skipped').innerHTML = !result.feasible
      ? `<div class="note">无法保留完整的提前量。直达需要 ${result.direct} 分钟，本次不安排停留。</div>`
      : result.skipped.length
        ? `<div class="note"><b>留到下次</b>
      ${result.skipped.map((s) => `<p>${title(s.i)}${s.i === plan.priority ? '（优先）' : ''} · ${s.aloneShort > 0 ? '单独去也差 ' + s.aloneShort + ' 分钟' : '插入本路线还差 ' + s.shortBy + ' 分钟'}</p>`).join('')}</div>`
        : `<div class="note ok">${plan.wanted.length ? '选中的事都能安排。' : '这趟直接去上课。'}${result.slack ? '还剩 ' + result.slack + ' 分钟机动。' : '请按时离开。'}</div>`;
    $('disclaimer').textContent = result.order.length
      ? '各站共享机动时间。到点还没轮到，建议跳过。'
      : '按手填时间估算，不含实时路况。';
    showDelay(result);
  }
  function showDelay(result) {
    const original = solve(map, { ...plan, delay: 0 });
    if (!plan.wanted.length || !result.feasible) {
      $('effect').textContent = '选中可以安排的待办后，再模拟多排一会儿。';
      return;
    }
    const inOriginal = original.order.includes(plan.delayAt);
    if (!inOriginal) {
      $('effect').innerHTML = `${title(plan.delayAt)}本来就没有排入路线，额外排队不会改变计划。`;
      return;
    }
    if (!plan.delay) {
      const change = original.slack + 1;
      $('effect').innerHTML =
        change <= 20
          ? `试试多等 <strong>${change} 分钟</strong>，看看如何保住 ${plan.buffer} 分钟的提前量。`
          : '机动时间充足，额外排队 20 分钟也能保留当前安排。';
      return;
    }
    const removed = original.order.filter((i) => !result.order.includes(i));
    const added = result.order.filter((i) => !original.order.includes(i));
    $('effect').innerHTML = removed.length
      ? `改为跳过 <strong>${removed.map(title).join('、')}</strong>${added.length ? '，顺路' + added.map(title).join('、') : ''}，仍提前 ${result.margin} 分钟到。`
      : `路线仍然可行，机动时间从 ${original.slack} 分钟变为 <strong>${result.slack} 分钟</strong>。`;
  }
  for (const id of ['from', 'to', 'start', 'end', 'buffer', 'slow', 'delay', 'delay-at']) {
    $(id).addEventListener('input', () => {
      if (id === 'delay-at') {
        plan.delayAt = Number($(id).value);
        plan.delay = 0;
        $('delay').value = 0;
      } else if (id === 'slow') plan.slow = $(id).checked;
      else if (id === 'start' || id === 'end') plan[id] = minutes($(id).value);
      else plan[id] = Number($(id).value);
      render();
    });
  }
  $('delay-clear').onclick = () => {
    plan.delay = 0;
    $('delay').value = 0;
    render();
  };
  $('tasks').addEventListener('change', (e) => {
    if (!e.target.matches('[data-pick]')) return;
    const i = Number(e.target.dataset.pick);
    if (e.target.checked) plan.wanted.push(i);
    else {
      plan.wanted = plan.wanted.filter((k) => k !== i);
      if (plan.priority === i) plan.priority = null;
    }
    updateTasks();
    render();
  });
  $('tasks').addEventListener('click', (e) => {
    const star = e.target.closest('[data-star]');
    if (!star) return;
    const i = Number(star.dataset.star);
    if (!plan.wanted.includes(i)) plan.wanted.push(i);
    plan.priority = plan.priority === i ? null : i;
    updateTasks();
    render();
  });
  $('guide-open').onclick = () => $('guide').showModal();
  $('reset').onclick = () => {
    $('reset-dialog').returnValue = '';
    $('reset-dialog').showModal();
  };
  $('reset-dialog').onclose = () => {
    if ($('reset-dialog').returnValue !== 'yes') return;
    map = copy(defaults);
    plan = copy(samplePlan);
    init();
    say('已恢复晴川校区示例');
  };
  $('edit-open').onclick = () => {
    const field = (label, id, value, min, max) =>
      `<label class="field">${label}<input required id="${id}" value="${escape(value)}" ${min === undefined ? 'maxlength="7"' : `type="number" min="${min}" max="${max}"`}></label>`;
    $('edit-fields').innerHTML = `<div class="edit-group">${field('校区', 'school', map.campus)}
      ${map.places.map((p, i) => field('地标 ' + (i + 1), 'p' + i, p)).join('')}</div>
      <h3>各站事项</h3>${map.tasks
        .map(
          (
            t,
            i,
          ) => `<div class="edit-task">${field(`地标 ${t.at + 1} · ${place(t.at)}`, 't' + i, t.title)}
      ${field('办理', 's' + i, t.service, 1, 60)}${field('排队', 'q' + i, t.queue, 0, 60)}</div>`,
        )
        .join('')}
      <h3>步行时间 · 双向</h3><div class="edit-group">
      ${map.edges.map(([a, b, m], i) => field(`${a + 1} ${place(a)} ↔ ${b + 1} ${place(b)}`, 'e' + i, m, 1, 45)).join('')}</div>`;
    $('edit-error').textContent = '';
    $('editor').showModal();
  };
  $('cancel-edit').onclick = () => $('editor').close();
  $('map-form').onsubmit = (e) => {
    e.preventDefault();
    const updated = copy(defaults);
    updated.campus = $('school').value.trim();
    updated.places = map.places.map((_, i) => $('p' + i).value.trim());
    updated.tasks.forEach((t, i) => {
      t.title = $('t' + i).value.trim();
      t.service = Number($('s' + i).value);
      t.queue = Number($('q' + i).value);
    });
    updated.edges.forEach((e, i) => (e[2] = Number($('e' + i).value)));
    try {
      validate(updated, samplePlan);
    } catch (err) {
      $('edit-error').textContent = err.message;
      return;
    }
    if (!(plan.start >= 0 && plan.end > plan.start)) {
      $('edit-error').textContent = '请先返回修正出发和上课时间，再编辑校区。';
      return;
    }
    map = updated;
    plan.delay = 0;
    $('editor').close();
    init();
    say('已更新校区，额外排队已清零');
  };
  function download() {
    const url = URL.createObjectURL(new Blob([current], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '课间口袋-' + clock(plan.start).replace(':', '') + '.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('download').onclick = download;
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(current);
      say('路线票已复制');
    } catch {
      say('复制不可用，已改为下载文本');
      download();
    }
  };
  init();
})();
