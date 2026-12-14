/* ============================================================
   POMBO ESTUDIO — app.js
   Usa MASTER_DATA, GLOBAL_DATA, PLANNING_DATA, META
   ============================================================ */

/* ── localStorage ─────────────────────────────────────────── */
const S = {
  key:    (pid, f)    => `pombo_${pid}_${f}`,
  get:    (pid, f, d='') => { try { return localStorage.getItem(S.key(pid,f)) ?? d; } catch { return d; } },
  set:    (pid, f, v) => { try { localStorage.setItem(S.key(pid,f), v); } catch {} },
  toggle: (pid, f)    => { const v = S.get(pid,f,'0')==='1'?'0':'1'; S.set(pid,f,v); return v==='1'; }
};

/* ── Índices ──────────────────────────────────────────────── */
let _gIdx = null, _pIdx = null;

function buildIndexes() {
  _gIdx = {}; (GLOBAL_DATA||[]).forEach(g => { _gIdx[g.id] = g; });
  _pIdx = {}; ((PLANNING_DATA||{}).proyectos||[]).forEach(p => { _pIdx[p.id] = p; });
}

const globalOf = id => _gIdx?.[id] || null;
const planOf   = id => _pIdx?.[id] || null;

function enrich(p) {
  return { ...p, _g: globalOf(p.id), _p: planOf(p.id) };
}

/* ── Semanas ──────────────────────────────────────────────── */
// META.hoy_semana es el label string de la semana actual (p.ej. "5 OCT")
const hoySemana = () => META?.hoy_semana || '';
const VENTANA   = 6; // semanas hacia adelante en la tarjeta

function semanaWindow() {
  const sems = PLANNING_DATA?.semanas || [];
  const i    = sems.indexOf(hoySemana());
  if (i < 0) return sems.slice(0, VENTANA);
  return sems.slice(i, i + VENTANA);
}

/* ── Personas ─────────────────────────────────────────────── */
// Javier, Alejandra y Alicia no aparecen en las pestañas del equipo
const EXCLUIR_PERSONAS = ['Alicia', 'Javier', 'Alejandra', 'Javi', 'alicia'];

function getPersonas() {
  const s = new Set();
  (MASTER_DATA||[]).forEach(p => (p.equipo||[]).forEach(n => {
    if (n && typeof n === 'string' && n.trim() && !/^\d+$/.test(n.trim())
        && !EXCLUIR_PERSONAS.includes(n.trim())) {
      s.add(n.trim());
    }
  }));
  return [...s].sort();
}

/* ── Nivel de atención ────────────────────────────────────── */
function atLevel(proj) {
  const a = (proj._g?.atencion || proj.atencion || '').toUpperCase();
  if (a.includes('MÁXIMA') || a.includes('MAXIMA')) return 0;
  if (a.includes('ALTA'))                            return 1;
  if (a.includes('SEGUIMIENTO'))                     return 2;
  return 3;
}

/* ── Helpers estilo ──────────────────────────────────────── */
function deptTag(dpto) {
  const d = (dpto||'').toUpperCase();
  if (d.includes('VIVIENDA'))    return ['tag-viv',  'VIVIENDA'];
  if (d.includes('RESTAURANTE')) return ['tag-rest', 'REST'];
  if (d.includes('HOTEL'))       return ['tag-hot',  'HOTEL'];
  return ['tag-out', dpto||'—'];
}

function riskTag(nivel) {
  const n = (nivel||'').toUpperCase();
  if (n.includes('MÁXIMA')||n.includes('MAXIMA')) return ['tag-crit','● ALERTA'];
  if (n.includes('ALTA'))                          return ['tag-alto','● ATENCIÓN'];
  if (n.includes('SEGUIMIENTO'))                   return ['tag-med', '● INFO'];
  if (n.includes('ESTABLE'))                       return ['tag-baj', '● OK'];
  return ['tag-out','—'];
}

function tagHtml(cls, txt) {
  return `<span class="tag ${cls}">${txt}</span>`;
}

/* ── Helpers texto ───────────────────────────────────────── */
function abrev(txt) {
  if (!txt) return '';
  const t = txt.toUpperCase();
  if (t.includes('ANTEPR'))  return 'APY';
  if (t.includes('PROY'))    return 'PRY';
  if (t.includes('VALORAC')) return 'VAL';
  if (t.includes('OBRA'))    return 'OBR';
  if (t.includes('MONTAJ'))  return 'MNT';
  if (t.includes('ENTREGA')) return 'ENT';
  if (t.includes('RENDER'))  return 'RND';
  if (t.includes('VISITA'))  return 'VIS';
  if (t.includes('PEDIDO'))  return 'PED';
  if (t.includes('REMATE'))  return 'REM';
  if (t.includes('PARAD') || t.includes('ESPERA') || t.includes('STANDBY')) return '···';
  return txt.slice(0,3).toUpperCase();
}

// Colores coherentes con PLANNING_POMBO
function faseColor(txt) {
  const t = (txt||'').toUpperCase();
  if (t.includes('ANTEPR'))  return 'ph1';
  if (t.includes('PROY') || t.includes('DISEÑO') || t.includes('VALORAC')) return 'ph1';
  if (t.includes('OBRA'))    return 'ph2';
  if (t.includes('MONTAJ'))  return 'ph3';
  if (t.includes('ENTREGA')) return 'ph4';
  if (t.includes('RENDER'))  return 'ph5';
  if (t.includes('VISITA'))  return 'ph6';
  if (t.includes('PEDIDO') || t.includes('REMATE')) return 'ph7';
  if (t.includes('PARAD') || t.includes('ESPERA') || t.includes('STANDBY')) return 'ph9';
  return 'ph1';
}

function row2(k, v) {
  if (!v || v === '—' || v === 'None') return '';
  return `<tr>
    <td style="color:var(--ink3);font-size:10px;letter-spacing:.08em;text-transform:uppercase;
               padding:4px 0;width:130px;vertical-align:top;">${k}</td>
    <td style="padding:4px 0;font-size:12.5px;">${v}</td>
  </tr>`;
}

function row2Always(k, v) {
  return `<tr>
    <td style="color:var(--ink3);font-size:10px;letter-spacing:.08em;text-transform:uppercase;
               padding:4px 0;width:130px;vertical-align:top;">${k}</td>
    <td style="padding:4px 0;font-size:12.5px;color:${(!v||v==='—')?'var(--ink3)':'inherit'};">${v||'Sin fecha registrada'}</td>
  </tr>`;
}

/* ── Activity helpers ────────────────────────────────────── */
function projHasActivityThisWeek(proj) {
  const hoy = hoySemana();
  return (proj._p?.timeline||[]).some(t => t.semana === hoy);
}

function projHasActivityInWindow(proj, startOffset, endOffset) {
  const allSems = PLANNING_DATA?.semanas || [];
  const hoyIdx  = allSems.indexOf(hoySemana());
  if (hoyIdx < 0) return false;
  const win = allSems.slice(hoyIdx + startOffset, hoyIdx + endOffset + 1);
  return (proj._p?.timeline||[]).some(t => win.includes(t.semana));
}

/* ── Gantt tarjeta (ventana operativa compacta) ──────────── */
function ganttGeneral(proj) {
  const ventana  = semanaWindow();
  const allSems  = PLANNING_DATA?.semanas || [];
  const hoy      = hoySemana();
  if (!ventana.length) return '';

  // Determinar si el proyecto está oficialmente parado
  const estadoRaw = (proj.estado || proj._g?.fase_real || proj.fase || '').toUpperCase();
  const isParado  = /PARAD|ESPERA|STANDBY|STOP|HOLD/.test(estadoRaw);

  // Rango activo en TODO el planning (no solo en la ventana)
  const timeline   = proj._p?.timeline || [];
  const activeSems = new Set(timeline.filter(t => t.actividades?.length).map(t => t.semana));
  let firstActive  = null, lastActive = null;
  allSems.forEach(sem => {
    if (activeSems.has(sem)) {
      if (!firstActive) firstActive = sem;
      lastActive = sem;
    }
  });
  // Si el proyecto no está parado, extender lastActive hasta hoy (inclusive)
  if (!isParado && lastActive) {
    const lastIdx = allSems.indexOf(lastActive);
    const hoyIdx  = allSems.indexOf(hoy);
    if (hoyIdx > lastIdx) lastActive = hoy;
  }
  const firstIdxAll = firstActive ? allSems.indexOf(firstActive) : -1;
  const lastIdxAll  = lastActive  ? allSems.indexOf(lastActive)  : -1;

  let weeksHtml = '<div class="gantt-weeks">';
  ventana.forEach(sem => {
    const isHoy = sem === hoy;
    weeksHtml += `<div class="gantt-week${isHoy?' gantt-week-hoy':''}" style="font-size:9px;">${sem}</div>`;
  });
  weeksHtml += '</div>';

  // Construir mapa semana→fase para forward-fill dentro de app.js
  // (el forward-fill entre semanas con registros ya viene de generate_app.py;
  //  aquí solo cubrimos la extensión desde lastActive hasta hoy)
  const textoMap = {};
  let lastKnownTexto = '';
  allSems.forEach(sem => {
    const entry = timeline.find(t => t.semana === sem);
    const t = entry?.actividades?.[0]?.texto || '';
    if (t) lastKnownTexto = t;
    textoMap[sem] = t;
  });

  let cellsHtml = '<div class="gantt-grid">';
  ventana.forEach(sem => {
    const semIdx = allSems.indexOf(sem);
    const inRange = firstIdxAll >= 0 && lastIdxAll >= 0
                    && semIdx >= firstIdxAll && semIdx <= lastIdxAll;
    const registrado = textoMap[sem] || '';
    // Para semanas vacías dentro del rango activo (incluida la extensión a hoy):
    // usar la última fase conocida del proyecto (forward-fill), no ph-pending
    let texto = registrado;
    let isFilled = false;
    if (!texto && !isParado && inRange) {
      // Encontrar la última fase registrada hasta esta semana
      let fill = '';
      for (let i = firstIdxAll; i <= semIdx; i++) {
        const s = allSems[i];
        if (textoMap[s]) fill = textoMap[s];
      }
      if (fill) { texto = fill; isFilled = true; }
    }
    const ph  = texto ? faseColor(texto) : '';
    const isParadaCell = !registrado && isParado && inRange;
    const cls = `gantt-cell${ph?' '+ph+' filled':''}${isFilled?' ph-continuidad':''}${isParadaCell?' ph9 filled':''}${sem===hoy?' gantt-cell-hoy':''}`;
    const title = `${sem}${registrado?': '+registrado:isFilled?': '+texto+' (continuidad de fase)':isParadaCell?' (proyecto parado)':''}`;
    const label = registrado ? abrev(registrado) : isParadaCell ? '···' : isFilled ? abrev(texto) : '';
    cellsHtml += `<div class="${cls}" title="${title}">${label?`<span class="gantt-label">${label}</span>`:''}</div>`;
  });
  cellsHtml += '</div>';

  return `<div class="gantt" style="overflow-x:auto;">${weeksHtml}${cellsHtml}</div>`;
}

/* ── Gantt completo (en el modal) ────────────────────────── */

/* Parsea etiquetas de fecha del Master como "30 oct'26", "Dic'26", "Ene'27", "TBD", "—"
   Devuelve un Date o null. */
function _parseFechaProyecto(str) {
  if (!str || str === '—' || str.toLowerCase() === 'tbd') return null;
  const MESES = {ene:0,feb:1,mar:2,abr:3,may:4,jun:5,jul:6,ago:7,sep:8,oct:9,nov:10,dic:11};
  // "30 oct'26" → día 30, oct, 2026
  let m = str.match(/(\d{1,2})\s+([a-záéíóú]{3})'(\d{2})/i);
  if (m) {
    const mes = MESES[m[2].toLowerCase()];
    if (mes !== undefined) return new Date(2000 + parseInt(m[3]), mes, parseInt(m[1]));
  }
  // "Dic'26" → día 1, dic, 2026
  m = str.match(/([a-záéíóú]{3})'(\d{2})/i);
  if (m) {
    const mes = MESES[m[1].toLowerCase()];
    if (mes !== undefined) return new Date(2000 + parseInt(m[2]), mes, 1);
  }
  return null;
}

/* Parsea un label de semana como "5 OCT", "28 DIC", "3 ENE" → Date (lunes de esa semana, año actual/siguiente) */
function _parseSemLabel(label) {
  const MESES = {ene:0,feb:1,mar:2,abr:3,may:4,jun:5,jul:6,ago:7,sep:8,oct:9,nov:10,dic:11};
  const m = label.match(/(\d{1,2})\s+([a-záéíóú]{2,3})/i);
  if (!m) return null;
  const mes = MESES[m[2].toLowerCase()];
  if (mes === undefined) return null;
  const hoyYear = new Date().getFullYear();
  // Si el mes ya pasó respecto a hoy, probablemente es el año siguiente
  const d1 = new Date(hoyYear, mes, parseInt(m[1]));
  const d2 = new Date(hoyYear + 1, mes, parseInt(m[1]));
  // Usar el año más cercano a la fecha actual que sea >= 3 meses antes de hoy
  const refDate = new Date(); refDate.setMonth(refDate.getMonth() - 3);
  return d1 >= refDate ? d1 : d2;
}

/* Genera labels de semanas adicionales a partir de la última semana conocida hasta targetDate */
function _extraWeekLabels(lastLabel, targetDate) {
  const MNAMES = ['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
  let cur = _parseSemLabel(lastLabel);
  if (!cur) return [];
  const extra = [];
  cur = new Date(cur.getTime() + 7 * 24 * 3600 * 1000); // siguiente semana
  let safety = 0;
  while (cur <= targetDate && safety < 52) {
    extra.push(`${cur.getDate()} ${MNAMES[cur.getMonth()]}`);
    cur = new Date(cur.getTime() + 7 * 24 * 3600 * 1000);
    safety++;
  }
  return extra;
}

function ganttCompleto(proj) {
  const baseSems = PLANNING_DATA?.semanas || [];
  const hoy      = hoySemana();
  if (!baseSems.length) return '<p style="color:var(--ink3);font-size:12px;">Sin datos de planning.</p>';

  // Calcular horizonte: max(fin_obra, montaje) del proyecto
  const dFinObra  = _parseFechaProyecto(proj.fin_obra  || '');
  const dMontaje  = _parseFechaProyecto(proj.montaje   || '');
  let targetDate = null;
  if (dFinObra && dMontaje) targetDate = dFinObra > dMontaje ? dFinObra : dMontaje;
  else targetDate = dFinObra || dMontaje;

  // Último label del planning base
  const lastBaseSem = baseSems[baseSems.length - 1];
  const dLastBase   = _parseSemLabel(lastBaseSem);

  // Añadir semanas sintéticas si targetDate supera el último label base
  // Añadimos un margen de +6 días para incluir la semana que contiene targetDate
  let sems = [...baseSems];
  if (targetDate && dLastBase) {
    const targetPlusPadding = new Date(targetDate.getTime() + 6 * 24 * 3600 * 1000);
    if (targetPlusPadding > dLastBase) {
      const extra = _extraWeekLabels(lastBaseSem, targetPlusPadding);
      sems = [...sems, ...extra];
    }
  }

  const N    = sems.length;
  const colW = `repeat(${N},minmax(28px,1fr))`;
  const minW = `${N * 30}px`; // para forzar scroll horizontal

  let weeksHtml = `<div style="display:grid;grid-template-columns:${colW};gap:1px;margin-bottom:2px;min-width:${minW};">`;
  sems.forEach(sem => {
    const isHoy = sem === hoy;
    const isSynt = !baseSems.includes(sem); // semana sintética (fuera del planning)
    weeksHtml += `<div style="font-size:8.5px;font-weight:${isHoy?700:500};letter-spacing:.02em;
      text-align:center;padding:3px 1px;
      color:${isHoy?'var(--burg)':isSynt?'var(--ink3)':'var(--ink3)'};
      opacity:${isSynt?0.55:1};
      border-bottom:${isHoy?'2px solid var(--burg)':'1px solid transparent'};">${sem}</div>`;
  });
  weeksHtml += '</div>';

  // Determinar si el proyecto está oficialmente parado
  const estadoRaw = (proj.estado || proj._g?.fase_real || proj.fase || '').toUpperCase();
  const isParado  = /PARAD|ESPERA|STANDBY|STOP|HOLD/.test(estadoRaw);

  // Determinar rango activo del proyecto: primera y última semana con actividad registrada
  const timeline   = proj._p?.timeline || [];
  const activeSems = new Set(timeline.filter(t => t.actividades?.length).map(t => t.semana));
  let firstActive  = null, lastActive = null;
  sems.forEach(sem => {
    if (activeSems.has(sem)) {
      if (!firstActive) firstActive = sem;
      lastActive = sem;
    }
  });
  // Si no está parado, extender lastActive hasta hoy (la semana actual también es "activa")
  if (!isParado && lastActive) {
    const lastIdx_ = sems.indexOf(lastActive);
    const hoyIdx_  = sems.indexOf(hoy);
    if (hoyIdx_ >= 0 && hoyIdx_ > lastIdx_) lastActive = hoy;
  }
  const firstIdx = firstActive ? sems.indexOf(firstActive) : -1;
  const lastIdx  = lastActive  ? sems.indexOf(lastActive)  : -1;

  // Mapa semana→fase para forward-fill: celdas vacías heredan la última fase conocida
  const textoMapC = {};
  sems.forEach(sem => {
    const entry = timeline.find(t => t.semana === sem);
    textoMapC[sem] = entry?.actividades?.[0]?.texto || '';
  });

  let cellsHtml = `<div style="display:grid;grid-template-columns:${colW};gap:1px;min-width:${minW};">`;
  sems.forEach((sem, i) => {
    const registrado = textoMapC[sem] || '';
    const isSynt     = !baseSems.includes(sem);
    const inActiveRange = firstIdx >= 0 && lastIdx >= 0 && i >= firstIdx && i <= lastIdx;
    // Forward-fill: semana vacía en rango activo hereda última fase conocida
    let texto = registrado;
    let isFilled = false;
    if (!texto && !isParado && inActiveRange) {
      let fill = '';
      for (let k = firstIdx; k <= i; k++) {
        if (textoMapC[sems[k]]) fill = textoMapC[sems[k]];
      }
      if (fill) { texto = fill; isFilled = true; }
    }
    const ph           = texto ? faseColor(texto) : '';
    const isParadaCell = !registrado && isParado && inActiveRange;
    const clsParts     = ['gantt-cell'];
    if (ph)           clsParts.push(ph, 'filled');
    if (isFilled)     clsParts.push('ph-continuidad');
    if (isParadaCell) clsParts.push('ph9', 'filled');
    if (sem === hoy)  clsParts.push('gantt-cell-hoy');
    const cls     = clsParts.join(' ');
    const bgStyle = isSynt && !texto && !isParadaCell ? 'background:rgba(0,0,0,.02);' : '';
    const titleTxt = registrado    ? `: ${registrado}`
                   : isFilled      ? `: ${texto} (continuidad de fase)`
                   : isParadaCell  ? ' (proyecto parado)'
                   : '';
    const labelTxt = registrado || isFilled ? abrev(texto) : isParadaCell ? '···' : '';
    cellsHtml += `<div class="${cls}" title="${sem}${titleTxt}"
      style="height:30px;display:flex;align-items:center;justify-content:center;border-radius:3px;${bgStyle}">
      ${labelTxt ? `<span class="gantt-label" style="font-size:8.5px;font-weight:600;">${labelTxt}</span>` : ''}
    </div>`;
  });
  cellsHtml += '</div>';

  const note = targetDate && sems.length > baseSems.length
    ? `<div style="font-size:9px;color:var(--ink3);margin-top:6px;opacity:.7;">
        * Semanas extendidas hasta ${targetDate.toLocaleDateString('es-ES',{month:'short',year:'numeric'})}
        (${dFinObra&&dMontaje?'max(fin obra, montaje)':dFinObra?'fin de obra previsto':'montaje previsto'})
       </div>`
    : '';

  return `<div style="overflow-x:auto;padding-bottom:4px;">${weeksHtml}${cellsHtml}${note}</div>`;
}

function _planningLegend() {
  const items = [
    ['ph1','Proyecto/Diseño'],['ph2','Obra'],['ph3','Montaje'],['ph4','Entrega'],
    ['ph5','Renders'],['ph6','Visita'],['ph7','Pedidos/Remates'],['ph9','Parada'],
    ['ph-continuidad ph1','Continuidad de fase'],['ph-pending','Sin planificación definida'],
  ];
  return `<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--line);">
    ${items.map(([cls,lbl]) =>
      `<div style="display:flex;align-items:center;gap:5px;">
         <div class="gantt-cell ${cls} filled" style="width:16px;height:12px;border-radius:2px;"></div>
         <span style="font-size:9.5px;color:var(--ink3);">${lbl}</span>
       </div>`
    ).join('')}
  </div>`;
}

/* ── Tarjeta de proyecto ─────────────────────────────────── */
function projCard(proj, opts={}) {
  const g    = proj._g;
  const [dCls, dTxt] = deptTag(proj.dpto);
  const [rCls, rTxt] = riskTag(g?.atencion || proj.atencion);
  const hito  = g?.proximo_hito || proj.hito || '';
  const fecha = g?.fecha_hito   || proj.fecha || '';
  const bloq  = g?.bloqueador   || proj.bloqueador || '';
  const equipo = (proj.equipo||[]).filter(e => e && e.length > 1).join(' · ');

  const hitoHtml = hito && hito !== '—'
    ? `<div class="hito-row"><span class="hito-text">${hito}</span>${fecha&&fecha!=='—'?`<span class="hito-date">${fecha}</span>`:''}</div>`
    : '';
  const bloqHtml = bloq && bloq !== '—'
    ? `<div style="font-size:11.5px;color:var(--crit);margin:4px 0 2px;">⚠ ${bloq}</div>`
    : '';
  const equipoHtml = equipo
    ? `<div style="font-size:11px;color:var(--ink3);margin-top:5px;">${equipo}</div>`
    : '';
  const hasTimeline = (proj._p?.timeline?.length || 0) > 0;
  const ganttHtml = (opts.gantt !== false && hasTimeline) ? ganttGeneral(proj) : '';

  return `<div class="proj-card" data-id="${proj.id}">
    <div class="proj-top">
      <div style="flex:1;min-width:0;">
        <div class="proj-tags" style="margin-bottom:5px;">
          ${tagHtml(dCls,dTxt)} ${tagHtml(rCls,rTxt)}
          ${proj.fase&&proj.fase!=='—'?`<span class="tag tag-out" style="font-size:10px;">${proj.fase}</span>`:''}
        </div>
        <div class="proj-name" style="cursor:pointer;" data-open="${proj.id}">${proj.nombre}</div>
      </div>
      <button class="btn-ver" data-open="${proj.id}">
        VER PROYECTO →
      </button>
    </div>
    ${hitoHtml}${bloqHtml}${equipoHtml}
    ${ganttHtml}
  </div>`;
}

/* ── Modal unificado: ficha completa + planning ──────────── */
let _modalId = null;

function openModal(id) {
  const raw = (MASTER_DATA||[]).find(p => p.id === id);
  if (!raw) return;
  _modalId = id;
  const proj = enrich(raw);
  const g    = proj._g;

  const equipoHtml = (proj.equipo||[]).filter(e => e && e.length > 1)
    .map(e => `<span class="tag tag-out">${e}</span>`).join(' ');

  // Sección DECO
  const decoItems = [
    ['Deco cerrada',     proj.deco_cerrada],
    ['Ppto. aceptado',   proj.presupuesto_deco_aceptado],
    ['Pedidos',          proj.pedidos_confirmados],
  ].filter(([,v]) => v && v !== '—' && v !== 'None');

  const decoHtml = decoItems.length ? `
    <div class="modal-section">
      <div class="modal-section-label" style="color:var(--viv-dk,#5a7a3a);">
        ▸ DECO
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${decoItems.map(([k,v]) =>
          `<span class="tag ${v==='SÍ'||v==='Sí'?'tag-baj':'tag-out'}">${k}: ${v}</span>`
        ).join('')}
      </div>
    </div>` : '';

  // Sección FECHAS
  const fechasHtml = `
    <div class="modal-section">
      <div class="modal-section-label">▸ FECHAS IMPORTANTES</div>
      <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
        ${row2Always('Fin de obra previsto', proj.fin_obra)}
        ${row2Always('Montaje previsto',     proj.montaje)}
        ${row2Always('Fin oficial',          proj.entrega || proj.fin_oficial)}
        ${row2Always('Próximo hito',         g?.proximo_hito || proj.hito)}
        ${row2Always('Fecha del hito',       g?.fecha_hito || proj.fecha)}
      </table>
    </div>`;

  const html = `
    <div class="modal-bg" id="modal-bg">
      <div class="modal modal-ficha">

        <div class="modal-head">
          <div style="flex:1;min-width:0;">
            <div class="modal-title">${proj.nombre}</div>
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;">
              ${tagHtml(...deptTag(proj.dpto))}
              ${tagHtml(...riskTag(g?.atencion||proj.atencion))}
              ${proj.fase&&proj.fase!=='—'?`<span class="tag tag-out" style="font-size:10px;">${proj.fase}</span>`:''}
            </div>
          </div>
          <button class="modal-close" id="modal-close">×</button>
        </div>

        <div class="modal-body" style="overflow-y:auto;flex:1;padding:0 24px 16px;display:grid;grid-template-columns:minmax(280px,2fr) minmax(320px,3fr);gap:0 24px;min-height:0;">

          <!-- COL IZQ -->
          <div>
            <!-- IDENTIDAD -->
            <div class="modal-section">
              <div class="modal-section-label">▸ IDENTIDAD</div>
              <div style="margin-bottom:8px;">${equipoHtml || '<span style="color:var(--ink3);font-size:12px;">Sin equipo asignado</span>'}</div>
              <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
                ${row2('Estado', proj.estado)}
                ${row2('Constructora', proj.constructora)}
                ${row2('Fase', proj.fase)}
              </table>
            </div>

            <!-- ESTADO Y SEGUIMIENTO GLOBAL -->
            <div class="modal-section">
              <div class="modal-section-label">▸ SEGUIMIENTO GLOBAL</div>
              ${(g?.bloqueador&&g.bloqueador!=='—')?`<div style="color:var(--crit);font-size:12.5px;font-weight:500;margin-bottom:8px;padding:6px 8px;background:rgba(180,30,30,.06);border-radius:4px;">⚠ ${g.bloqueador}</div>`:''}
              <table style="width:100%;font-size:12.5px;border-collapse:collapse;">
                ${row2('Próximo hito',  g?.proximo_hito || proj.hito)}
                ${row2('Fecha hito',    g?.fecha_hito || proj.fecha)}
                ${row2('Fase real',     g?.fase_real)}
                ${row2('Acción',        g?.obs || proj.obs)}
                ${row2('Cuándo',        g?.cuando)}
              </table>
            </div>

            <!-- DECO -->
            ${decoHtml}

            <!-- FECHAS -->
            ${fechasHtml}
          </div>

          <!-- COL DER: PLANNING COMPLETO -->
          <div style="border-left:1px solid var(--line);padding-left:20px;">
            <div class="modal-section" style="border-bottom:none;height:100%;">
              <div class="modal-section-label">▸ PLANNING COMPLETO</div>
              ${ganttCompleto(proj)}
              ${_planningLegend()}
            </div>
          </div>

        </div>

        <div class="modal-foot">
          <button class="btn-ghost" id="modal-close2">Cerrar</button>
        </div>
      </div>
    </div>`;

  document.getElementById('modal-bg')?.remove();
  document.body.insertAdjacentHTML('beforeend', html);

  document.getElementById('modal-close')?.addEventListener('click',  closeModal);
  document.getElementById('modal-close2')?.addEventListener('click', closeModal);
  document.getElementById('modal-bg')?.addEventListener('click', e => {
    if (e.target.id === 'modal-bg') closeModal();
  });

  // Inyectar comentarios Supabase en el modal
  setTimeout(() => {
    const bg   = document.getElementById('modal-bg');
    if (!bg) return;
    const titulo = bg.querySelector('.modal-title')?.textContent?.trim() || proj.nombre;
    const foot   = bg.querySelector('.modal-foot');
    if (!foot) return;

    const secId = 'sb-com-modal';
    const sec   = document.createElement('div');
    sec.style.cssText = 'padding:16px 20px 4px;border-top:1px solid var(--line);';
    sec.innerHTML = `<div id="${secId}"><div style="font-size:12px;color:var(--ink3);">Cargando comentarios…</div></div>`;
    foot.parentNode.insertBefore(sec, foot);
    sbRenderComentarios(titulo, secId);
    if (sbPmDesbloqueado() && sbUsuarioActual() === 'PM') sbMarcarVisto(titulo);
  }, 60);
}

function closeModal() {
  document.getElementById('modal-bg')?.remove();
  _modalId = null;
  if (curTab === 'javi') sbInyectarPendientesPM();
}

/* ── Agrupación de personas por departamento ─────────────── */
const ORDEN_MANUAL = {
  'HOTELES':      ['Marta','Jesús','Jesus'],
  'RESTAURANTES': ['Sofía','Sofia','Naiara'],
  'VIVIENDA':     ['Olatz','Sara','Andrea','Paula','Cristina','Nela'],
  'SIN ASIGNAR':  []
};

function getPersonasByGroup() {
  const personas = getPersonas();

  function primaryDept(nombre) {
    const counts = { HOTELES: 0, RESTAURANTES: 0, VIVIENDA: 0 };
    (MASTER_DATA||[]).forEach(p => {
      if (!(p.equipo||[]).includes(nombre)) return;
      const d = (p.dpto||'').toUpperCase();
      if (d.includes('HOTEL'))             counts.HOTELES++;
      else if (d.includes('RESTAURANTE'))  counts.RESTAURANTES++;
      else if (d.includes('VIVIENDA'))     counts.VIVIENDA++;
    });
    for (const dept of ['HOTELES','RESTAURANTES','VIVIENDA']) {
      if (counts[dept] > 0 && counts[dept] === Math.max(...Object.values(counts))) return dept;
    }
    if (counts.HOTELES > 0)      return 'HOTELES';
    if (counts.RESTAURANTES > 0) return 'RESTAURANTES';
    if (counts.VIVIENDA > 0)     return 'VIVIENDA';
    return 'SIN ASIGNAR';
  }

  const DEPTS  = ['HOTELES','RESTAURANTES','VIVIENDA','SIN ASIGNAR'];
  const groups = {};
  DEPTS.forEach(d => { groups[d] = []; });
  personas.forEach(n => { groups[primaryDept(n)].push(n); });

  DEPTS.forEach(dept => {
    const manual = (ORDEN_MANUAL[dept]||[]).filter(n => groups[dept].includes(n));
    const resto  = groups[dept].filter(n => !manual.includes(n)).sort();
    groups[dept] = [...manual, ...resto];
  });

  return { groups, order: DEPTS };
}

/* ── CSS de grupos de pestañas ───────────────────────────── */
const GROUP_STYLES = {
  'HOTELES':      { bg: 'var(--hot)',  label: 'HOTELES' },
  'RESTAURANTES': { bg: 'var(--rest)', label: 'REST' },
  'VIVIENDA':     { bg: 'var(--viv)',  label: 'VIV' },
  'SIN ASIGNAR':  { bg: 'var(--cop)', label: '—' },
};

/* ── Tabs ─────────────────────────────────────────────────── */
// Orden: ALEJANDRA primero, JAVIER segundo, luego grupos por dept
let curTab = 'alejandra';

function buildTabs() {
  const tabsEl = document.getElementById('tabs');
  if (!tabsEl) return;
  const { groups, order } = getPersonasByGroup();

  let html = '';

  // Pestañas fijas: ALEJANDRA · DIRECCIÓN primero, JAVIER · CENTRO DE CONTROL segundo
  html += `<button class="tab${curTab==='alejandra'?' active':''}" data-tab="alejandra"
            style="font-weight:600;">ALEJANDRA · DIRECCIÓN</button>`;
  html += `<button class="tab tab-master${curTab==='javi'?' active':''}" data-tab="javi"
            style="font-weight:600;">JAVIER · CENTRO DE CONTROL</button>`;

  // Separador
  html += `<div style="width:1px;background:var(--line);margin:4px 4px;align-self:stretch;opacity:.4;"></div>`;

  // Grupos por departamento (HOTELES, REST, VIV)
  order.forEach(dept => {
    const people = groups[dept];
    if (!people.length) return;
    const st = GROUP_STYLES[dept] || {};

    html += `<div class="tab-group" style="
      display:flex;align-items:center;gap:2px;
      background:color-mix(in srgb,${st.bg} 18%,transparent);
      border-radius:6px;padding:2px 6px;
      border:1px solid color-mix(in srgb,${st.bg} 30%,transparent);">`;

    people.forEach(nombre => {
      const slug = nombre.toLowerCase().replace(/\s+/g,'_').replace(/[áa]/g,'a').replace(/[éeê]/g,'e');
      const id   = `p__${slug}`;
      html += `<button class="tab${curTab===id?' active':''}" data-tab="${id}"
               style="white-space:nowrap;font-size:11px;">${nombre}</button>`;
    });
    html += `</div>`;
  });

  tabsEl.innerHTML = html;
}

function activateTab(id) {
  if (id === 'javi' && !sbPmDesbloqueado()) {
    sbPedirPin(() => activateTab('javi'), () => { if (curTab === 'javi' || !curTab) activateTab('alejandra'); });
    return;
  }
  curTab = id;
  document.querySelectorAll('#tabs .tab').forEach(b =>
    b.classList.toggle('active', b.dataset.tab === id));

  if      (id === 'alejandra') renderAlejandra();
  else if (id === 'javi')      { renderJavi(); sbInyectarCierreCiclo(); sbInyectarPendientesPM(); }
  else if (id.startsWith('p__')) {
    const slug   = id.slice(3);
    // Buscar la persona cuyo slug coincida
    const nombre = getPersonas().find(n => {
      const ns = n.toLowerCase().replace(/\s+/g,'_').replace(/[áa]/g,'a').replace(/[éeê]/g,'e');
      return ns === slug;
    });
    if (nombre) {
      renderPersona(nombre);
      sbInyectarTodosEnVista(nombre);
      // Restaurar checks guardados tras renderizar el TO-DO
      setTimeout(() => sbAplicarChecksGuardados(), 150);
    }
  }
}

/* ── COLORES DE BLOQUES para índices ────────────────────────
   Deben coincidir con los fondos de los paneles.
   ──────────────────────────────────────────────────────────*/
const BG_ALERTA    = 'rgba(180,30,30,.08)';
const BG_ATENCION  = 'rgba(196,122,42,.07)';
const BG_INFO      = 'rgba(80,80,140,.05)';
const BG_CONTROLADO= 'rgba(0,0,0,.03)';
const BG_SEMANA    = 'rgba(42,100,140,.06)';
const BG_PROX      = 'rgba(42,120,80,.05)';
const BG_OTROS     = 'rgba(0,0,0,.02)';

const BORDE_ALERTA    = '#b41e1e';
const BORDE_ATENCION  = '#c47a2a';
const BORDE_INFO      = '#50508c';
const BORDE_CONTROLADO= '#aaaaaa';
const BORDE_SEMANA    = '#2a648c';
const BORDE_PROX      = '#2a7850';
const BORDE_OTROS     = '#cccccc';

function indexBtn(id, label, bg, borde, count) {
  if (!count) return '';
  return `<a href="#${id}" class="idx-btn"
    style="background:${bg};border:1px solid ${borde};color:${borde};">
    ${label} <span style="font-weight:300;opacity:.7;">${count}</span>
  </a>`;
}

/* ── Render Alejandra — DIRECCIÓN ─────────────────────────── */
/* ── Parser de fechas del Master (texto libre) ───────────────────────────────
   Acepta: 'Nov 2026', '3 dic 2026', '20 ene 2027', '~20 nov 2026',
           'Fin nov 2026', 'Nov/Dic 2026' (usa el primer mes), 'Sem Santa 2027' → null,
           'Dic'26' (formato antiguo), '3 oct'26'.
   Devuelve Date con hora 00:00 o null si no parseable / muy vago.
   Para meses sin día concreto devuelve el día 1.                            */
function _parseFechaMaster(str) {
  if (!str || str === '—' || str === '' ) return null;
  const MESES = {ene:0,feb:1,mar:2,abr:3,may:4,jun:5,jul:6,ago:7,sep:8,oct:9,nov:10,dic:11,
                 jan:0,feb:1,aug:7,sep:8,oct:9,nov:10,dec:11};
  const s = str.replace(/[~*]/g,'').trim().toLowerCase();
  // "3 dic 2026" / "20 ene 2027"
  let m = s.match(/(\d{1,2})\s+([a-záéíóú]{3})\s+(20\d{2})/);
  if (m) { const mes=MESES[m[2]]; if(mes!==undefined) return new Date(+m[3],mes,+m[1]); }
  // "dic 2026" / "nov 2026" (mes año)
  m = s.match(/([a-záéíóú]{3})\s+(20\d{2})/);
  if (m) { const mes=MESES[m[1]]; if(mes!==undefined) return new Date(+m[2],mes,1); }
  // "nov/dic 2026" → usa primer mes
  m = s.match(/([a-záéíóú]{3})\/[a-záéíóú]{3}\s+(20\d{2})/);
  if (m) { const mes=MESES[m[1]]; if(mes!==undefined) return new Date(+m[2],mes,1); }
  // "3 oct'26" / "dic'26"
  m = s.match(/(\d{1,2})\s+([a-záéíóú]{3})'(\d{2})/);
  if (m) { const mes=MESES[m[2]]; if(mes!==undefined) return new Date(2000+parseInt(m[3]),mes,+m[1]); }
  m = s.match(/([a-záéíóú]{3})'(\d{2})/);
  if (m) { const mes=MESES[m[1]]; if(mes!==undefined) return new Date(2000+parseInt(m[2]),mes,1); }
  return null;
}

/* Días que faltan desde hoy hasta una fecha del Master (texto libre).
   Devuelve número (puede ser negativo = ya pasó) o null si no parseable. */
function _diasHastaMaster(str) {
  const d = _parseFechaMaster(str);
  if (!d) return null;
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  return Math.round((d - hoy) / 86400000);
}

/* Texto corto para mostrar fecha del Master */
function _fmtMaster(str) {
  if (!str || str === '—') return '—';
  // Limpiar prefijos como "~", "Fin ", "Sem Santa..."
  return str.replace(/^~/,'').trim();
}

function renderAlejandra() {
  // Pantalla de dirección: combina datos del Excel (MASTER_DATA) con JSON de intervenciones.
  // ── Bloque 1: INTERVENCIONES PENDIENTES — proyectos con intervencion_ale === 'Sí' (Excel)
  // ── Bloque 2: HITOS PRÓXIMOS — entregas/fin_obra/montaje en los próximos 21 días (Excel)
  // ── Bloque 3: ALERTAS PARA ALEJANDRA — JSON escalado por PM (decisiones/aprobaciones urgentes)
  // ── Bloque 4: RESUELTAS — JSON resueltas con decisión adoptada
  const sem = hoySemana();
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const VENTANA_HITOS = 21; // días

  // ── Datos del Excel ──────────────────────────────────────────
  const master = (typeof MASTER_DATA !== 'undefined') ? (MASTER_DATA || []) : [];

  // Bloque 1: proyectos con intervención explícita de Alejandra marcada en el Excel
  const conIntervencion = master.filter(p =>
    (p.intervencion_ale || '').toLowerCase() === 'sí' ||
    (p.intervencion_ale || '').toLowerCase() === 'si'
  ).sort((a, b) => {
    // Ordenar: ALERTA primero, luego ATENCIÓN ALTA, luego resto
    const ord = {'ALERTA':0,'ATENCIÓN ALTA':1,'ATENCIÓN MAXIMA':0};
    const oa = ord[(a.atencion||'').toUpperCase()] ?? 2;
    const ob = ord[(b.atencion||'').toUpperCase()] ?? 2;
    return oa - ob;
  });

  // Bloque 2: hitos próximos — cualquier proyecto con fecha relevante en los próximos 21 días
  // No requiere intervencion_ale. Excluye proyectos PARADO.
  const hitosProximos = [];
  master.forEach(p => {
    if ((p.atencion||'').toUpperCase() === 'PARADO') return;
    const slots = [
      { label: 'Fin de obra',         valor: p.fin_obra  },
      { label: 'Montaje',             valor: p.montaje   },
      { label: 'Finalización oficial',valor: p.entrega   },
      { label: p.hito || 'Hito',      valor: p.fecha,    esPrincHito: true },
    ];
    slots.forEach(sl => {
      if (!sl.valor || sl.valor === '—' || sl.valor === '') return;
      const dias = _diasHastaMaster(sl.valor);
      if (dias === null) return;
      if (dias >= 0 && dias <= VENTANA_HITOS) {
        hitosProximos.push({
          nombre: p.nombre, dept: p.dept, atencion: p.atencion,
          label: sl.label, valor: sl.valor, dias,
          intervencion_ale: p.intervencion_ale
        });
      }
    });
  });
  // Ordenar por días restantes, luego nombre
  hitosProximos.sort((a, b) => a.dias - b.dias || a.nombre.localeCompare(b.nombre));
  // Deduplicar: si un proyecto aparece varias veces el mismo día, agrupar (misma fecha/proyecto)
  const hitosKey = new Set();
  const hitosDedup = hitosProximos.filter(h => {
    const k = `${h.nombre}|${h.dias}|${h.label}`;
    if (hitosKey.has(k)) return false;
    hitosKey.add(k); return true;
  });

  // ── Datos del JSON (escalado por PM) ─────────────────────────
  const int_d = (typeof INTERVENCIONES_DIR !== 'undefined') ? INTERVENCIONES_DIR : null;
  const obj   = (typeof OBJETIVOS_SEMANA   !== 'undefined') ? OBJETIVOS_SEMANA   : null;

  const intPublicado = int_d && int_d.estado_publicacion === 'Publicado';
  const objPublicado = obj  && obj.estado_publicacion    === 'Publicado';
  const cicloValido  = intPublicado && objPublicado && (obj.semana === sem);

  // Bloque 3: alertas escaladas por PM (JSON) — solo si ciclo publicado
  const todasJSON = cicloValido
    ? (int_d.intervenciones || []).filter(i => i.escalado_por === 'PM')
    : [];

  const alertasEscaladas = todasJSON.filter(i => {
    if (i.estado === 'Resuelta' || i.estado === 'Descartada') return false;
    return true;
  }).sort((a,b) => (a.fecha_limite||'').localeCompare(b.fecha_limite||''));

  // Bloque 4: resueltas recientemente (JSON)
  const intResueltas = todasJSON
    .filter(i => i.estado === 'Resuelta' && i.decision_adoptada)
    .sort((a,b) => (b.fecha_resolucion||'').localeCompare(a.fecha_resolucion||''))
    .slice(0, 7);

  // ── Recuento para cabecera ───────────────────────────────────
  const totalPendExcel = conIntervencion.length;
  const totalHitos     = hitosDedup.length;
  const totalAlertas   = alertasEscaladas.length;

  // ── Cabecera ─────────────────────────────────────────────────
  const subParts = [];
  if (totalPendExcel) subParts.push(`${totalPendExcel} intervención${totalPendExcel!==1?'es':''}`);
  if (totalHitos)     subParts.push(`${totalHitos} hito${totalHitos!==1?'s':''} próximo${totalHitos!==1?'s':''}`);
  if (totalAlertas)   subParts.push(`${totalAlertas} alerta${totalAlertas!==1?'s':''} PM`);
  const subLine = subParts.length ? ' · ' + subParts.join(' · ') : '';

  // ── Índice de navegación ─────────────────────────────────────
  // Pre-calcular ausencias para el índice
  const _ausAleLen = (() => {
    const aus = (typeof AUSENCIAS_EQUIPO !== 'undefined') ? (AUSENCIAS_EQUIPO || []) : [];
    if (!aus.length) return 0;
    const hoyTmp = new Date(); hoyTmp.setHours(0,0,0,0);
    const limite = new Date(hoyTmp.getTime() + 60 * 86400000);
    const masterTmp = (typeof MASTER_DATA !== 'undefined') ? (MASTER_DATA || []) : [];
    const proyAct = masterTmp.filter(p => {
      if ((p.atencion||'').toUpperCase()==='PARADO') return false;
      const eq = p.equipo;
      if (!eq) return false;
      return Array.isArray(eq) ? eq.length > 0 : (eq.trim() !== '' && eq !== '—');
    });
    return aus.filter(a => {
      const fin = new Date(a.fin||a.inicio); fin.setHours(23,59,59,999);
      const ini = new Date(a.inicio); ini.setHours(0,0,0,0);
      if (fin < hoyTmp || ini > limite) return false;
      const n = (a.persona||'').toLowerCase();
      const proyP = proyAct.filter(p => {
        const eq = p.equipo;
        if (Array.isArray(eq)) return eq.some(x=>(x||'').toLowerCase().trim()===n);
        return (eq||'').toLowerCase().split(/[/,\s]+/).some(x=>x.trim()===n);
      });
      const tieneAle = proyP.some(p=>(p.intervencion_ale||'').toLowerCase()==='sí'||(p.intervencion_ale||'').toLowerCase()==='si');
      return proyP.length > 0 || tieneAle;
    }).length;
  })();

  const indiceHtml = `
    <div class="idx-nav" style="margin-bottom:20px;">
      ${conIntervencion.length ? indexBtn('ale-intervenciones', 'INTERVENCIONES',  'var(--bg2)', '#8b3a00',    conIntervencion.length) : ''}
      ${hitosDedup.length      ? indexBtn('ale-hitos',          'HITOS PRÓXIMOS',  'var(--bg2)', BORDE_PROX,   hitosDedup.length)      : ''}
      ${alertasEscaladas.length? indexBtn('ale-alertas',        '● ALERTAS · PM',  BG_ALERTA,   '#8b0000',    alertasEscaladas.length): ''}
      ${intResueltas.length    ? indexBtn('ale-resueltas',      'RESUELTAS',       'var(--bg2)', '#2a7a2a',    intResueltas.length)    : ''}
      ${_ausAleLen             ? indexBtn('bloque-ausencias',   'AUSENCIAS',       'var(--bg2)', '#b06000',    _ausAleLen)             : ''}
    </div>`;

  let html = `<div class="view-head">
    <div>
      <div class="view-title">DIRECCIÓN</div>
      <div class="view-sub">${sem}${subLine}</div>
    </div>
  </div>
  ${indiceHtml}`;

  // ── Bloque 1: Intervenciones pendientes (Excel) ──────────────
  if (conIntervencion.length) {
    function aleAtTag(a) {
      const v = (a||'').toUpperCase();
      if (v === 'ALERTA' || v === 'ATENCIÓN MAXIMA')
        return `<span style="font-size:9px;font-weight:700;color:#8b0000;text-transform:uppercase;letter-spacing:.5px;">● ${a}</span>`;
      if (v === 'ATENCIÓN ALTA')
        return `<span style="font-size:9px;font-weight:700;color:#b06000;text-transform:uppercase;letter-spacing:.5px;">${a}</span>`;
      return `<span style="font-size:9px;color:var(--ink3);text-transform:uppercase;letter-spacing:.5px;">${a}</span>`;
    }
    html += `<div id="ale-intervenciones" class="panel" style="background:var(--bg2);border-left:3px solid #8b3a00;">
      <div class="panel-head">
        <span class="eyebrow" style="color:#8b3a00;">INTERVENCIONES PENDIENTES</span>
        <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${conIntervencion.length} proyecto${conIntervencion.length!==1?'s':''} · marcados en el Master</span>
      </div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr>
          <th style="width:22%;">Proyecto</th>
          <th style="width:12%;">Estado</th>
          <th style="width:54%;">Por qué interviene Alejandra</th>
          <th style="width:12%;">Próx. hito</th>
        </tr></thead>
        <tbody>${conIntervencion.map(p => `<tr style="border-top:1px solid var(--rule);">
          <td style="padding:7px 4px 7px 0;font-size:12px;font-weight:500;vertical-align:top;">${p.nombre||'—'}<br>
            <span style="font-size:10px;color:var(--ink3);font-weight:400;">${p.dept||''}</span></td>
          <td style="padding:7px 4px;vertical-align:top;">${aleAtTag(p.atencion)}</td>
          <td style="padding:7px 4px;font-size:11.5px;color:var(--ink2);vertical-align:top;">${p.motivo_ale||p.hito||'—'}</td>
          <td style="padding:7px 0 7px 4px;font-size:11px;color:var(--ink3);vertical-align:top;">${_fmtMaster(p.fecha)}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>`;
  }

  // ── Bloque 2: Hitos próximos (≤21 días, Excel) ───────────────
  if (hitosDedup.length) {
    function hitoDiasStr(dias) {
      if (dias === 0) return `<span style="color:#c00;font-weight:600;">hoy</span>`;
      if (dias === 1) return `<span style="color:#c00;font-weight:600;">mañana</span>`;
      if (dias <= 5)  return `<span style="color:#c00;font-weight:600;">${dias}d</span>`;
      if (dias <= 10) return `<span style="color:#b06000;font-weight:600;">${dias}d</span>`;
      return `<span style="color:var(--ink2);">${dias}d</span>`;
    }
    html += `<div id="ale-hitos" class="panel" style="background:var(--bg2);border-left:3px solid ${BORDE_PROX};">
      <div class="panel-head">
        <span class="eyebrow">HITOS PRÓXIMOS</span>
        <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">próximos 21 días · ${hitosDedup.length}</span>
      </div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr>
          <th style="width:24%;">Proyecto</th>
          <th style="width:20%;">Hito</th>
          <th style="width:28%;">Fecha prevista</th>
          <th style="width:14%;">Faltan</th>
          <th style="width:14%;">Tu presencia</th>
        </tr></thead>
        <tbody>${hitosDedup.map(h => `<tr style="border-top:1px solid var(--rule);">
          <td style="padding:5px 4px 5px 0;font-size:12px;font-weight:500;vertical-align:top;">${h.nombre||'—'}<br>
            <span style="font-size:10px;color:var(--ink3);font-weight:400;">${h.dept||''}</span></td>
          <td style="padding:5px 4px;font-size:11px;color:var(--ink2);vertical-align:top;">${h.label}</td>
          <td style="padding:5px 4px;font-size:11.5px;vertical-align:top;">${_fmtMaster(h.valor)}</td>
          <td style="padding:5px 4px;vertical-align:top;">${hitoDiasStr(h.dias)}</td>
          <td style="padding:5px 0 5px 4px;font-size:10px;vertical-align:top;">${(h.intervencion_ale||'').toLowerCase()==='sí'||h.intervencion_ale==='si'?'<span style="color:#8b3a00;font-weight:600;">Requerida</span>':'<span style="color:var(--ink3);">—</span>'}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>`;
  }

  // ── Bloque 3: Alertas escaladas por PM (JSON) ─────────────────
  if (alertasEscaladas.length) {
    function intRowAle(i) {
      const tipoColor = {Decisión:'#c00',Aprobación:'#b06000',Reunión:'#005f9e',Negociación:'#600060',Supervisión:'#444'}[i.tipo]||'#444';
      const dias = diasRestantes(i.fecha_limite);
      const diasStr = dias === null ? '—'
        : dias < 0 ? `<span style="color:#c00;font-weight:600;">vencida +${Math.abs(dias)}d</span>`
        : dias === 0 ? `<span style="color:#c00;font-weight:600;">hoy</span>`
        : dias <= 2 ? `<span style="color:#c00;font-weight:600;">${dias}d</span>`
        : `${dias}d`;
      return `<tr style="border-top:1px solid var(--rule);">
        <td style="padding:6px 4px 6px 0;font-size:12px;font-weight:500;vertical-align:top;">${i.proyecto||'—'}<br>
          <span style="font-size:10px;color:var(--ink3);font-weight:400;">${i.departamento||''}</span></td>
        <td style="padding:6px 4px;vertical-align:top;"><span style="font-size:10px;font-weight:600;color:${tipoColor};">${i.tipo||'—'}</span></td>
        <td style="padding:6px 4px;font-size:11.5px;color:var(--ink2);vertical-align:top;">${i.accion_concreta||'—'}</td>
        <td style="padding:6px 4px;font-size:11px;color:var(--ink2);vertical-align:top;">${i.impacto_si_no_actua||'—'}</td>
        <td style="padding:6px 0 6px 4px;font-size:11px;white-space:nowrap;vertical-align:top;">${fmtFecha(i.fecha_limite)}<br><span style="font-size:10px;">(${diasStr})</span></td>
      </tr>`;
    }
    html += `<div id="ale-alertas" class="panel" style="background:${BG_ALERTA};border-left:3px solid #8b0000;">
      <div class="panel-head">
        <span class="eyebrow" style="color:#8b0000;">● ALERTAS · JAVIER ESCALA</span>
        <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${alertasEscaladas.length} · ciclo ${sem}</span>
      </div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr>
          <th style="width:18%;">Proyecto</th><th style="width:11%;">Tipo</th>
          <th style="width:31%;">Qué se necesita</th><th style="width:28%;">Impacto si no actúas</th>
          <th style="width:12%;">Límite</th>
        </tr></thead>
        <tbody>${alertasEscaladas.map(intRowAle).join('')}</tbody>
      </table></div>
    </div>`;
  } else if (cicloValido) {
    // Ciclo publicado pero sin alertas escaladas esta semana
    html += `<div id="ale-alertas" class="panel" style="background:var(--bg2);border-left:3px solid var(--rule);">
      <div class="panel-head"><span class="eyebrow">ALERTAS · JAVIER ESCALA</span></div>
      <p class="panel-note" style="padding:10px 0;">Sin alertas escaladas esta semana.</p>
    </div>`;
  }
  // Si no hay ciclo válido, no se muestra el bloque de alertas JSON (no hay nada que mostrar).

  // ── Bloque 4: Resueltas recientemente (JSON) ──────────────────
  if (intResueltas.length) {
    html += `<div id="ale-resueltas" class="panel" style="background:var(--bg2);border-left:3px solid #2a7a2a;">
      <div class="panel-head"><span class="eyebrow" style="color:#2a7a2a;">RESUELTAS RECIENTEMENTE</span></div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr><th>Proyecto</th><th>Decisión adoptada</th><th>Ejecuta</th><th>Fecha</th></tr></thead>
        <tbody>${intResueltas.map(i => `<tr style="border-top:1px solid var(--rule);">
          <td style="padding:5px 4px 5px 0;font-size:12px;">${i.proyecto||'—'}</td>
          <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${i.decision_adoptada||'—'}</td>
          <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${i.responsable_ejecucion||'—'}</td>
          <td style="padding:5px 0 5px 4px;font-size:11px;color:var(--ink3);">${fmtFecha(i.fecha_resolucion)}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </div>`;
  }

  // ── Bloque ausencias con impacto (modo Alejandra) ────────────
  const ausHtmlAle = renderAusenciasPendientes(true);
  if (ausHtmlAle) html += ausHtmlAle;

  // ── Estado vacío ──────────────────────────────────────────────
  if (!conIntervencion.length && !hitosDedup.length && !alertasEscaladas.length && !intResueltas.length && !ausHtmlAle) {
    html += `<div class="panel" style="background:var(--bg2);border-left:3px solid var(--rule);">
      <p class="panel-note" style="padding:16px 0;">Sin intervenciones ni hitos próximos registrados.</p>
    </div>`;
  }

  document.getElementById('view').innerHTML = html;
}

/* ── Helpers — ciclo semanal ─────────────────────────────── */
function diasRestantes(fechaLimite) {
  if (!fechaLimite) return null;
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const lim = new Date(fechaLimite); lim.setHours(0,0,0,0);
  return Math.round((lim - hoy) / 86400000);
}

function fmtFecha(iso) {
  if (!iso) return '—';
  const [y,m,d] = iso.split('-');
  const meses = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  return `${parseInt(d)} ${meses[parseInt(m)-1]}`;
}

function prioTag(p) {
  if (p === 'Alta')   return `<span style="color:#c00;font-size:10px;font-weight:600;text-transform:uppercase;">Alta</span>`;
  if (p === 'Media')  return `<span style="color:#b06000;font-size:10px;font-weight:600;text-transform:uppercase;">Media</span>`;
  return `<span style="color:var(--ink3);font-size:10px;">Baja</span>`;
}

function estadoObjTag(e) {
  const m = {Pendiente:'#666',Completado:'#2a7a2a',Bloqueado:'#c00',Arrastrado:'#b06000','En curso':'#005f9e'};
  return `<span style="color:${m[e]||'#666'};font-size:10px;font-weight:600;">${e||'—'}</span>`;
}

/* Render secciones ciclo semanal PM */
function renderCicloSemanalJavi() {
  const obj   = (typeof OBJETIVOS_SEMANA !== 'undefined') ? OBJETIVOS_SEMANA : null;
  const int_d = (typeof INTERVENCIONES_DIR !== 'undefined') ? INTERVENCIONES_DIR : null;
  const hoy   = new Date(); hoy.setHours(0,0,0,0);

  let html = '';

  /* ── 1. ESTA SEMANA — objetivos publicados ─────────────────── */
  const objetivos = (obj && obj.objetivos) ? obj.objetivos : [];
  if (objetivos.length) {
    // Agrupar por departamento
    const porDpto = {};
    objetivos.forEach(o => {
      const d = o.departamento || 'General';
      if (!porDpto[d]) porDpto[d] = [];
      porDpto[d].push(o);
    });
    // Ordenar cada grupo: Alta primero, luego por fecha_limite
    Object.values(porDpto).forEach(arr => arr.sort((a,b) => {
      const pp = {Alta:0,Media:1,Baja:2};
      if ((pp[a.prioridad]||1) !== (pp[b.prioridad]||1)) return (pp[a.prioridad]||1)-(pp[b.prioridad]||1);
      return (a.fecha_limite||'').localeCompare(b.fecha_limite||'');
    }));

    let filas = '';
    const deptos = ['Vivienda','Restaurantes','Hoteles','General'];
    deptos.forEach(d => {
      if (!porDpto[d]) return;
      filas += `<tr><td colspan="5" style="padding:6px 0 2px;font-size:10px;font-weight:600;color:var(--ink3);text-transform:uppercase;letter-spacing:.05em;">${d}</td></tr>`;
      porDpto[d].forEach(o => {
        const dias = diasRestantes(o.fecha_limite);
        const diasStr = dias === null ? '—' : dias < 0 ? `<span style="color:#c00">+${Math.abs(dias)}d</span>` : dias <= 2 ? `<span style="color:#c00">${dias}d</span>` : `${dias}d`;
        const arrastradoBadge = o.semanas_arrastrado > 0
          ? `<span style="color:#b06000;font-size:9px;margin-left:4px;">↩ ×${o.semanas_arrastrado}</span>` : '';
        filas += `<tr style="border-top:1px solid var(--rule);">
          <td style="padding:5px 4px 5px 0;font-size:12px;">${o.proyecto||'—'}${arrastradoBadge}</td>
          <td style="padding:5px 4px;font-size:11.5px;color:var(--ink2);">${o.responsable||'—'}</td>
          <td style="padding:5px 4px;">${prioTag(o.prioridad)}</td>
          <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${fmtFecha(o.fecha_limite)}&nbsp;(${diasStr})</td>
          <td style="padding:5px 0 5px 4px;">${estadoObjTag(o.estado)}</td>
        </tr>
        <tr><td colspan="5" style="padding:0 0 6px;font-size:11px;color:var(--ink2);">${o.descripcion||''}</td></tr>`;
      });
    });

    html += `<div id="pm-esta-semana" class="panel" style="background:${BG_SEMANA};border-left:3px solid ${BORDE_SEMANA};">
      <div class="panel-head"><span class="eyebrow">ESTA SEMANA</span>
        <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${obj.semana||''} · ${objetivos.length} objetivo${objetivos.length!==1?'s':''}</span>
      </div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr>
          <th style="width:28%;">Proyecto</th><th style="width:14%;">Resp.</th>
          <th style="width:10%;">Prio</th><th style="width:18%;">Límite</th><th style="width:14%;">Estado</th>
        </tr></thead>
        <tbody>${filas}</tbody>
      </table></div>
    </div>`;
  }

  /* ── 2. INTERVENCIONES PENDIENTES DIRECCIÓN ────────────────── */
  const intervenciones = (int_d && int_d.intervenciones) ? int_d.intervenciones : [];
  const pendientes = intervenciones.filter(i => i.estado === 'Pendiente' || i.estado === 'En revisión');
  if (pendientes.length) {
    const filas = pendientes.map(i => {
      const dias = diasRestantes(i.fecha_limite);
      const diasStr = dias === null ? '—' : dias < 0 ? `<span style="color:#c00;font-weight:600;">VENCIDA +${Math.abs(dias)}d</span>` : dias <= 2 ? `<span style="color:#c00;font-weight:600;">${dias}d</span>` : `${dias}d`;
      const tipoColor = {Decisión:'#c00',Aprobación:'#b06000',Reunión:'#005f9e',Negociación:'#600060',Supervisión:'#444'}[i.tipo]||'#444';
      return `<tr style="border-top:1px solid var(--rule);">
        <td style="padding:5px 4px 5px 0;font-size:12px;">${i.proyecto||'—'}</td>
        <td style="padding:5px 4px;"><span style="font-size:10px;font-weight:600;color:${tipoColor};">${i.tipo||'—'}</span></td>
        <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${i.accion_concreta||'—'}</td>
        <td style="padding:5px 0 5px 4px;font-size:11px;">${fmtFecha(i.fecha_limite)}&nbsp;(${diasStr})</td>
      </tr>`;
    }).join('');

    html += `<div id="pm-intervenciones" class="panel" style="background:var(--bg2);border-left:3px solid #8b0000;">
      <div class="panel-head"><span class="eyebrow" style="color:#8b0000;">INTERVENCIONES · DIRECCIÓN</span>
        <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${pendientes.length} pendiente${pendientes.length!==1?'s':''}</span>
      </div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr>
          <th style="width:22%;">Proyecto</th><th style="width:14%;">Tipo</th>
          <th style="width:44%;">Acción requerida</th><th style="width:20%;">Límite</th>
        </tr></thead>
        <tbody>${filas}</tbody>
      </table></div>
    </div>`;
  }

  /* ── 3. INTERVENCIONES RESUELTAS — REVISAR OBJETIVO ───────── */
  const objIds = new Set(objetivos.map(o => o.id));
  // También incluir bloqueados del historial reciente
  const todosBloqueados = new Set();
  (obj && obj.objetivos ? obj.objetivos : []).forEach(o => {
    if (o.estado === 'Bloqueado') todosBloqueados.add(o.id);
  });
  (obj && obj.historial ? obj.historial : []).forEach(sem => {
    (sem.objetivos||[]).forEach(o => { if (o.estado_final === 'Bloqueado') todosBloqueados.add(o.id); });
  });

  const resueltasRevisar = intervenciones.filter(i =>
    i.estado === 'Resuelta' && i.objetivo_vinculado_id && todosBloqueados.has(i.objetivo_vinculado_id)
  );
  if (resueltasRevisar.length) {
    const filas = resueltasRevisar.map(i =>
      `<tr style="border-top:1px solid var(--rule);">
        <td style="padding:5px 4px 5px 0;font-size:12px;">${i.proyecto||'—'}</td>
        <td style="padding:5px 4px;font-size:11px;color:#2a7a2a;font-weight:600;">Resuelta</td>
        <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${i.decision_adoptada||'—'}</td>
        <td style="padding:5px 0 5px 4px;font-size:11px;color:#c00;">Obj. ${i.objetivo_vinculado_id} — Bloqueado</td>
      </tr>`
    ).join('');
    html += `<div id="pm-revisar" class="panel" style="background:var(--bg2);border-left:3px solid #b06000;">
      <div class="panel-head"><span class="eyebrow" style="color:#b06000;">INTERVENCIÓN RESUELTA — REVISAR OBJETIVO</span></div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr><th>Proyecto</th><th>Estado int.</th><th>Decisión adoptada</th><th>Objetivo</th></tr></thead>
        <tbody>${filas}</tbody>
      </table></div>
    </div>`;
  }

  /* ── 4. BLOQUEADOS SIN INTERVENCIÓN ───────────────────────── */
  // Objetivos en estado Bloqueado que NO tienen ninguna intervención vinculada activa
  const intIdsBloqueados = new Set(
    intervenciones
      .filter(i => i.estado !== 'Resuelta' && i.estado !== 'Descartada' && i.objetivo_vinculado_id)
      .map(i => i.objetivo_vinculado_id)
  );
  const bloqueadosSinInt = objetivos.filter(o =>
    o.estado === 'Bloqueado' && !intIdsBloqueados.has(o.id)
  );
  if (bloqueadosSinInt.length) {
    const filas = bloqueadosSinInt.map(o => {
      const dias = diasRestantes(o.fecha_limite);
      const diasStr = dias === null ? '—' : dias < 0 ? `<span style="color:#c00;font-weight:600;">+${Math.abs(dias)}d</span>` : dias <= 2 ? `<span style="color:#c00;font-weight:600;">${dias}d</span>` : `${dias}d`;
      return `<tr style="border-top:1px solid var(--rule);">
        <td style="padding:5px 4px 5px 0;font-size:12px;font-weight:500;">${o.proyecto||'—'}</td>
        <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${o.responsable||'—'}</td>
        <td style="padding:5px 4px;">${prioTag(o.prioridad)}</td>
        <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${fmtFecha(o.fecha_limite)}&nbsp;(${diasStr})</td>
        <td style="padding:5px 4px;font-size:11px;color:var(--ink2);max-width:200px;">${o.descripcion||'—'}</td>
      </tr>`;
    }).join('');
    html += `<div id="pm-bloqueados" class="panel" style="background:${BG_ALERTA};border-left:3px solid #8b0000;">
      <div class="panel-head">
        <span class="eyebrow" style="color:#8b0000;">● BLOQUEADOS SIN INTERVENCIÓN</span>
        <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${bloqueadosSinInt.length} objetivo${bloqueadosSinInt.length!==1?'s':''} · escalar a Dirección</span>
      </div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr>
          <th style="width:22%;">Proyecto</th><th style="width:14%;">Responsable</th>
          <th style="width:10%;">Prio</th><th style="width:16%;">Límite</th><th style="width:38%;">Objetivo</th>
        </tr></thead>
        <tbody>${filas}</tbody>
      </table></div>
    </div>`;
  }

  /* ── 5. ARRASTRADOS EN REVISIÓN (> 2 semanas) ──────────────── */
  const arrastrados = objetivos.filter(o => (o.semanas_arrastrado||0) > 2);
  if (arrastrados.length) {
    const filas = arrastrados.map(o =>
      `<tr style="border-top:1px solid var(--rule);">
        <td style="padding:5px 4px 5px 0;font-size:12px;">${o.proyecto||'—'}</td>
        <td style="padding:5px 4px;font-size:11px;color:var(--ink2);">${o.responsable||'—'}</td>
        <td style="padding:5px 4px;font-size:11px;color:#b06000;font-weight:600;">${o.semanas_arrastrado} semanas</td>
        <td style="padding:5px 0 5px 4px;font-size:11px;color:var(--ink2);">${o.descripcion||'—'}</td>
      </tr>`
    ).join('');
    html += `<div id="pm-arrastrados" class="panel" style="background:var(--bg2);border-left:3px solid #b06000;">
      <div class="panel-head"><span class="eyebrow" style="color:#b06000;">ARRASTRADOS EN REVISIÓN</span>
        <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${arrastrados.length} objetivo${arrastrados.length!==1?'s':''} · más de 2 semanas</span>
      </div>
      <div class="tbl-wrap"><table class="tbl" style="width:100%;">
        <thead><tr><th>Proyecto</th><th>Responsable</th><th>Arrastrado</th><th>Objetivo</th></tr></thead>
        <tbody>${filas}</tbody>
      </table></div>
    </div>`;
  }

  return html;
}

/* ── AUSENCIAS — bloque compartido (Javi + Ale) ────────────── */
// modoAle: si true, filtra solo ausencias que afectan a proyectos con intervencion_ale
// o con hitos próximos (relevancia para la dirección)
function renderAusenciasPendientes(modoAle) {
  const aus = (typeof AUSENCIAS_EQUIPO !== 'undefined') ? (AUSENCIAS_EQUIPO || []) : [];
  if (!aus.length) return '';

  const hoy = new Date(); hoy.setHours(0,0,0,0);
  const VENTANA_DIAS = 60; // mostrar ausencias en los próximos 60 días
  const master = (typeof MASTER_DATA !== 'undefined') ? (MASTER_DATA || []) : [];

  // Proyectos activos para el cruce (excluir PARADO/latente/pendiente sin equipo)
  // p.equipo es array de strings en MASTER_DATA
  const proyActivos = master.filter(p => {
    const at = (p.atencion||'').toUpperCase();
    if (at === 'PARADO') return false;
    const eq = p.equipo;
    if (!eq) return false;
    if (Array.isArray(eq)) return eq.length > 0;
    return eq.trim() !== '' && eq !== '—';
  });

  // Función para obtener proyectos de una persona por nombre en el array EQUIPO
  // MASTER_DATA.equipo es array de strings (nombres individuales), p.ej. ["Nela","Olatz"]
  function proyectosDe(nombre) {
    if (!nombre) return [];
    const n = nombre.toLowerCase().trim();
    return proyActivos.filter(p => {
      const eq = p.equipo;
      if (Array.isArray(eq)) {
        return eq.some(part => (part||'').toLowerCase().trim() === n);
      }
      // Fallback: string
      return (eq||'').toLowerCase().split(/[/,\s]+/).some(part => part.trim() === n);
    });
  }

  // Función: ¿tiene esta persona hitos relevantes durante su ausencia?
  // Devuelve array de {proyecto, label, fecha, dias} o []
  function hitosEnAusencia(proyPersona, iniStr, finStr) {
    if (!proyPersona.length) return [];
    const iniD = new Date(iniStr); iniD.setHours(0,0,0,0);
    const finD = new Date(finStr); finD.setHours(23,59,59,999);
    const hits = [];
    proyPersona.forEach(p => {
      const slots = [
        { label: 'Fin de obra',  valor: p.fin_obra },
        { label: 'Montaje',      valor: p.montaje  },
        { label: 'Entrega',      valor: p.entrega  },
        { label: p.hito||'Hito', valor: p.fecha,   },
      ];
      slots.forEach(sl => {
        if (!sl.valor || sl.valor === '—') return;
        const fd = _parseFechaMaster(sl.valor);
        if (!fd) return;
        fd.setHours(12,0,0,0);
        if (fd >= iniD && fd <= finD) {
          const diasDesdeHoy = Math.round((fd - hoy) / 86400000);
          hits.push({ proyecto: p.nombre, label: sl.label, fecha: sl.valor, dias: diasDesdeHoy });
        }
      });
    });
    return hits;
  }

  // Agrupar filas de AUSENCIAS por persona+bloque contiguo
  // Bizneo exporta multi-día como filas separadas; las agrupamos en periodos
  const grupos = {};
  aus.forEach(a => {
    const key = a.persona;
    if (!grupos[key]) grupos[key] = [];
    grupos[key].push(a);
  });

  // Para cada persona, construir periodos consolidados
  const periodos = [];
  Object.keys(grupos).forEach(persona => {
    const entradas = grupos[persona].sort((a, b) => a.inicio.localeCompare(b.inicio));
    // Merge entradas contiguas (Bizneo exporta un registro por día)
    const merged = [];
    entradas.forEach(e => {
      if (!merged.length) { merged.push({...e}); return; }
      const last = merged[merged.length-1];
      // Si el inicio de esta es igual o 1 día después del fin anterior, merge
      const lastFin = new Date(last.fin || last.inicio);
      const eIni    = new Date(e.inicio);
      const diff    = Math.round((eIni - lastFin) / 86400000);
      if (diff <= 1 && e.tipo === last.tipo) {
        last.fin = e.fin || e.inicio;
      } else {
        merged.push({...e});
      }
    });
    merged.forEach(m => {
      const finDate = new Date(m.fin || m.inicio); finDate.setHours(23,59,59,999);
      const iniDate = new Date(m.inicio); iniDate.setHours(0,0,0,0);
      const limite  = new Date(hoy.getTime() + VENTANA_DIAS * 86400000);
      // Filtrar: solo futuras o en curso dentro de la ventana
      if (finDate < hoy) return;
      if (iniDate > limite) return;
      periodos.push({ persona, inicio: m.inicio, fin: m.fin||m.inicio, tipo: m.tipo, esAdmin: m.estado === 'CONFIRMADA' && grupos[persona][0] });
    });
  });

  if (!periodos.length) return '';

  // Para cada periodo: calcular proyectos afectados y clasificar impacto
  const filas = [];
  periodos.forEach(per => {
    const proyPersona = proyectosDe(per.persona);
    const hits        = hitosEnAusencia(proyPersona, per.inicio, per.fin);

    // Clasificación
    let clasif = 'SIN_IMPACTO';
    if (hits.length > 0) {
      // Hay hito/entrega durante la ausencia → CONFLICTO
      clasif = 'CONFLICTO';
    } else if (proyPersona.length > 0) {
      // Tiene proyectos activos pero sin hito exacto en la ausencia → REVISAR
      clasif = 'REVISAR';
    }

    // En modo Alejandra: solo mostrar si CONFLICTO, o si algún proyecto tiene intervencion_ale
    if (modoAle) {
      const tieneAle = proyPersona.some(p =>
        (p.intervencion_ale||'').toLowerCase() === 'sí' ||
        (p.intervencion_ale||'').toLowerCase() === 'si'
      );
      if (clasif === 'SIN_IMPACTO' && !tieneAle) return;
    }

    // Duración en días laborables (aproximado: días naturales)
    const iniD = new Date(per.inicio);
    const finD = new Date(per.fin);
    const durDias = Math.max(1, Math.round((finD - iniD) / 86400000) + 1);

    // Días hasta inicio
    const diasHasta = Math.round((iniD - hoy) / 86400000);

    filas.push({ ...per, proyPersona, hits, clasif, durDias, diasHasta });
  });

  // Ordenar: CONFLICTO primero, luego REVISAR, luego por fecha inicio
  filas.sort((a, b) => {
    const o = {CONFLICTO:0, REVISAR:1, SIN_IMPACTO:2};
    const oc = (o[a.clasif]??2) - (o[b.clasif]??2);
    if (oc !== 0) return oc;
    return a.inicio.localeCompare(b.inicio);
  });

  if (!filas.length) return '';

  // Helpers de formato para ausencias
  function fmtAusDate(isoStr) {
    if (!isoStr) return '—';
    const [y,m,d] = isoStr.split('-');
    const meses = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return `${parseInt(d)} ${meses[parseInt(m)-1]}`;
  }

  function clasifBadge(c) {
    if (c === 'CONFLICTO')   return `<span style="font-size:9px;font-weight:700;color:#8b0000;text-transform:uppercase;letter-spacing:.4px;">● CONFLICTO</span>`;
    if (c === 'REVISAR')     return `<span style="font-size:9px;font-weight:700;color:#b06000;text-transform:uppercase;letter-spacing:.4px;">REVISAR</span>`;
    return `<span style="font-size:9px;color:var(--ink3);text-transform:uppercase;letter-spacing:.4px;">Sin impacto</span>`;
  }

  function hitosStr(hits) {
    if (!hits.length) return '—';
    return hits.map(h =>
      `<span style="color:${h.dias<=7?'#8b0000':'#b06000'};font-size:10.5px;">${h.proyecto} · ${h.label} (${fmtAusDate(h.fecha)})</span>`
    ).join('<br>');
  }

  const rows = filas.map(f => {
    const rangoStr = f.inicio === f.fin
      ? fmtAusDate(f.inicio)
      : `${fmtAusDate(f.inicio)}–${fmtAusDate(f.fin)}`;
    const durStr = f.durDias === 1 ? '1 día' : `${f.durDias} días`;
    const proyStr = f.proyPersona.length
      ? f.proyPersona.map(p => p.nombre).join(', ')
      : '—';
    const diasStr = f.diasHasta <= 0
      ? `<span style="color:#c00;font-weight:600;">En curso</span>`
      : f.diasHasta <= 7
        ? `<span style="color:#c00;font-weight:600;">${f.diasHasta}d</span>`
        : `<span style="color:var(--ink2);">${f.diasHasta}d</span>`;
    return `<tr style="border-top:1px solid var(--rule);">
      <td style="padding:6px 4px 6px 0;font-size:12px;font-weight:500;vertical-align:top;">${f.persona}</td>
      <td style="padding:6px 4px;font-size:11px;color:var(--ink3);vertical-align:top;">${rangoStr}<br><span style="font-size:10px;">${durStr}</span></td>
      <td style="padding:6px 4px;vertical-align:top;">${diasStr}</td>
      <td style="padding:6px 4px;vertical-align:top;">${clasifBadge(f.clasif)}</td>
      <td style="padding:6px 4px;font-size:10.5px;color:var(--ink2);vertical-align:top;">${hitosStr(f.hits)}</td>
      <td style="padding:6px 0 6px 4px;font-size:10px;color:var(--ink3);vertical-align:top;">${modoAle ? '' : f.proyPersona.length + ' proy.'}<br style="${modoAle?'display:none':''}"><span style="font-size:9.5px;${modoAle?'display:none':''}">${proyStr.length > 60 ? proyStr.slice(0,57)+'…' : proyStr}</span></td>
    </tr>`;
  });

  const tituloBloque = modoAle ? 'AUSENCIAS CON IMPACTO' : 'PRÓXIMAS AUSENCIAS Y COBERTURAS';
  const conflictos = filas.filter(f => f.clasif === 'CONFLICTO').length;
  const revisar    = filas.filter(f => f.clasif === 'REVISAR').length;
  const subNote = [
    conflictos ? `${conflictos} conflicto${conflictos!==1?'s':''}` : '',
    revisar    ? `${revisar} a revisar` : '',
  ].filter(Boolean).join(' · ') || `${filas.length} próxima${filas.length!==1?'s':''}`;

  const colsHead = modoAle
    ? `<th style="width:14%;">Persona</th><th style="width:16%;">Periodo</th><th style="width:9%;">Faltan</th><th style="width:14%;">Impacto</th><th style="width:47%;">Entregas/hitos durante ausencia</th>`
    : `<th style="width:12%;">Persona</th><th style="width:14%;">Periodo</th><th style="width:8%;">Faltan</th><th style="width:12%;">Impacto</th><th style="width:30%;">Hitos durante ausencia</th><th style="width:24%;">Proyectos asignados</th>`;

  const bordColor = conflictos > 0 ? '#8b0000' : '#b06000';

  return `<div id="bloque-ausencias" class="panel" style="background:var(--bg2);border-left:3px solid ${bordColor};">
    <div class="panel-head">
      <span class="eyebrow" style="color:${bordColor};">${tituloBloque}</span>
      <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${subNote} · próximos 60 días</span>
    </div>
    <div class="tbl-wrap"><table class="tbl" style="width:100%;">
      <thead><tr>${colsHead}</tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table></div>
  </div>`;
}

/* ── Render Javi — CENTRO DE CONTROL ──────────────────────── */
function renderJavi() {
  const todos = (MASTER_DATA||[]).map(enrich);
  const sem   = hoySemana();

  const GRUPOS = [
    { level:0, id:'javi-alerta',     label:'● ALERTA',        cls:'tag-crit', bg:BG_ALERTA,     borde:BORDE_ALERTA,    withGantt:true  },
    { level:1, id:'javi-atencion',   label:'● ATENCIÓN',      cls:'tag-alto', bg:BG_ATENCION,   borde:BORDE_ATENCION,  withGantt:true  },
    { level:2, id:'javi-info',       label:'● INFO FALTANTE', cls:'tag-med',  bg:BG_INFO,       borde:BORDE_INFO,      withGantt:false },
    { level:3, id:'javi-controlado', label:'● CONTROLADO',    cls:'tag-baj',  bg:BG_CONTROLADO, borde:BORDE_CONTROLADO,withGantt:false },
  ];

  GRUPOS.forEach(g => { g.projs = todos.filter(p => atLevel(p) === g.level); });

  // Pre-calcular si habrá bloque de ausencias para el índice
  const _ausJaviLen = (() => {
    const aus = (typeof AUSENCIAS_EQUIPO !== 'undefined') ? (AUSENCIAS_EQUIPO || []) : [];
    const hoyTmp = new Date(); hoyTmp.setHours(0,0,0,0);
    const limite = new Date(hoyTmp.getTime() + 60 * 86400000);
    return aus.filter(a => {
      const fin = new Date(a.fin||a.inicio); fin.setHours(23,59,59,999);
      const ini = new Date(a.inicio); ini.setHours(0,0,0,0);
      return fin >= hoyTmp && ini <= limite;
    }).length;
  })();

  const indiceHtml = `
    <div class="idx-nav" style="margin-bottom:20px;">
      ${GRUPOS.map(g => indexBtn(g.id, g.label, g.bg, g.borde, g.projs.length)).join('')}
      ${_ausJaviLen ? indexBtn('bloque-ausencias', 'AUSENCIAS', 'var(--bg2)', '#b06000', _ausJaviLen) : ''}
    </div>`;

  let html = `<div class="view-head">
    <div>
      <div class="view-title">CENTRO DE CONTROL</div>
      <div class="view-sub">${sem} · ${todos.length} proyectos</div>
    </div>
  </div>
  ${indiceHtml}`;

  /* Secciones del ciclo semanal — antes de los grupos de estado */
  html += renderCicloSemanalJavi();

  GRUPOS.forEach(g => {
    if (!g.projs.length) return;
    html += `<div id="${g.id}" class="panel" style="background:${g.bg};border-left:3px solid ${g.borde};">
      <div class="panel-head">
        <span class="eyebrow">${tagHtml(g.cls, g.label)}&ensp;<span style="font-weight:300;color:var(--ink3);">${g.projs.length}</span></span>
      </div>
      ${g.projs.map(p => projCard(p, {gantt: g.withGantt})).join('')}
    </div>`;
  });

  /* Bloque de ausencias — al final del centro de control */
  const ausHtml = renderAusenciasPendientes(false);
  if (ausHtml) html += ausHtml;

  document.getElementById('view').innerHTML = html;
}

/* ── Render Persona ──────────────────────────────────────── */
function renderPersona(nombre) {
  const todos = (MASTER_DATA||[]).filter(p => (p.equipo||[]).includes(nombre)).map(enrich);
  const sem   = hoySemana();

  const prioridad      = todos.filter(p => atLevel(p) <= 1).sort((a,b) => atLevel(a)-atLevel(b));
  const prioIds        = new Set(prioridad.map(p => p.id));
  const estaSemana     = todos.filter(p => !prioIds.has(p.id) && projHasActivityThisWeek(p));
  const estaIds        = new Set(estaSemana.map(p => p.id));
  const otrosProyectos = todos.filter(p => !prioIds.has(p.id) && !estaIds.has(p.id));

  // ── TO-DO: proyectos con atención elevada que tienen acción concreta ──
  const _todoNiveles = new Set(['ATENCIÓN MÁXIMA','ATENCIÓN MAXIMA','ALERTA','ATENCIÓN ALTA']);
  const todoItems = todos
    .filter(p => {
      const niv = (p.atencion||'').trim().toUpperCase();
      return _todoNiveles.has(niv) && p.obs && p.obs.trim() && p.obs.trim() !== '—';
    })
    .sort((a,b) => atLevel(a) - atLevel(b));

  let todoHtml = '';
  if (todoItems.length) {
    const nivelColor = niv => {
      const n = (niv||'').trim().toUpperCase();
      if (n.includes('MÁXIMA') || n.includes('MAXIMA')) return '#c0392b';
      if (n === 'ALERTA')   return '#e67e22';
      return '#c8991a';
    };
    // Mapa global para recuperar metadatos del check sin incrustarlos en HTML
    if (!window._sbTodoMeta) window._sbTodoMeta = {};
    const rows = todoItems.map(p => {
      const acciones = p.obs.split(/[\u00B7\n]/).map(a => a.trim()).filter(Boolean);
      return acciones.map((a, i) => {
        const raw = (nombre + '|' + p.nombre + '|' + a).slice(0,120);
        const checkKey = btoa(unescape(encodeURIComponent(raw))).replace(/[^a-zA-Z0-9]/g,'').slice(0,32);
        window._sbTodoMeta[checkKey] = { responsable: nombre, proyecto: p.nombre, accion: a };
        return `
        <div id="todo-row-${checkKey}" style="display:flex;align-items:center;gap:10px;padding:5px 0;${i > 0 ? 'padding-left:110px;' : ''}border-bottom:1px solid rgba(0,0,0,0.05);">
          ${i === 0 ? `<span style="font-size:10px;font-weight:600;color:${nivelColor(p.atencion)};min-width:100px;letter-spacing:.04em;text-transform:uppercase;flex-shrink:0;">${p.nombre}</span>` : '<span style="min-width:100px;flex-shrink:0;"></span>'}
          <input type="checkbox" id="chk-${checkKey}"
            style="width:15px;height:15px;flex-shrink:0;cursor:pointer;accent-color:#4a2020;"
            onchange="sbToggleTodoCheck(this,'${checkKey}')">
          <label for="chk-${checkKey}" id="lbl-${checkKey}"
            style="font-size:13px;color:var(--ink1);flex:1;cursor:pointer;">— ${a}</label>
        </div>`;
      }).join('');
    }).join('');
    todoHtml = `
    <div style="background:#fafaf8;border:1px solid #e8e4dc;border-radius:8px;padding:14px 18px;margin-bottom:18px;">
      <div style="font-size:10px;font-weight:700;letter-spacing:.08em;color:var(--ink3);text-transform:uppercase;margin-bottom:8px;">TO-DO · MÍNIMOS ESTA SEMANA</div>
      ${rows}
    </div>`;
  }

  const indiceHtml = `
    <div class="idx-nav" style="margin-bottom:20px;">
      ${indexBtn('sec-PRIORIDAD',       '● PRIORIDAD',       BG_ALERTA,   BORDE_ALERTA,   prioridad.length)}
      ${indexBtn('sec-ESTA-SEMANA',     'ESTA SEMANA',       BG_SEMANA,   BORDE_SEMANA,   estaSemana.length)}
      ${indexBtn('sec-OTROS-PROYECTOS', 'OTROS PROYECTOS',   BG_OTROS,    BORDE_OTROS,    otrosProyectos.length)}
    </div>`;

  let html = `<div class="view-head">
    <div>
      <div class="view-title">${nombre}</div>
      <div class="view-sub">${todos.length} proyecto${todos.length!==1?'s':''}</div>
    </div>
  </div>
  ${todoHtml}${indiceHtml}`;

  if (prioridad.length) {
    html += `<div id="sec-PRIORIDAD" class="panel" style="background:${BG_ALERTA};border-left:3px solid ${BORDE_ALERTA};">
      <div class="panel-head">${tagHtml('tag-crit','● PRIORIDAD')}&ensp;<span style="font-weight:300;color:var(--ink3);">${prioridad.length}</span></div>
      ${prioridad.map(p => projCard(p, {gantt:true})).join('')}
    </div>`;
  }

  if (estaSemana.length) {
    html += `<div id="sec-ESTA-SEMANA" class="panel" style="background:${BG_SEMANA};border-left:3px solid ${BORDE_SEMANA};">
      <div class="panel-head"><span class="eyebrow">ESTA SEMANA · ${sem}</span></div>
      ${estaSemana.map(p => projCard(p, {gantt:true})).join('')}
    </div>`;
  }

  if (otrosProyectos.length) {
    html += `<div id="sec-OTROS-PROYECTOS" class="panel" style="background:${BG_OTROS};border-left:3px solid ${BORDE_OTROS};">
      <div class="panel-head"><span class="eyebrow">OTROS PROYECTOS · ${otrosProyectos.length}</span></div>
      ${otrosProyectos.map(p => projCard(p, {gantt:true})).join('')}
    </div>`;
  }

  if (!todos.length) {
    html += '<p class="panel-note" style="margin-top:20px;">Sin proyectos asignados.</p>';
  }

  document.getElementById('view').innerHTML = html;
}

/* ── Exportar ─────────────────────────────────────────────── */
function exportar() {
  const hoy  = new Date().toLocaleDateString('es-ES');
  const sem  = hoySemana();
  const lines = [`POMBO ESTUDIO — ${hoy} (${sem})`, '='.repeat(50), ''];

  ['VIVIENDA','RESTAURANTES','HOTELES'].forEach(dpto => {
    const ps = (MASTER_DATA||[]).filter(p => (p.dpto||'').toUpperCase().includes(dpto.slice(0,-1)||dpto));
    if (!ps.length) return;
    lines.push(`\n── ${dpto} (${ps.length}) ──`);
    ps.forEach(p => {
      const g = globalOf(p.id);
      lines.push(`  ${p.nombre}`);
      if (g?.atencion)     lines.push(`    ${g.atencion}`);
      if (g?.proximo_hito) lines.push(`    → ${g.proximo_hito}${g.fecha_hito?' ('+g.fecha_hito+')':''}`);
      if (g?.bloqueador)   lines.push(`    ⚠ ${g.bloqueador}`);
    });
  });

  const blob = new Blob([lines.join('\n')], {type:'text/plain;charset=utf-8'});
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  a.download = `pombo_${(sem||'export').replace('/','_')}.txt`;
  a.click();
}

/* ── CSS dinámico ─────────────────────────────────────────── */
function injectStyles() {
  const css = `
    /* Botón VER con fondo corporativo */
    .btn-ver {
      font-size:10.5px;font-weight:600;letter-spacing:.07em;
      padding:5px 12px;white-space:nowrap;flex-shrink:0;
      background:var(--burg,#4a2020);color:#fff;
      border:none;border-radius:4px;cursor:pointer;
      transition:opacity .15s;
    }
    .btn-ver:hover { opacity:.82; }

    /* Índice de navegación */
    .idx-nav {
      display:flex;flex-wrap:wrap;gap:8px;
    }
    .idx-btn {
      font-size:10.5px;font-weight:600;letter-spacing:.07em;
      padding:5px 13px;border-radius:4px;text-decoration:none;
      transition:opacity .15s;
    }
    .idx-btn:hover { opacity:.75; }

    /* Paneles */
    .panel { margin-bottom:16px;border-radius:6px;padding:14px 16px; }
    .panel-note { font-size:12px;color:var(--ink3);padding:8px 0; }

    /* Modal */
    .modal-section { margin-bottom:16px;padding-bottom:14px;border-bottom:1px solid var(--line); }
    .modal-section:last-child { border-bottom:none; }
    .modal-section-label {
      font-size:9.5px;font-weight:700;letter-spacing:.1em;
      text-transform:uppercase;color:var(--ink3);margin-bottom:8px;
    }

    /* Tab groups */
    .tab-group { display:inline-flex; }

    /* Scroll en modal en pantallas pequeñas */
    @media (max-width:780px) {
      .modal > .modal-body { grid-template-columns:1fr !important; }
      .modal > .modal-body > div:nth-child(2) { border-left:none !important; padding-left:0 !important; border-top:1px solid var(--line); padding-top:16px; }
    }
  `;
  const el = document.createElement('style');
  el.textContent = css;
  document.head.appendChild(el);
}

/* ── Eventos ──────────────────────────────────────────────── */
function wireEvents() {
  document.getElementById('tabs')?.addEventListener('click', e => {
    const b = e.target.closest('.tab');
    if (b) activateTab(b.dataset.tab);
  });

  document.getElementById('view')?.addEventListener('click', e => {
    const open = e.target.closest('[data-open]');
    if (open) { openModal(open.dataset.open); return; }
  });

  document.getElementById('export-btn')?.addEventListener('click', exportar);
  document.addEventListener('keydown', e => { if (e.key==='Escape') closeModal(); });
}

/* ── Init ─────────────────────────────────────────────────── */
function init() {
  injectStyles();
  buildIndexes();
  buildTabs();
  wireEvents();
  activateTab('alejandra');  // Alejandra es la pestaña inicial

  // week-badge → fecha actual del sistema (dinámica, calculada en el cliente)
  const wb = document.getElementById('week-badge');
  if (wb) {
    const ahora = new Date();
    const meses = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    wb.textContent = `Hoy: ${ahora.getDate()} ${meses[ahora.getMonth()]} ${ahora.getFullYear()}`;
  }

  // update-badge → fecha de modificación del Excel (estática, viene de META)
  const ub = document.getElementById('update-badge');
  if (ub && META?.updated) ub.textContent = 'Datos: ' + META.updated;
}

/* ═══════════════════════════════════════════════════════════
   MÓDULO SUPABASE — Backend persistente
   Tablas: todos, comentarios, aprobaciones, actividad, config
   ═══════════════════════════════════════════════════════════ */

const SB = {
  url: 'https://jbntfrdosvzpfbsqpjne.supabase.co',
  key: 'sb_publishable_gmTWuPBOxvzUG_3CQCPDMQ_NtkEJg7b',
  WORKER: 'https://apds-email.javierjimenezcisneros.workers.dev/',

  _h() {
    return { 'Content-Type':'application/json', 'apikey': this.key };
  },

  async get(tabla, params='') {
    try {
      const r = await fetch(`${this.url}/rest/v1/${tabla}?${params}`, { headers: this._h() });
      if (!r.ok) return [];
      return await r.json();
    } catch { return []; }
  },

  async post(tabla, data) {
    try {
      const r = await fetch(`${this.url}/rest/v1/${tabla}`, {
        method: 'POST',
        headers: { ...this._h(), 'Prefer': 'return=representation' },
        body: JSON.stringify(data)
      });
      if (!r.ok) return null;
      const j = await r.json();
      return Array.isArray(j) ? j[0] : j;
    } catch { return null; }
  },

  async patch(tabla, id, data) {
    try {
      const r = await fetch(`${this.url}/rest/v1/${tabla}?id=eq.${id}`, {
        method: 'PATCH',
        headers: { ...this._h(), 'Prefer': 'return=representation' },
        body: JSON.stringify(data)
      });
      if (!r.ok) return null;
      const j = await r.json();
      return Array.isArray(j) ? j[0] : j;
    } catch { return null; }
  },

  async notificar(tipo, proyecto, autor, texto) {
    try {
      await fetch(this.WORKER, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, proyecto, autor, texto })
      });
    } catch { /* silencioso */ }
  }
};

/* ── Quién está usando la app ahora mismo ──────────────────── */

/* ══════════════════════════════════════════════════════════
   PIN DEL PM (barrera ligera: evita clics ajenos, no protege la API)
   Solo se guarda la huella SHA-256, no el PIN.
   ══════════════════════════════════════════════════════════ */
const SB_PIN_HASH = 'f6559aa1316cdb9dac847a05e5bd9ce7a980faae3bb658a2f619f4b0b1822413';

function sbPmDesbloqueado() {
  try { return sessionStorage.getItem('sb_pm') === '1'; } catch { return window._sbPm === true; }
}

async function sbHash(txt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2,'0')).join('');
}

function sbPedirPin(onOk, onCancel) {
  if (document.getElementById('sb-pin-bg')) return;
  const bg = document.createElement('div');
  bg.id = 'sb-pin-bg';
  bg.style.cssText = 'position:fixed;inset:0;background:rgba(40,25,25,.55);z-index:9999;display:flex;align-items:center;justify-content:center;';
  bg.innerHTML = `
    <div style="background:var(--bg1,#fff);padding:24px 28px;border-radius:8px;width:290px;box-shadow:0 8px 30px rgba(0,0,0,.25);">
      <div style="font-size:10px;font-weight:700;letter-spacing:.1em;color:var(--ink3);margin-bottom:10px;">ACCESO PM</div>
      <input id="sb-pin-in" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN"
        style="width:100%;font-size:16px;padding:8px;border:1px solid var(--line);border-radius:4px;box-sizing:border-box;">
      <div id="sb-pin-err" style="font-size:11px;color:#c0392b;min-height:16px;margin-top:6px;"></div>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <button id="sb-pin-ok" style="flex:1;font-size:12px;padding:7px;background:var(--burg,#4a2020);color:#fff;border:none;border-radius:4px;cursor:pointer;">Entrar</button>
        <button id="sb-pin-no" style="font-size:12px;padding:7px 12px;background:transparent;border:1px solid var(--line);border-radius:4px;cursor:pointer;color:var(--ink3);">Cancelar</button>
      </div>
    </div>`;
  document.body.appendChild(bg);
  const inp = document.getElementById('sb-pin-in');
  inp.focus();
  const cerrar = () => bg.remove();
  const intentar = async () => {
    const h = await sbHash(inp.value.trim());
    if (h === SB_PIN_HASH) {
      try { sessionStorage.setItem('sb_pm','1'); } catch { window._sbPm = true; }
      cerrar(); onOk && onOk();
    } else {
      document.getElementById('sb-pin-err').textContent = 'PIN incorrecto';
      inp.value = ''; inp.focus();
    }
  };
  document.getElementById('sb-pin-ok').onclick = intentar;
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') intentar(); });
  document.getElementById('sb-pin-no').onclick = () => { cerrar(); onCancel && onCancel(); };
}

/* ══════════════════════════════════════════════════════════
   CIERRE DE CICLO (global, tras la reunión del viernes)
   Guarda la fecha de corte en config y reinicia los checks de TO-DO.
   ══════════════════════════════════════════════════════════ */
async function sbCerrarCiclo() {
  if (!sbPmDesbloqueado()) return;
  if (!confirm('¿Cerrar el ciclo semanal?\n\n- Los comentarios informativos actuales pasan al histórico.\n- Se reinician los checks de TO-DO.\n- Las solicitudes pendientes NO se tocan.')) return;
  const ahora = new Date().toISOString();
  try {
    await fetch(`${SB.url}/rest/v1/config`, {
      method: 'POST',
      headers: { ...SB._h(), 'Prefer': 'resolution=merge-duplicates' },
      body: JSON.stringify({ clave: 'ciclo_inicio', valor: ahora })
    });
    await fetch(`${SB.url}/rest/v1/config?clave=like.todocheck_%25`, {
      method: 'PATCH',
      headers: SB._h(),
      body: JSON.stringify({ valor: '0' })
    });
  } catch { alert('No se pudo cerrar el ciclo. Inténtalo de nuevo.'); return; }
  const b = document.getElementById('sb-cierre-msg');
  if (b) b.textContent = 'Ciclo cerrado ' + new Date().toLocaleString('es-ES',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
}

function sbInyectarCierreCiclo() {
  const view = document.getElementById('view');
  if (!view || document.getElementById('sb-cierre-bar') || !sbPmDesbloqueado()) return;
  view.insertAdjacentHTML('afterbegin', `
    <div id="sb-cierre-bar" style="display:flex;align-items:center;gap:12px;justify-content:flex-end;margin:0 0 10px;">
      <span id="sb-cierre-msg" style="font-size:11px;color:var(--ink3);"></span>
      <button onclick="sbCerrarCiclo()"
        style="font-size:11px;padding:5px 12px;border:1px solid var(--line);border-radius:4px;background:transparent;cursor:pointer;color:var(--ink2);">Cerrar ciclo del viernes</button>
    </div>`);
}

function sbUsuarioActual() {
  // Se determina por la pestaña activa: si eres Javier → 'PM'
  // Si eres una persona del equipo → tu nombre
  const tab = document.querySelector('.tab.active')?.dataset?.tab;
  if (!tab || tab === 'alejandra' || tab === 'javier' || tab === 'javi') return 'PM';
  return tab.charAt(0).toUpperCase() + tab.slice(1);
}

/* ══════════════════════════════════════════════════════════
   TO-DOS POR PERSONA (pestaña individual)
   Muestra las tareas asignadas en Supabase a esta persona
   ══════════════════════════════════════════════════════════ */

async function sbRenderTodosPersona(nombre, contenedorId) {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;

  contenedor.innerHTML = '<div style="font-size:12px;color:var(--ink3);padding:8px 0;">Cargando tareas…</div>';

  const todos = await SB.get('todos',
    `responsable=eq.${encodeURIComponent(nombre)}&estado=neq.COMPLETADA&order=prioridad.asc,fecha_limite.asc`
  );

  if (!todos.length) {
    contenedor.innerHTML = '<div style="font-size:12px;color:var(--ink3);padding:8px 0;">Sin tareas pendientes asignadas.</div>';
    return;
  }

  const colPrioridad = { URGENTE:'#c0392b', ALTA:'#e67e22', NORMAL:'#2a7a3a', BAJA:'#888' };
  const colEstado    = { PENDIENTE:'#888', EN_CURSO:'#2a7a3a', BLOQUEADA:'#c0392b', ARRASTRADA:'#e67e22' };

  const rows = todos.map(t => `
    <div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line);"
         data-todo-id="${t.id}">
      <span style="font-size:10px;font-weight:700;color:${colPrioridad[t.prioridad]||'#888'};min-width:54px;padding-top:2px;text-transform:uppercase;">${t.prioridad}</span>
      <div style="flex:1;min-width:0;">
        <div style="font-size:13px;color:var(--ink1);font-weight:500;">${t.descripcion}</div>
        <div style="font-size:11px;color:var(--ink3);margin-top:2px;">${t.proyecto}${t.fecha_limite?' · '+t.fecha_limite:''}</div>
        ${t.notas?`<div style="font-size:11px;color:var(--ink2);margin-top:3px;font-style:italic;">${t.notas}</div>`:''}
      </div>
      <span style="font-size:10px;font-weight:600;color:${colEstado[t.estado]||'#888'};white-space:nowrap;">${t.estado.replace('_',' ')}</span>
      <div style="display:flex;gap:4px;flex-shrink:0;">
        ${t.estado !== 'EN_CURSO' ? `<button onclick="sbCambiarEstadoTodo('${t.id}','EN_CURSO','${nombre}','${contenedorId}')"
          style="font-size:10px;padding:3px 8px;border:1px solid var(--line);border-radius:3px;background:var(--bg2);cursor:pointer;color:var(--ink2);">▶ Iniciar</button>` : ''}
        <button onclick="sbCambiarEstadoTodo('${t.id}','COMPLETADA','${nombre}','${contenedorId}')"
          style="font-size:10px;padding:3px 8px;border:1px solid #2a7a3a;border-radius:3px;background:#f0faf2;cursor:pointer;color:#2a7a3a;">✓ Hecho</button>
      </div>
    </div>`).join('');

  contenedor.innerHTML = `
    <div style="font-size:10px;font-weight:700;letter-spacing:.08em;color:var(--ink3);text-transform:uppercase;margin-bottom:8px;">
      MIS TAREAS · ${todos.length} pendiente${todos.length!==1?'s':''}
    </div>
    ${rows}
    <div style="margin-top:10px;">
      <button onclick="sbFormNuevaTarea('${nombre}','${contenedorId}')"
        style="font-size:11px;padding:5px 12px;border:1px dashed var(--line);border-radius:4px;background:transparent;cursor:pointer;color:var(--ink3);">+ Añadir tarea</button>
    </div>`;
}

async function sbCambiarEstadoTodo(id, nuevoEstado, responsable, contenedorId) {
  await SB.patch('todos', id, { estado: nuevoEstado, updated_by: responsable });
  await sbRenderTodosPersona(responsable, contenedorId);
}

function sbFormNuevaTarea(responsable, contenedorId) {
  // Formulario inline simple
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;

  // Proyectos disponibles para este responsable
  const proyectos = (MASTER_DATA||[])
    .filter(p => (p.equipo||[]).includes(responsable))
    .map(p => `<option value="${p.nombre}">${p.nombre}</option>`).join('');

  const formId = 'sb-form-tarea-' + Math.random().toString(36).slice(2,7);
  const div = document.createElement('div');
  div.id = formId;
  div.style.cssText = 'margin-top:10px;padding:12px;background:var(--bg2);border-radius:6px;border:1px solid var(--line);';
  div.innerHTML = `
    <div style="font-size:11px;font-weight:600;color:var(--ink2);margin-bottom:8px;">NUEVA TAREA</div>
    <select id="${formId}-proy" style="width:100%;font-size:12px;padding:5px;margin-bottom:6px;border:1px solid var(--line);border-radius:3px;background:var(--bg1);">
      <option value="">— Proyecto —</option>${proyectos}
    </select>
    <textarea id="${formId}-desc" placeholder="Descripción de la tarea…"
      style="width:100%;font-size:12px;padding:5px;height:54px;border:1px solid var(--line);border-radius:3px;resize:vertical;background:var(--bg1);box-sizing:border-box;"></textarea>
    <div style="display:flex;gap:6px;margin-top:6px;">
      <select id="${formId}-prio" style="font-size:11px;padding:4px;border:1px solid var(--line);border-radius:3px;background:var(--bg1);">
        <option value="NORMAL">Normal</option>
        <option value="ALTA">Alta</option>
        <option value="URGENTE">Urgente</option>
        <option value="BAJA">Baja</option>
      </select>
      <input id="${formId}-fecha" type="date" style="font-size:11px;padding:4px;border:1px solid var(--line);border-radius:3px;background:var(--bg1);">
      <button onclick="sbGuardarTarea('${formId}','${responsable}','${contenedorId}')"
        style="font-size:11px;padding:4px 12px;background:var(--burg,#4a2020);color:#fff;border:none;border-radius:3px;cursor:pointer;">Guardar</button>
      <button onclick="document.getElementById('${formId}').remove()"
        style="font-size:11px;padding:4px 10px;background:transparent;border:1px solid var(--line);border-radius:3px;cursor:pointer;color:var(--ink3);">✕</button>
    </div>`;
  contenedor.appendChild(div);
}

async function sbGuardarTarea(formId, responsable, contenedorId) {
  const proy  = document.getElementById(formId+'-proy')?.value;
  const desc  = document.getElementById(formId+'-desc')?.value?.trim();
  const prio  = document.getElementById(formId+'-prio')?.value || 'NORMAL';
  const fecha = document.getElementById(formId+'-fecha')?.value || null;

  if (!proy || !desc) { alert('Indica proyecto y descripción.'); return; }

  await SB.post('todos', {
    proyecto: proy, responsable, descripcion: desc,
    prioridad: prio, fecha_limite: fecha || null,
    estado: 'PENDIENTE', origen: 'RESPONSABLE',
    updated_by: responsable
  });

  document.getElementById(formId)?.remove();
  await sbRenderTodosPersona(responsable, contenedorId);
}

/* ══════════════════════════════════════════════════════════
   COMENTARIOS POR PROYECTO
   ══════════════════════════════════════════════════════════ */

async function sbRenderComentarios(proyectoNombre, contenedorId) {
  const contenedor = document.getElementById(contenedorId);
  if (!contenedor) return;

  contenedor.innerHTML = '<div style="font-size:12px;color:var(--ink3);padding:4px 0;">Cargando…</div>';

  const cfgCiclo = await SB.get('config', 'clave=eq.ciclo_inicio');
  const corte = (cfgCiclo && cfgCiclo[0] && cfgCiclo[0].valor) ? new Date(cfgCiclo[0].valor) : null;

  const comentarios = await SB.get('comentarios',
    `proyecto=eq.${encodeURIComponent(proyectoNombre)}&order=created_at.desc&limit=60`
  );

  const usuario = sbUsuarioActual();
  const esPM    = usuario === 'PM' && sbPmDesbloqueado();

  const renderC = (c) => {
    const fecha = new Date(c.created_at).toLocaleDateString('es-ES',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
    const esSolicitud = c.tipo === 'SOLICITUD';
    const colTipo = esSolicitud ? '#c8991a' : '#2a7a3a';
    const labelTipo = esSolicitud ? 'SOLICITUD' : 'INFO';

    let botonesPM = '';
    if (esPM && esSolicitud && (c.estado_revision === 'PENDIENTE' || c.estado_revision === 'MAS_INFO')) {
      botonesPM = `
        <div style="display:flex;gap:6px;margin-top:8px;">
          <button onclick="sbDecision('${c.id}','APROBADO','${proyectoNombre}','${contenedorId}')"
            style="font-size:10px;padding:3px 10px;background:#f0faf2;border:1px solid #2a7a3a;border-radius:3px;cursor:pointer;color:#2a7a3a;font-weight:600;">✓ APROBAR</button>
          <button onclick="sbDecision('${c.id}','RECHAZADO','${proyectoNombre}','${contenedorId}')"
            style="font-size:10px;padding:3px 10px;background:#fef5f5;border:1px solid #c0392b;border-radius:3px;cursor:pointer;color:#c0392b;font-weight:600;">✕ RECHAZAR</button>
          <button onclick="sbDecision('${c.id}','MAS_INFO','${proyectoNombre}','${contenedorId}')"
            style="font-size:10px;padding:3px 10px;background:#fafaf8;border:1px solid #888;border-radius:3px;cursor:pointer;color:#555;">? MÁS INFO</button>
        </div>`;
    }

    window._sbCom = window._sbCom || {};
    window._sbCom[c.id] = { texto: c.texto, autor: c.autor, tipo: c.tipo, estado: c.estado_revision, proyecto: proyectoNombre };
    const editable = c.estado_revision !== 'APROBADO' && c.estado_revision !== 'RECHAZADO';
    const editLink = editable
      ? `<a onclick="sbEditarComentario('${c.id}','${contenedorId}')" style="font-size:10px;color:var(--ink3);cursor:pointer;text-decoration:underline;display:inline-block;margin-top:4px;">Editar</a>`
      : '';

    const estadoBadge = (c.estado_revision === 'APROBADO' || c.estado_revision === 'RECHAZADO')
      ? '<span style="font-size:9px;background:#e8f5e9;color:#2a7a3a;padding:1px 6px;border-radius:3px;margin-left:6px;">'+c.estado_revision+'</span>'
      : (c.estado_revision === 'PENDIENTE' ? '<span style="font-size:9px;background:#fff8e1;color:#c8991a;padding:1px 6px;border-radius:3px;margin-left:6px;">PENDIENTE PM</span>' : '');

    return `
      <div id="com-${c.id}" style="padding:10px 0;border-bottom:1px solid var(--line);">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <span style="font-size:9px;font-weight:700;color:${colTipo};letter-spacing:.08em;">${labelTipo}</span>
          <span style="font-size:11px;font-weight:600;color:var(--ink1);">${sbEsc(c.autor)}</span>
          <span style="font-size:10px;color:var(--ink3);">${fecha}</span>
          ${estadoBadge}
        </div>
        <div style="font-size:13px;color:var(--ink1);line-height:1.5;white-space:pre-wrap;">${sbEsc(c.texto)}</div>
        ${editLink}
        ${botonesPM}
        ${c.decision_texto ? `<div style="font-size:11px;color:var(--ink3);margin-top:6px;padding:6px 8px;background:var(--bg2);border-radius:3px;">→ ${c.decision_texto}</div>` : ''}
      </div>`;
  };

  const esHist  = c => c.estado_revision === 'APROBADO' || c.estado_revision === 'RECHAZADO'
    || (c.tipo !== 'SOLICITUD' && corte && new Date(c.created_at) < corte);
  const activos = comentarios.filter(c => !esHist(c));
  const hist    = comentarios.filter(c => esHist(c) && c.estado_revision !== 'RECHAZADO');

  const renderH = (c) => renderC(c).replace(/(<div style="font-size:13px[^>]*>[^<]*<\/div>)/,
    '$1' + (c.estado_revision === 'APROBADO'
      ? '<div style="font-size:11px;color:#c8991a;margin-top:4px;">Pendiente de volcar al Excel</div>' : ''));

  const listaHtml = activos.length
    ? activos.map(renderC).join('')
    : '<div style="font-size:12px;color:var(--ink3);padding:8px 0;">Sin comentarios activos.</div>';

  const histHtml = hist.length
    ? `<details style="margin-top:10px;">
         <summary style="font-size:11px;color:var(--ink3);cursor:pointer;">Histórico (${hist.length})</summary>
         ${hist.map(renderH).join('')}
       </details>`
    : '';

  contenedor.innerHTML = `
    <div style="font-size:10px;font-weight:700;letter-spacing:.08em;color:var(--ink3);text-transform:uppercase;margin-bottom:8px;">
      COMENTARIOS E INCIDENCIAS
    </div>
    ${listaHtml}
    ${histHtml}
    <div style="margin-top:12px;">
      <button onclick="sbFormComentario('${proyectoNombre}','${contenedorId}','INFO')"
        style="font-size:11px;padding:5px 10px;border:1px solid var(--line);border-radius:4px;background:transparent;cursor:pointer;color:var(--ink2);margin-right:6px;">+ Información</button>
      <button onclick="sbFormComentario('${proyectoNombre}','${contenedorId}','SOLICITUD')"
        style="font-size:11px;padding:5px 10px;border:1px solid #c8991a;border-radius:4px;background:#fffbf0;cursor:pointer;color:#c8991a;">⚑ Solicitud al PM</button>
    </div>`;
}

function sbFormComentario(proyecto, contenedorId, tipo) {
  const formId = 'sb-form-com-' + Math.random().toString(36).slice(2,7);
  const esSolicitud = tipo === 'SOLICITUD';
  const div = document.createElement('div');
  div.id = formId;
  div.style.cssText = 'margin-top:10px;padding:12px;background:var(--bg2);border-radius:6px;border:1px solid var(--line);';
  div.innerHTML = `
    <div style="font-size:11px;font-weight:600;color:${esSolicitud?'#c8991a':'#2a7a3a'};margin-bottom:8px;">
      ${esSolicitud ? '⚑ NUEVA SOLICITUD AL PM' : '+ INFORMACIÓN / INCIDENCIA'}
    </div>
    <input id="${formId}-autor" placeholder="Tu nombre…"
      style="width:100%;font-size:12px;padding:5px;margin-bottom:6px;border:1px solid var(--line);border-radius:3px;background:var(--bg1);box-sizing:border-box;">
    <textarea id="${formId}-texto" placeholder="${esSolicitud?'Describe la solicitud o decisión que necesitas…':'Describe la incidencia o información…'}"
      style="width:100%;font-size:12px;padding:5px;height:64px;border:1px solid var(--line);border-radius:3px;resize:vertical;background:var(--bg1);box-sizing:border-box;"></textarea>
    <div style="display:flex;gap:6px;margin-top:6px;">
      <button onclick="sbGuardarComentario('${formId}','${proyecto}','${tipo}','${contenedorId}')"
        style="font-size:11px;padding:4px 12px;background:var(--burg,#4a2020);color:#fff;border:none;border-radius:3px;cursor:pointer;">Enviar</button>
      <button onclick="document.getElementById('${formId}').remove()"
        style="font-size:11px;padding:4px 10px;background:transparent;border:1px solid var(--line);border-radius:3px;cursor:pointer;color:var(--ink3);">✕</button>
    </div>`;
  document.getElementById(contenedorId).appendChild(div);
}

async function sbGuardarComentario(formId, proyecto, tipo, contenedorId) {
  const autor = document.getElementById(formId+'-autor')?.value?.trim();
  const texto = document.getElementById(formId+'-texto')?.value?.trim();
  if (!autor || !texto) { alert('Rellena nombre y texto.'); return; }

  const esSolicitud = tipo === 'SOLICITUD';
  const com = await SB.post('comentarios', {
    proyecto, autor, texto, tipo,
    requiere_aprobacion: esSolicitud,
    estado_revision: esSolicitud ? 'PENDIENTE' : null
  });

  if (esSolicitud && com) {
    // Notificar al PM por email
    await SB.notificar('nueva_solicitud', proyecto, autor, texto);
  }

  document.getElementById(formId)?.remove();
  await sbRenderComentarios(proyecto, contenedorId);
}

async function sbDecision(comentarioId, decision, proyecto, contenedorId) {
  const labels = { APROBADO:'✓ Aprobado', RECHAZADO:'✕ Rechazado', MAS_INFO:'Se solicita más información' };
  const texto  = labels[decision] || decision;

  // Registrar en aprobaciones
  await SB.post('aprobaciones', {
    comentario_id: comentarioId,
    decision,
    decidido_por: 'PM',
    respuesta: texto
  });

  // Marcar comentario como resuelto
  await SB.patch('comentarios', comentarioId, {
    estado_revision: decision
  });

  // Notificar (para futura extensión)
  // await SB.notificar('aprobacion', proyecto, 'PM', texto);

  await sbRenderComentarios(proyecto, contenedorId);
}

/* ══════════════════════════════════════════════════════════
   CHECKS DEL TO-DO (Excel → estado en Supabase tabla config)
   Clave: "todocheck_<checkKey>" → valor: "1" (hecho) o "0"
   ══════════════════════════════════════════════════════════ */

async function sbCargarChecks() {
  // Lee todos los checks de config cuya clave empieza por "todocheck_"
  const rows = await SB.get('config', 'clave=like.todocheck_%');
  const mapa = {};
  rows.forEach(r => { mapa[r.clave] = r.valor; });
  return mapa;
}

async function sbToggleTodoCheck(checkbox, checkKey) {
  const hecho = checkbox.checked;
  const meta  = (window._sbTodoMeta || {})[checkKey] || {};
  const clave = 'todocheck_' + checkKey;

  // Guardar en Supabase (upsert via POST con Prefer: resolution=merge-duplicates)
  try {
    await fetch(`${SB.url}/rest/v1/config`, {
      method: 'POST',
      headers: { ...SB._h(), 'Prefer': 'resolution=merge-duplicates' },
      body: JSON.stringify({ clave, valor: hecho ? '1' : '0' })
    });
  } catch { /* silencioso */ }

  // Actualizar visual inmediatamente
  const lbl = document.getElementById('lbl-' + checkKey);
  if (lbl) {
    lbl.style.textDecoration = hecho ? 'line-through' : 'none';
    lbl.style.color = hecho ? 'var(--ink3)' : 'var(--ink1)';
    lbl.style.opacity = hecho ? '0.55' : '1';
  }
}

async function sbAplicarChecksGuardados() {
  const mapa = await sbCargarChecks();
  Object.entries(mapa).forEach(([clave, valor]) => {
    if (!clave.startsWith('todocheck_')) return;
    const checkKey = clave.replace('todocheck_', '');
    const hecho = valor === '1';
    const chk = document.getElementById('chk-' + checkKey);
    const lbl = document.getElementById('lbl-' + checkKey);
    if (chk) chk.checked = hecho;
    if (lbl) {
      lbl.style.textDecoration = hecho ? 'line-through' : 'none';
      lbl.style.color = hecho ? 'var(--ink3)' : 'var(--ink1)';
      lbl.style.opacity = hecho ? '0.55' : '1';
    }
  });
}

/* ── sbInyectarTodosEnVista — ver función abajo ─────────── */

/* ══════════════════════════════════════════════════════════
   INYECCIÓN EN PESTAÑAS DE PERSONAS
   Se llama desde activateTab cuando la pestaña es de persona
   ══════════════════════════════════════════════════════════ */

function sbInyectarTodosEnVista(nombre) {
  setTimeout(() => {
    const view = document.getElementById('view');
    if (!view) return;
    if (view.querySelector('[data-sb-todos]')) return;

    const secId = 'sb-todos-' + nombre.toLowerCase().replace(/[\s\W]+/g,'-');
    const sec = document.createElement('div');
    sec.setAttribute('data-sb-todos', '1');
    sec.style.cssText = 'margin:0 0 20px;padding:14px 18px;background:#f4f1ec;border:1px solid #e8e4dc;border-radius:8px;';
    sec.innerHTML = `<div id="${secId}"><div style="font-size:12px;color:var(--ink3);">Cargando tareas…</div></div>`;

    const primerPanel = view.querySelector('.panel');
    if (primerPanel) primerPanel.parentNode.insertBefore(sec, primerPanel);
    else view.appendChild(sec);

    sbRenderTodosPersona(nombre, secId);
  }, 80);
}


/* ══════════════════════════════════════════════════════════
   UTILIDADES, EDICIÓN DE COMENTARIOS Y PENDIENTES DEL PM
   ══════════════════════════════════════════════════════════ */

// Escapa texto de usuario antes de insertarlo como HTML
function sbEsc(s) {
  return String(s ?? '').replace(/[&<>"']/g, ch => (
    {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}

function sbEditarComentario(id, contenedorId) {
  const c = (window._sbCom || {})[id];
  if (!c) return;
  const formId = 'sb-edit-' + id.slice(0, 8);
  if (document.getElementById(formId)) return;
  const esPM = sbPmDesbloqueado() && sbUsuarioActual() === 'PM';
  const div = document.createElement('div');
  div.id = formId;
  div.style.cssText = 'margin-top:8px;padding:10px;background:var(--bg2);border-radius:6px;border:1px solid var(--line);';
  div.innerHTML = `
    <textarea id="${formId}-texto"
      style="width:100%;font-size:12px;padding:5px;height:64px;border:1px solid var(--line);border-radius:3px;resize:vertical;background:var(--bg1);box-sizing:border-box;"></textarea>
    ${esPM ? '' : `<input id="${formId}-autor" placeholder="Tu nombre (el mismo del comentario)…"
      style="width:100%;font-size:12px;padding:5px;margin-top:6px;border:1px solid var(--line);border-radius:3px;background:var(--bg1);box-sizing:border-box;">`}
    <div id="${formId}-err" style="font-size:11px;color:#c0392b;min-height:14px;margin-top:4px;"></div>
    <div style="display:flex;gap:6px;margin-top:4px;">
      <button onclick="sbGuardarEdicion('${formId}','${id}','${contenedorId}')"
        style="font-size:11px;padding:4px 12px;background:var(--burg,#4a2020);color:#fff;border:none;border-radius:3px;cursor:pointer;">Guardar</button>
      <button onclick="document.getElementById('${formId}').remove()"
        style="font-size:11px;padding:4px 10px;background:transparent;border:1px solid var(--line);border-radius:3px;cursor:pointer;color:var(--ink3);">✕</button>
    </div>`;
  document.getElementById('com-' + id)?.appendChild(div);
  document.getElementById(formId + '-texto').value = c.texto || '';
}

async function sbGuardarEdicion(formId, id, contenedorId) {
  const c = (window._sbCom || {})[id];
  if (!c) return;
  const err   = document.getElementById(formId + '-err');
  const texto = document.getElementById(formId + '-texto')?.value?.trim();
  if (!texto) { if (err) err.textContent = 'El texto no puede estar vacío.'; return; }
  const esPM = sbPmDesbloqueado() && sbUsuarioActual() === 'PM';
  if (!esPM) {
    const quien = document.getElementById(formId + '-autor')?.value?.trim().toLowerCase();
    if (!quien || quien !== String(c.autor || '').trim().toLowerCase()) {
      if (err) err.textContent = 'Solo puede editarlo quien lo escribió.'; return;
    }
  }
  const datos = { texto };
  // Si el PM pidió más información y el autor la añade, vuelve a quedar pendiente de contestar
  if (!esPM && c.tipo === 'SOLICITUD' && c.estado === 'MAS_INFO') datos.estado_revision = 'PENDIENTE';

  const r = await SB.patch('comentarios', id, datos);
  if (!r) { if (err) err.textContent = 'No se pudo guardar. Inténtalo de nuevo.'; return; }

  if (!esPM && c.tipo === 'SOLICITUD') {
    await SB.notificar('nueva_solicitud', c.proyecto, c.autor, '[Solicitud editada] ' + texto);
  }
  await sbRenderComentarios(c.proyecto, contenedorId);
}

/* ── Pendientes de contestar (pestaña de Javier) ────────────── */
function sbVistoKey(nombre) {
  return 'visto_' + btoa(unescape(encodeURIComponent(nombre))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 40);
}

async function sbMarcarVisto(nombre) {
  try {
    await fetch(`${SB.url}/rest/v1/config`, {
      method: 'POST',
      headers: { ...SB._h(), 'Prefer': 'resolution=merge-duplicates' },
      body: JSON.stringify({ clave: sbVistoKey(nombre), valor: new Date().toISOString() })
    });
  } catch { /* silencioso */ }
}

async function sbInyectarPendientesPM() {
  if (!sbPmDesbloqueado()) return;
  const [coms, vistos, cfgC] = await Promise.all([
    SB.get('comentarios', 'order=created_at.desc&limit=300'),
    SB.get('config', 'clave=like.visto_%25'),
    SB.get('config', 'clave=eq.ciclo_inicio')
  ]);
  const view = document.getElementById('view');
  if (!view || curTab !== 'javi') return;
  document.getElementById('sb-pend-pm')?.remove();

  const vistoMap = {};
  (vistos || []).forEach(r => { vistoMap[r.clave] = r.valor; });
  const corte = (cfgC && cfgC[0] && cfgC[0].valor) ? new Date(cfgC[0].valor) : null;

  const porProy = {};
  (coms || []).forEach(c => {
    const esSol = c.tipo === 'SOLICITUD';
    let k = null;
    if (esSol && c.estado_revision === 'PENDIENTE') k = 'sol';
    else if (esSol && c.estado_revision === 'MAS_INFO') k = 'espera';
    else if (!esSol && !['javier','javi','pm'].includes(String(c.autor||'').trim().toLowerCase())) {
      const f = new Date(c.created_at);
      const v = vistoMap[sbVistoKey(c.proyecto)];
      if ((!corte || f >= corte) && (!v || f > new Date(v))) k = 'info';
    }
    if (!k) return;
    const p = porProy[c.proyecto] = porProy[c.proyecto] || { sol: 0, info: 0, espera: 0, ultimo: c };
    p[k]++;
  });

  // Solo cuentan para el panel los que requieren al PM; "espera" se muestra pero no sube el proyecto
  const entradas = Object.entries(porProy)
    .sort((a, b) => ((b[1].sol > 0) - (a[1].sol > 0)) || (b[1].sol - a[1].sol)
      || (new Date(b[1].ultimo.created_at) - new Date(a[1].ultimo.created_at)));
  if (!entradas.length) return;

  const idPorNombre = {};
  (MASTER_DATA || []).forEach(p => { idPorNombre[p.nombre] = p.id; });

  const filas = entradas.map(([nombre, p]) => {
    const badges = [
      p.sol    ? `<span style="font-size:10px;font-weight:700;color:#c8991a;">${p.sol} solicitud${p.sol !== 1 ? 'es' : ''} por contestar</span>` : '',
      p.info   ? `<span style="font-size:10px;font-weight:600;color:#2a7a3a;">${p.info} información nueva</span>` : '',
      p.espera ? `<span style="font-size:10px;color:var(--ink3);">${p.espera} esperando info del equipo</span>` : ''
    ].filter(Boolean).join(' · ');
    const u = p.ultimo;
    const snippet = sbEsc(String(u.texto || '').slice(0, 140)) + (String(u.texto || '').length > 140 ? '…' : '');
    const id = idPorNombre[nombre];
    return `<div style="display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--rule);">
      <div style="flex:1;min-width:0;">
        <div style="font-size:13px;font-weight:600;color:var(--ink1);${id ? 'cursor:pointer;' : ''}" ${id ? `data-open="${id}"` : ''}>${sbEsc(nombre)}</div>
        <div style="margin:2px 0 4px;">${badges}</div>
        <div style="font-size:11.5px;color:var(--ink2);"><span style="color:var(--ink3);">${sbEsc(u.autor)}:</span> ${snippet}</div>
      </div>
      ${id ? `<button class="btn-ver" data-open="${id}">VER PROYECTO →</button>` : ''}
    </div>`;
  }).join('');

  const nPend = entradas.filter(([, p]) => p.sol || p.info).length;
  const html = `<div id="sb-pend-pm" class="panel" style="background:rgba(200,153,26,.08);border-left:3px solid #c8991a;">
    <div class="panel-head">
      <span class="eyebrow" style="color:#8b6a10;">PENDIENTES DE CONTESTAR</span>
      <span style="font-size:11px;color:var(--ink3);font-weight:300;margin-left:6px;">${nPend} proyecto${nPend !== 1 ? 's' : ''}</span>
    </div>
    ${filas}
  </div>`;
  const nav = view.querySelector('.idx-nav');
  if (nav) nav.insertAdjacentHTML('afterend', html);
  else view.insertAdjacentHTML('afterbegin', html);
}

document.addEventListener('DOMContentLoaded', init);
