import {
  analyzeTerraceLayout,
  cellCenter,
  evaluateProfileAlongCurve,
  sampleSuitability,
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
  checklist.style.marginBottom = '14px';

  const items: Array<{ label: string; res: { pass: boolean; reason?: string } }> = [
    { label: '1. Бюджет монтажа (B_rem ≥ F)', res: val.budget },
    { label: '2. Точность Пиявского (s_best vs s_true)', res: val.accuracy },
    { label: '3. Среда Картографа и трасса ACO', res: val.environment },
    { label: '4. Эффективность террасы (Отжиг)', res: val.layout },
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

  // Truth Reveal SVG: real curve f(s), keptD_j band, and boreholes
  if (truth && truth.pathCurve.length >= 2) {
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
    svg.style.marginBottom = '14px';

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

    viewport.appendChild(svg);
  }

  // Living Terrace SVG schematic
  if (snap.annealing) {
    const padCell = snap.cells.find((c) => c.id === snap.padCellId);
    const padPos = padCell ? cellCenter(padCell) : { x: 50, y: 50 };
    const padSuit = truth
      ? sampleSuitability(truth.suitabilityGrid, padPos.x, padPos.y)
      : (padCell?.suitability ?? order.g0);
    const breakdown = analyzeTerraceLayout(snap.annealing.bestModules, snap.annealing.inlet, {
      padSuitability: padSuit,
      g0: order.g0,
      acoPathCost: snap.aco?.bestCost ?? 100,
      budgetSavings: Math.max(0, snap.B_rem - order.F),
      bestSoilCost: snap.f_best,
      preheatBonus: snap.upgrades.thermal_preheat,
    });

    const terraceBox = document.createElement('div');
    terraceBox.className = 'panel-box';
    terraceBox.innerHTML = `
      <h3 class="pixel-h3">${val.allPass ? 'ОЖИВШАЯ ТЕРРАСА ПРЕДТЕЧ' : 'ПРОЕКТ ТЕРРАСЫ (ЧЕРТЕЖ)'}</h3>
      <p style="font-size:11px;color:${val.allPass ? 'var(--ok)' : 'var(--muted)'};margin:0 0 10px;">
        ${
          val.allPass
            ? `Водопровод подключён, оранжереи запитаны: итоговая энергия E_best=${snap.annealing.bestEnergy} ≤ ${snap.annealing.targetEnergy}.`
            : `Схема лучшей раскладки (E_best=${snap.annealing.bestEnergy}, цель ≤ ${snap.annealing.targetEnergy}).`
        }
      </p>
    `;
    const terraceSvg = buildTerraceSvg(
      snap.annealing.bestModules,
      snap.annealing.inlet,
      breakdown.links,
      { alive: val.allPass },
    );
    terraceSvg.style.maxWidth = '460px';
    terraceBox.appendChild(terraceSvg);
    viewport.appendChild(terraceBox);
  }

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
