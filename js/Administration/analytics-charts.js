window.SWBOT = window.SWBOT || {};

(function () {
  const { cls, esc } = SWBOT.ui;
  const { t, number } = SWBOT.i18n;
  SWBOT.admin = SWBOT.admin || {};
  const palette = ['#1d54ab', '#087b74', '#7053a1', '#a45613', '#ab3851'];
  const ink = '#183451';
  const grid = '#d4e0ed';
  const width = 460;

  function ticks(maximum) {
    const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, maximum / 4)));
    const step = Math.ceil(maximum / (4 * magnitude)) * magnitude;
    const values = Array.from({ length: Math.ceil(maximum / step) + 1 }, (_, index) => index * step);
    return { values, limit: values.at(-1) };
  }

  const pointTitle = (label, series, value) => `<title>${esc(label)} · ${esc(series.label)} · ${esc(number(value))}</title>`;
  const colorFor = (series, index) => series.color || palette[index % palette.length];
  function shortLabel(value) {
    const characters = Array.from(value);
    return characters.length > 21 ? characters.slice(0, 20).join('') + '…' : value;
  }

  function plot({ type, labels, axisLabels = labels, positions, series }) {
    const stacked = type === 'stacked';
    const horizontal = type === 'horizontal' || stacked;
    const line = type === 'line';
    const rtl = ['he', 'ar'].includes(SWBOT.i18n.lang?.());
    const text = (x, y, label, anchor = 'middle') => {
      const alignment = rtl ? { start: 'end', end: 'start' }[anchor] || anchor : anchor;
      return `<text x="${x}" y="${y}" text-anchor="${alignment}" direction="${rtl ? 'rtl' : 'ltr'}">${esc(label)}</text>`;
    };
    const height = horizontal ? 48 + labels.length * 32 : 221;
    const left = horizontal ? (rtl ? 25 : 157) : 44;
    const right = horizontal && rtl ? width - 157 : width - 25;
    const top = 19;
    const bottom = height - 35;
    const maxima = stacked ? labels.map((_, index) => series.reduce((total, entry) => total + entry.values[index], 0))
      : series.flatMap(({ values }) => values);
    const { values, limit } = ticks(maxima.reduce((maximum, value) => Math.max(maximum, value), 1));
    const across = (ratio) => rtl ? right - ratio * (right - left) : left + ratio * (right - left);
    const up = (value) => bottom - value / limit * (bottom - top);
    const band = (right - left) / labels.length;
    const x = (index) => across(line && positions ? positions[index] : (index + .5) / labels.length);
    const marks = [];
    const axes = [];
    const step = Math.ceil(labels.length / 5);
    for (const value of values) {
      if (horizontal) {
        const position = across(value / limit);
        axes.push(`<path fill="none" stroke="${grid}" d="M${position} ${top}V${bottom + 13}" />`, text(position, height - 6, number(value)));
      } else {
        const position = up(value);
        axes.push(`<path fill="none" stroke="${grid}" d="M${left} ${position}H${right}" />`, text(rtl ? right + 5 : left - 5, position + 4, number(value), rtl ? 'start' : 'end'));
      }
    }
    axisLabels.forEach((label, index) => {
      if (horizontal) {
        axes.push(text(rtl ? right + 8 : left - 8, top + index * 32 + 13, shortLabel(label), rtl ? 'start' : 'end'));
      } else if (index % step === 0 || index === labels.length - 1 && index % step >= step / 2) {
        axes.push(text(x(index), bottom + 23, shortLabel(label)));
      }
    });
    series.forEach((entry, group) => {
      const color = colorFor(entry, group);
      if (line) {
        marks.push(`<polyline fill="none" stroke="${color}" stroke-width="2.5" ${group ? 'stroke-dasharray="5 3"' : ''} points="${entry.values.map((value, index) => `${x(index)},${up(value)}`).join(' ')}" />`);
      }
      entry.values.forEach((value, index) => {
        const title = pointTitle(labels[index], entry, value);
        if (line) {
          marks.push(`<circle cx="${x(index)}" cy="${up(value)}" r="${group ? 3 : 5}" fill="${color}" stroke="white" stroke-width="1">${title}</circle>`);
        } else if (horizontal) {
          const length = value / limit * (right - left);
          const thickness = stacked ? 18 : Math.min(19, 23 / series.length);
          const preceding = stacked ? series.slice(0, group).reduce((total, prior) => total + prior.values[index], 0) : 0;
          const start = across(preceding / limit);
          const y = top + index * 32 + (stacked ? 0 : group * thickness);
          marks.push(`<rect x="${rtl ? start - length : start}" y="${y}" width="${length}" height="${thickness - 1}" rx="${stacked ? 0 : 2}" fill="${color}">${title}</rect>`);
        } else {
          const bar = Math.min(40, band * .68 / series.length);
          const position = x(index) + (group - series.length / 2) * bar;
          marks.push(`<rect x="${position}" y="${up(value)}" width="${bar - 2}" height="${bottom - up(value)}" rx="3" fill="${color}">${title}</rect>`);
        }
      });
    });
    return `<svg class="analytics-plot" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" aria-hidden="true">
      <g fill="${ink}" stroke="none" font-family="system-ui, sans-serif" font-size="13">${axes.join('')}</g>
      <g>${marks.join('')}</g>
    </svg>`;
  }

  function render({ id, title, type = 'horizontal', labels, series, description = '', detail = [], axisLabels, positions, exportable = true }) {
    const hasValues = series.some(({ values }) => values.some((value) => value > 0));
    return `<figure class="analytics-chart ${cls.card}" data-chart="${esc(id)}">
      <figcaption><h3 class="${cls.h2}">${esc(title)}</h3>
        ${description ? `<p class="${cls.muted}">${esc(description)}</p>` : ''}
      </figcaption>
      ${hasValues ? `<ul class="analytics-legend">${series.map((entry, index) =>
        `<li><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><rect width="12" height="12" rx="2" fill="${colorFor(entry, index)}" /></svg>${esc(entry.label)}</li>`).join('')}</ul>
      ${plot({ type, labels, axisLabels, positions, series })}
      <details class="analytics-values">
        <summary>${esc(t('admin.activity.chartValues'))}</summary>
        <div class="analytics-table"><table aria-label="${esc(title)}">
          <thead><tr><th scope="col">${esc(t('admin.metric'))}</th>${series.map((entry) => `<th scope="col">${esc(entry.label)}</th>`).join('')}${detail.length ? `<th scope="col">${esc(t('admin.activity.chartDetails'))}</th>` : ''}</tr></thead>
          <tbody>${labels.map((label, index) => `<tr><th scope="row">${esc(label)}</th>${series.map(({ values }) => `<td><bdi>${esc(number(values[index]))}</bdi></td>`).join('')}${detail.length ? `<td>${esc(detail[index] || '')}</td>` : ''}</tr>`).join('')}</tbody>
        </table></div>
      </details>
      ${exportable ? `<button type="button" class="analytics-save ${cls.btnGhost}">${esc(t('admin.activity.downloadChart'))}</button><span class="analytics-export-status ${cls.muted}" role="status"></span>` : ''}
      ` : `<p class="analytics-empty ${cls.muted}">${esc(t('admin.activity.emptyChart'))}</p>`}
    </figure>`;
  }

  async function saveChart(button) {
    const chart = button.closest('figure');
    const svg = chart.querySelector('.analytics-plot');
    const source = new XMLSerializer().serializeToString(svg);
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
    const legend = [...chart.querySelectorAll('.analytics-legend li')].map((entry) =>
      [entry.textContent, entry.querySelector('rect').getAttribute('fill')]);
    const canvas = document.createElement('canvas');
    const pad = 30;
    const { height } = svg.viewBox.baseVal;
    canvas.width = width * 2 + pad * 2;
    canvas.height = height * 2 + legend.length * 25 + 95;
    const ctx = canvas.getContext('2d');
    const rtl = document.documentElement.dir === 'rtl';
    button.disabled = true;
    const status = chart.querySelector('.analytics-export-status');
    status.textContent = '';
    try {
      await image.decode();
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.fillStyle = ink;
      ctx.font = 'bold 26px system-ui';
      const edge = rtl ? canvas.width - pad : pad;
      ctx.fillText(chart.querySelector('h3').textContent, edge, 36, canvas.width - pad * 2);
      ctx.font = '18px system-ui';
      legend.forEach(([label, color], index) => {
        const y = 58 + index * 25;
        ctx.fillStyle = color;
        ctx.fillRect(rtl ? edge - 14 : edge, y, 14, 14);
        ctx.fillStyle = ink;
        ctx.fillText(label, edge + (rtl ? -23 : 23), y + 13, canvas.width - pad * 2 - 23);
      });
      ctx.drawImage(image, pad, 70 + legend.length * 25, width * 2, height * 2);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve));
      if (!blob) throw new Error('Chart export failed');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sw-bot-${chart.dataset.chart}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      status.textContent = t('admin.activity.chartExportError');
    } finally {
      button.disabled = false;
    }
  }

  window.document?.addEventListener?.('click', (event) => {
    const button = event.target.closest?.('.analytics-save');
    if (button && SWBOT.user.Auth.currentUser()?.role === 'admin') saveChart(button);
  });
  SWBOT.admin.AnalyticsCharts = { render };
})();
