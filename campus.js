/* Hand-drawn schematic, intentionally independent of any map service. */
(function () {
  'use strict';
  const points = [
    [79, 211],
    [208, 104],
    [218, 258],
    [417, 96],
    [405, 245],
    [546, 321],
    [304, 411],
  ];
  const roads = [
    'M79 211 L114 164 Q121 154 137 154 H176 Q208 154 208 104',
    'M79 211 Q82 240 112 243 L218 258',
    'M208 104 L218 258',
    'M208 104 L417 96',
    'M218 258 L405 245',
    'M218 258 L248 349 Q256 372 304 411',
    'M417 96 L405 245',
    'M417 96 L513 137 Q550 155 550 198 L546 321',
    'M405 245 Q409 287 452 297 L546 321',
    'M405 245 L387 332 Q377 379 304 411',
    'M546 321 L484 404 Q471 423 444 421 L304 411',
  ];
  const ink = '#1f4561';
  function tree(x, y, r, type = 0) {
    const c = ['#75bc82', '#56a575', '#9bc568', '#8dc597'][type % 4];
    return `<g transform="translate(${x} ${y}) scale(${r / 10})">
      <ellipse cx="5" cy="6" rx="12" ry="8" fill="#315f3c" opacity=".13"/>
      <circle r="11" fill="${c}" stroke="#3e8e60" stroke-width=".8"/>
      <path d="M-8 3A9 9 0 0 1 4-8" fill="none" stroke="#e3f5b8" stroke-width="2.8" opacity=".58" stroke-linecap="round"/>
      <path d="M-3 3L1 0M1 0L4 2" fill="none" stroke="#316f52" stroke-width="1.5" opacity=".46"/></g>`;
  }
  function building(x, y, width, height, roof, windows, mark = '') {
    const dx = width / 2;
    return `<g transform="translate(${x} ${y})" stroke-linejoin="round">
      <path d="M${-dx - 4} 0l18 10h${width}l-4 -25z" fill="#3b695c" opacity=".17"/>
      <path d="M${-dx} -${height}h${width}v${height}h-${width}z" fill="#fff4dd" stroke="${ink}" stroke-width="1.6"/>
      <path d="M${dx} -${height}l10 -8v${height}l-10 8z" fill="#dfc5a7" stroke="${ink}" stroke-width="1.6"/>
      <path d="M${-dx - 3} -${height}l12 -14h${width + 5}l-12 14z" fill="${roof}" stroke="${ink}" stroke-width="1.8"/>
      <path d="M${-dx + 6} -${height + 6}h${width - 7}" stroke="#fff" stroke-width="2" opacity=".56"/>
      ${Array.from({ length: windows }, (_, i) => `<rect x="${-dx + 5 + (i * (width - 4)) / windows}" y="${-height + 5}" width="${Math.max((width - 5) / windows - 5, 4)}" height="${height - 10}" rx="1" fill="#86bed4" stroke="${ink}" stroke-width="1.3"/>`).join('')}
      ${mark}</g>`;
  }
  const grove = [
    [24, 31, 9],
    [37, 58, 12],
    [61, 25, 11],
    [72, 50, 12],
    [53, 75, 8],
    [93, 21, 8],
    [30, 94, 7],
    [135, 86, 13],
    [149, 63, 10],
    [119, 103, 10],
    [12, 164, 16],
    [34, 145, 10],
    [22, 188, 9],
    [138, 195, 10],
    [150, 210, 8],
    [269, 55, 13],
    [293, 48, 10],
    [310, 32, 14],
    [340, 56, 9],
    [291, 135, 8],
    [310, 129, 12],
    [363, 151, 11],
    [353, 172, 8],
    [481, 46, 14],
    [495, 20, 11],
    [520, 34, 13],
    [567, 41, 10],
    [589, 76, 13],
    [543, 76, 8],
    [594, 162, 14],
    [581, 186, 9],
    [480, 190, 8],
    [493, 206, 14],
    [459, 214, 10],
    [361, 208, 10],
    [344, 228, 7],
    [284, 221, 8],
    [269, 192, 11],
    [22, 279, 16],
    [26, 310, 10],
    [112, 303, 13],
    [137, 291, 9],
    [86, 337, 8],
    [101, 354, 13],
    [222, 359, 11],
    [165, 392, 13],
    [186, 414, 10],
    [210, 437, 12],
    [161, 448, 8],
    [127, 468, 15],
    [50, 445, 11],
    [32, 464, 10],
    [245, 466, 11],
    [369, 455, 9],
    [392, 471, 13],
    [415, 462, 11],
    [456, 370, 9],
    [441, 348, 12],
    [476, 351, 8],
    [562, 416, 15],
    [590, 400, 11],
    [579, 439, 12],
    [551, 460, 7],
    [505, 474, 14],
    [599, 265, 9],
  ];
  function landscape() {
    return `<rect width="620" height="488" fill="#dcebcf"/>
      <path fill="#c8e5bf" d="M0 0h230q-58 103-133 121T0 210zM331 489q30-88 75-128t214-105v233zM229 129l119-2 26 86-116 16z"/>
      <path d="M-20 379Q47 322 105 378T183 489H0z" fill="#9fd7ee" stroke="#edf8e5" stroke-width="11"/>
      <path d="M-20 379Q47 322 105 378T183 489" fill="none" stroke="#7ec7de" stroke-width="2"/>
      <path d="M55 395q7 5 14 0q7 5 14 0m-3 39q7 5 14 0q7 5 14 0M15 408h12M114 453h8" stroke="#ddf8ff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g transform="translate(268 289) rotate(-6)">
        <rect width="94" height="62" rx="23" fill="#f8e3c7" stroke="#fffbf1" stroke-width="6"/>
        <rect x="5" y="5" width="84" height="52" rx="22" fill="none" stroke="#edab8c" stroke-width="7"/>
        <rect x="12" y="12" width="70" height="38" rx="16" fill="#8dcc89" stroke="white" stroke-width="2"/>
        <path d="M47 12v38" stroke="white" stroke-width="2"/><circle cx="47" cy="31" r="8" stroke="white" stroke-width="2" fill="none"/>
      </g>
      <g stroke="#f7f7eb" stroke-width="9" fill="none" stroke-linejoin="round">
        <path d="M-10 113L90 96L143 0M56 231L14 365M92 245l86 139 108 38M330 0l5 101M286 104l-27 83-45 21M412 154l139 45M557 200l70-17M376 370l89 37M447 418l15 80M528 361l97 46M614 100L513 137"/>
      </g>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        ${roads.map((d) => `<path d="${d}" stroke="#ccd6bd" stroke-width="23"/>`).join('')}
        ${roads.map((d) => `<path d="${d}" stroke="#fffdf0" stroke-width="19"/>`).join('')}
        ${roads.map((d) => `<path d="${d}" stroke="#dedfce" stroke-width="1.5" stroke-dasharray="5 6"/>`).join('')}
      </g>
      ${grove.map(([x, y, r], i) => tree(x, y, r, i)).join('')}
      ${building(65, 180, 57, 29, '#6f9fdd', 4)}
      ${building(196, 73, 44, 22, '#ff9561', 3)}
      ${building(180, 226, 37, 20, '#ffbd44', 2, '<path d="M-19-20h38" stroke="#fc8354" stroke-width="7" stroke-dasharray="6 5"/>')}
      ${building(414, 65, 68, 33, '#7e8ec0', 5, '<path d="M-35-33L0-50 35-33Z" fill="#e5e4de" stroke="#1f4561" stroke-width="1.6"/><circle cx="0" cy="-39" r="3" fill="#426693"/>')}
      ${building(411, 208, 44, 22, '#e88964', 2)}
      ${building(530, 280, 63, 36, '#6f9fdd', 4)}
      ${building(296, 387, 56, 22, '#ec9067', 4)}`;
  }
  const background = landscape();
  function draw(map, plan, result, escape) {
    const active = new Set();
    if (result)
      result.route.slice(1).forEach((b, i) => {
        const a = result.route[i];
        active.add(map.edges.findIndex(([u, v]) => (u === a && v === b) || (u === b && v === a)));
      });
    const pathColor = result?.feasible ? '#2259e1' : '#b44d24';
    const labels = points.map(([x, y], i) => {
      const start = i === plan.from,
        end = i === plan.to;
      const num = result?.order.findIndex((k) => map.tasks[k].at === i) ?? -1;
      const color = start ? '#114f49' : end ? '#f3863b' : num >= 0 ? '#2259e1' : '#fff';
      const text = start && end ? '往返' : start ? '起' : end ? '终' : num >= 0 ? num + 1 : '';
      const name = escape(map.places[i]);
      const width = Math.min(128, Math.max(54, Array.from(map.places[i]).length * 16 + 18));
      return `<g transform="translate(${x} ${y})" text-anchor="middle">
        <circle cy="2" r="${text ? 18 : 8}" fill="#26435a" opacity=".18"/>
        <circle r="${text ? 17 : 7}" stroke="${text ? 'white' : '#436275'}" stroke-width="${text ? 3 : 2.5}" fill="${color}"/>
        <text y="5.2" font-size="${start && end ? 12 : 15}" fill="${end && !start ? '#47230a' : '#fff'}" font-weight="800">${text}</text>
        <rect x="${-width / 2}" y="21" rx="7" width="${width}" height="26" fill="#fff" stroke="#d5e2da"/>
        <text x="0" y="39.5" fill="#1c3346" font-size="15" font-weight="700">${name}</text>
      </g>`;
    });
    return `<svg viewBox="0 0 620 488" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="校园示意图，${result ? result.route.map((n) => escape(map.places[n])).join('、') : '等待输入时间'}">
      ${background}
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        ${Array.from(active)
          .map(
            (i) =>
              `<path d="${roads[i]}" stroke="#fff" stroke-width="14"/><path d="${roads[i]}" stroke="${pathColor}" stroke-width="10"/><path d="${roads[i]}" stroke="#fff" stroke-width="2.5" stroke-dasharray="3 11"/>`,
          )
          .join('')}
      </g>${labels.join('')}</svg>`;
  }
  window.drawCampus = draw;
})();
