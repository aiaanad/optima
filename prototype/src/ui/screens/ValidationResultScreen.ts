import {
  analyzeTerraceLayout,
  evaluateProfileAlongCurve,
  summarizeRegion,
} from '../../core';
import type { UiSnapshot } from '../../core';
import type { GameStore } from '../../state/store';
import { buildTerraceSvg } from '../components/TerraceSvg';

export function renderValidationResult(
  snap: UiSnapshot,
  store: GameStore,
  viewport: HTMLElement,
  controls: HTMLElement,
): void {
  const order = snap.activeOrder;
  const val = snap.validation;
  const truth = snap.truth;
  if (!order || !val) return;

  const isResult = snap.screen === 'RESULT';
  const checklist = document.createElement('section');
  checklist.className = 'panel-box';
  checklist.style.flexShrink = '0';

  const items: Array<{ label: string; res: { pass: boolean; reason?: string } }> = [
    { label: '1. Бюджет и доплата за грунт', res: val.budget },
    { label: '2. Точность поиска опоры', res: val.accuracy },
    { label: '3. Площадка и русло воды', res: val.environment },
    { label: '4. Остуженная схема террасы', res: val.layout },
  ];

  checklist.innerHTML =
    `<h2 class="pixel-h2">${isResult ? (val.allPass ? 'ТЕРРАСА ОЖИЛА!' : 'ЗАКАЗ ПРОВАЛЕН') : 'ОТЧЁТ ВАЛИДАЦИИ'}</h2>` +
    items
      .map(
        (it) => `
        <div class="stat-row">
          <span class="stat-label">${it.label}</span>
          <span class="stat-val ${it.res.pass ? 'ok-text' : 'danger-text'}">
            ${it.res.pass ? 'ПРОЙДЕНО' : `ОТКАЗ: ${it.res.reason ?? ''}`}
          </span>
        </div>`,
      )
      .join('');
  viewport.appendChild(checklist);

  const grid = document.createElement('div');
  grid.className = 'val-grid';

  // Truth Reveal SVG: real curve f(s), keptD_j band, and boreholes
  if (truth && truth.pathCurve.length >= 2) {
    const leftCol = document.createElement('div');
    leftCol.className = 'val-col';
    const curveTitle = document.createElement('div');
    curveTitle.className = 'pixel-h3';
    curveTitle.style.margin = '0';
    curveTitle.textContent = 'ИСТИННАЯ СТОИМОСТЬ ВДОЛЬ ТРУБЫ';
    leftCol.appendChild(curveTitle);

    const svgNS = 'http://www.w3.org/2000/svg';
    const w = 680;
    const h = 235;
    const padL = 42;
    const padR = 20;
    const padT = 22;
    const padB = 30;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const toX = (s: number) => padL + (s / order.W) * pw;
    const toY = (f: number) => padT + ((90 - f) / 90) * ph;

    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('class', 'svg-stage');

    for (const iv of snap.keptD_j) {
      const rx = toX(iv.x0);
      const rw = Math.max(2, toX(iv.x1) - rx);
      const band = document.createElementNS(svgNS, 'rect');
      band.setAttribute('x', String(rx));
      band.setAttribute('y', String(padT));
      band.setAttribute('width', String(rw));
      band.setAttribute('height', String(ph));
      band.setAttribute('fill', 'rgba(79, 216, 200, 0.11)');
      svg.appendChild(band);
    }

    const pts: string[] = [];
    for (let i = 0; i <= 120; i += 1) {
      const s = (i / 120) * order.W;
      const f = evaluateProfileAlongCurve(truth.pathCurve, truth.costField, s, order.W);
      pts.push(`${toX(s).toFixed(1)},${toY(f).toFixed(1)}`);
    }

    const curve = document.createElementNS(svgNS, 'polyline');
    curve.setAttribute('points', pts.join(' '));
    curve.setAttribute('fill', 'none');
    curve.setAttribute('stroke', '#ffb347');
    curve.setAttribute('stroke-width', '2.5');
    svg.appendChild(curve);

    for (const sTick of [0, 25, 50, 75, 100]) {
      const lbl = document.createElementNS(svgNS, 'text');
      lbl.setAttribute('x', String(toX(sTick)));
      lbl.setAttribute('y', String(padT + ph + 16));
      lbl.setAttribute('text-anchor', 'middle');
      lbl.setAttribute('fill', '#9c8f80');
      lbl.setAttribute('font-size', '9');
      lbl.textContent = `${sTick}м`;
      svg.appendChild(lbl);
    }

    const tDot = document.createElementNS(svgNS, 'circle');
    tDot.setAttribute('cx', String(toX(truth.s_true)));
    tDot.setAttribute('cy', String(toY(truth.f_min)));
    tDot.setAttribute('r', '6');
    tDot.setAttribute('fill', '#4fd8c8');
    svg.appendChild(tDot);

    const tLbl = document.createElementNS(svgNS, 'text');
    tLbl.setAttribute('x', String(Math.min(w - 60, Math.max(padL + 50, toX(truth.s_true)))));
    tLbl.setAttribute('y', String(Math.max(15, toY(truth.f_min) - 10)));
    tLbl.setAttribute('text-anchor', 'middle');
    tLbl.setAttribute('fill', '#4fd8c8');
    tLbl.setAttribute('font-size', '10');
    tLbl.textContent = `s_true=${truth.s_true.toFixed(1)} (f=${truth.f_min.toFixed(1)})`;
    svg.appendChild(tLbl);

    for (const kp of snap.known) {
      const d = document.createElementNS(svgNS, 'circle');
      d.setAttribute('cx', String(toX(kp.s)));
      d.setAttribute('cy', String(toY(kp.f)));
      d.setAttribute('r', Math.abs(kp.s - snap.s_best) < 1e-4 ? '5.5' : '3.5');
      d.setAttribute('fill', Math.abs(kp.s - snap.s_best) < 1e-4 ? '#78e89a' : '#e8ddc4');
      svg.appendChild(d);
    }

    const svgFrame = document.createElement('div');
    svgFrame.className = 'svg-frame';
    svgFrame.appendChild(svg);
    leftCol.appendChild(svgFrame);
    grid.appendChild(leftCol);
  }

  // Living Terrace SVG schematic
  if (snap.annealing) {
    const padCell = snap.cells.find((c) => c.id === snap.padCellId);
    const padSuit =
      truth && padCell
        ? summarizeRegion(truth, padCell.x0, padCell.x1, padCell.y0, padCell.y1).minG
        : (padCell?.suitability ?? order.g0);
    const surcharge = snap.aco?.pipeSurcharge ?? 0;
    const breakdown = analyzeTerraceLayout(snap.annealing.modules, snap.annealing.inlet, {
      padSuitability: padSuit,
      g0: order.g0,
      acoPathCost: snap.aco?.bestCost ?? 100,
      budgetSavings: Math.max(0, snap.B_rem - surcharge - order.F),
      bestSoilCost: snap.f_best,
      preheatBonus: snap.upgrades.thermal_preheat,
    });

    const rightCol = document.createElement('div');
    rightCol.className = 'val-col';
    const terTitle = document.createElement('div');
    terTitle.className = 'pixel-h3';
    terTitle.style.margin = '0';
    terTitle.style.color = val.allPass ? 'var(--ok)' : 'var(--muted)';
    terTitle.textContent = val.allPass
      ? `ОЖИВШАЯ ТЕРРАСА (${snap.annealing.currentEnergy}/${snap.annealing.targetEnergy})`
      : `ПРОЕКТ ТЕРРАСЫ (${snap.annealing.currentEnergy}/${snap.annealing.targetEnergy}, T=${snap.annealing.temperature}°)`;
    rightCol.appendChild(terTitle);

    const terraceSvg = buildTerraceSvg(
      snap.annealing.modules,
      snap.annealing.inlet,
      breakdown.links,
      { alive: val.allPass },
    );
    const terraceFrame = document.createElement('div');
    terraceFrame.className = 'svg-frame';
    terraceFrame.appendChild(terraceSvg);
    rightCol.appendChild(terraceFrame);
    grid.appendChild(rightCol);
  }

  viewport.appendChild(grid);

  // Controls pane
  if (!isResult) {
    if (!val.allPass && snap.upgrades.validation_retry && !snap.retryUsed) {
      const retryGeo = document.createElement('button');
      retryGeo.className = 'btn btn-teal';
      retryGeo.textContent = 'ПОВТОРИТЬ ГЕОЛОГА (АПГРЕЙД)';
      retryGeo.addEventListener('click', () => store.retryFromValidation('GEOLOGIST'));

      const retryAnn = document.createElement('button');
      retryAnn.className = 'btn btn-teal';
      retryAnn.textContent = 'ПОВТОРИТЬ ОТЖИГ (АПГРЕЙД)';
      retryAnn.addEventListener('click', () => store.retryFromValidation('ANNEALING'));
      controls.append(retryGeo, retryAnn);
    }

    const commitBtn = document.createElement('button');
    commitBtn.className = val.allPass ? 'btn btn-primary' : 'btn btn-danger';
    commitBtn.textContent = val.allPass ? 'ПРИНЯТЬ НАГРАДУ →' : 'ЗАФИКСИРОВАТЬ ПРОВАЛ →';
    commitBtn.addEventListener('click', () => store.confirmValidationResult());
    controls.appendChild(commitBtn);
  } else {
    const summary = document.createElement('div');
    summary.className = 'panel-box';
    summary.innerHTML = `
      <h3 class="pixel-h3">ФИНАНСОВЫЙ ИТОГ</h3>
      <div class="stat-row"><span class="stat-label">Кредиты</span><span class="stat-val ${snap.lastReward >= 0 ? 'ok-text' : 'danger-text'}">${snap.lastReward >= 0 ? `+${snap.lastReward}` : snap.lastReward} кр.</span></div>
      <div class="stat-row"><span class="stat-label">Обучение ОПТИМЫ</span><span class="stat-val">+${snap.lastXpGain} XP</span></div>
      <div class="stat-row"><span class="stat-label">Текущая версия</span><span class="stat-val">${snap.optimaVersion}</span></div>
    `;
    controls.appendChild(summary);

    const backBtn = document.createElement('button');
    backBtn.className = 'btn btn-primary';
    backBtn.textContent = 'ВЕРНУТЬСЯ В МАСТЕРСКУЮ →';
    backBtn.addEventListener('click', () => store.finishResultToWorkshop());
    controls.appendChild(backBtn);
  }
}
