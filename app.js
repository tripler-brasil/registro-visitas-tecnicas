/* Telas e navegação do Cadastro de Máquinas · versão 2
   Fluxo: Cliente › Nova máquina (cadastro completo + análise de óleo inicial).
   Depois, cada "Nova coleta" registra só a análise de óleo (ISO, contaminantes e status) para comparar com a inicial. */
(function () {
  const CFG = window.APP_CONFIG, D = window.Data;
  const $app = document.getElementById('app');
  const STATUS = [['Normal', 'var(--ok)'], ['Atenção', 'var(--warn)'], ['Crítico', 'var(--crit)']];
  const ST_HEX = { 'Normal': '#2E9B62', 'Atenção': '#D98B12', 'Crítico': '#C9362B' };
  const ST_SOFT = { 'Normal': '#E3F4EA', 'Atenção': '#FCEFD6', 'Crítico': '#F9E1DE' };
  const ST_HINT = { 'Normal': 'Dentro do padrão', 'Atenção': 'Acompanhar de perto', 'Crítico': 'Ação imediata' };
  const COLORS = ['#0E1270', '#0A78C8', '#2F7D58', '#5B4FB5', '#B5532F', '#1F7A8C', '#7A3E9D'];
  const CONT_BASE = ['Partículas', 'Água', 'Borra', 'Ar', 'Combustível', 'Verniz'];
  let stack = [{ v: 'clientes' }];
  let syncState = {};
  let form = null; // estado do formulário em edição

  // ---------- utilidades ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const initials = n => (n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const colorOf = s => COLORS[[...(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const fmtDate = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '';
  const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const safe = s => (s || 'sem-nome').replace(/[\\/:*?"<>|#%]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80);
  const slug = s => safe(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const hl = (txt, q) => { txt = String(txt || ''); if (!q) return esc(txt); const i = norm(txt).indexOf(q); return i < 0 ? esc(txt) : esc(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + esc(txt.slice(i + q.length)); };
  const pill = st => st ? `<span class="pill s-${esc(st.split(' ')[0])}">${esc(st)}</span>` : '<span class="pill s-none">Sem análise</span>';
  const tagChip = t => t ? `<span class="n-tag">TAG ${esc(t)}</span>` : '';
  const byDateAsc = (a, b) => (a.data || '').localeCompare(b.data || '') || (a.numero || '').localeCompare(b.numero || '');
  const isoMid = iso => { const p = String(iso || '').split('/'); const v = parseInt(p[1], 10); return p.length === 3 && !isNaN(v) ? v : null; };
  const PLUS = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  const SYNC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>';
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600); }
  function go(view) { stack.push(view); history.pushState({ d: stack.length }, ''); render(); window.scrollTo(0, 0); }
  function back() { if (stack.length > 1) { history.back(); } }
  window.addEventListener('popstate', () => { if (stack.length > 1) { stack.pop(); form = null; render(); } });
  const cur = () => stack[stack.length - 1];
  // Análises de uma máquina, da mais antiga (coleta inicial) para a mais nova
  const analisesDe = (col, maqId) => col.filter(k => k.maquinaAppId === maqId).sort(byDateAsc);

  // ---------- cabeçalhos e barra de sincronização ----------
  function header(title, sub, opts) {
    opts = opts || {};
    const right = opts.edit ? `<button class="ib" data-act="${opts.edit}" aria-label="Editar">✎</button>` : '';
    return `<header class="top"><div class="r"><button class="ib" data-act="back" aria-label="Voltar">‹</button><h1>${esc(title)}</h1>${right}</div>
      ${sub ? `<div class="sub">${sub}</div>` : ''}
      ${opts.nosync ? '' : `<div class="n-sync" id="syncbar"></div>`}</header>`;
  }
  function nHeader(kicker, title, edit, extra, tog) {
    return `<header class="n-top"><div class="n-ph"><button class="n-back" data-act="back" aria-label="Voltar">‹</button>
      <div class="t"><small>${esc(kicker)}</small>${tog ? `<div class="n-tl"><h1>${esc(title)}</h1>${tog}</div>` : `<h1>${esc(title)}</h1>`}${extra || ''}</div>${edit ? `<button class="n-ed" data-act="${edit}" aria-label="Editar">✎</button>` : ''}</div>
      <div class="n-sync" id="syncbar"></div></header>`;
  }
  function paintSync() {
    const el = document.getElementById('syncbar'); if (!el) return;
    const s = syncState; const off = !navigator.onLine;
    el.className = 'n-sync' + (off ? ' off' : '') + (s.error && !off ? ' err' : '');
    let txt;
    if (s.syncing) txt = 'Sincronizando…';
    else if (off) txt = 'Sem internet · ' + (s.pending ? `${s.pending} alteração(ões) guardada(s) no celular` : 'dados salvos no celular');
    else if (s.error) txt = 'Erro ao sincronizar. Toque em sincronizar.';
    else if (s.pending) txt = `${s.pending} alteração(ões) para enviar`;
    else txt = 'Sincronizado com o SharePoint' + (s.last ? ' · ' + new Date(s.last).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
    el.innerHTML = `<i class="dot"></i><span class="txt">${esc(txt)}</span><button class="n-syncbtn${s.syncing ? ' run' : ''}" data-act="sync" aria-label="Sincronizar" ${s.syncing ? 'disabled' : ''}>${SYNC}</button>`;
  }
  D.onStatus(s => { const prevErr = syncState.error; syncState = s; paintSync(); if (s.error && s.error !== prevErr && !s.syncing) toast(s.error); });

  // ---------- 1 · Início ----------
  async function vClientes() {
    const [cli, maq, col] = await Promise.all([D.all('clientes'), D.all('maquinas'), D.all('coletas')]);
    const last = {}; col.slice().sort(byDateAsc).forEach(c => { last[c.maquinaAppId] = c; });
    cur().data = { cli, maq, last };
    const u = D.user() || {}; const name = u.name || '';
    let dia = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); dia = dia.charAt(0).toUpperCase() + dia.slice(1);
    const q = cur().q || '';
    return `<main class="n-home">
      <div class="n-hd"><div><small>${esc(dia)}</small><h1>Olá, ${esc(name.split(' ')[0] || 'técnico')}</h1></div>
        <button class="n-av" data-act="perfil" aria-label="Sair da conta" title="${esc(name)}">${esc(initials(name))}</button></div>
      <div class="n-sync" id="syncbar"></div>
      <label class="n-search${q ? ' has' : ''}">${SEARCH}<input id="q" type="search" placeholder="Buscar cliente, máquina ou TAG" value="${esc(q)}" autocomplete="off" aria-label="Buscar cliente, máquina ou TAG"><button class="x" data-act="clearq" aria-label="Limpar busca">✕</button></label>
      <div id="list">${homeList()}</div></main>
      <button class="n-fab" data-go="clienteForm">${PLUS}<span class="lbl">Novo cliente</span></button>`;
  }
  function homeList() {
    const dt = cur().data; if (!dt) return '';
    const q = norm((cur().q || '').trim());
    const rows = dt.cli.slice().sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR')).map(c => {
      const ms = dt.maq.filter(m => m.clienteAppId === c.appId);
      if (!q) return { c, ms };
      const byCli = [c.nome, c.cidade, c.uf, c.cnpj, c.contato, c.telefone, c.email].some(x => norm(x).includes(q));
      const hit = ms.find(m => [m.nome, m.tag, m.modelo, m.fabricante].some(x => norm(x).includes(q)));
      if (!byCli && !hit) return null;
      return { c, ms, hit: byCli ? null : hit };
    }).filter(Boolean);
    const head = `<div class="n-sec"><h2>${q ? 'Resultado da busca' : 'Clientes'}</h2><small>${rows.length} ${rows.length === 1 ? 'cliente' : 'clientes'}</small></div>`;
    if (!rows.length) return head + `<div class="empty"><b>${q ? 'Nada encontrado' : 'Nenhum cliente ainda'}</b>${q ? 'Tente o nome, a cidade, o CNPJ, a máquina ou a TAG.' : 'Toque em “Novo cliente” para cadastrar o primeiro.'}</div>`;
    return head + rows.map((r, i) => {
      const c = r.c;
      const extra = r.hit ? `<span class="hit">${r.hit.tag ? 'TAG ' + hl(r.hit.tag, q) + ' · ' : ''}${hl(r.hit.nome, q)}</span>`
        : `<span class="dots">${r.ms.map(m => { const l = dt.last[m.appId]; return `<i style="background:${l ? statusColor(l.status) : 'var(--line)'}"></i>`; }).join('')}</span>`;
      return `<button class="n-cli" style="animation-delay:${Math.min(i, 12) * 35}ms" data-go="cliente" data-id="${esc(c.appId)}"><span class="ab" style="background:${colorOf(c.nome)}">${esc(initials(c.nome))}</span>
        <span class="t"><b>${hl(c.nome, q)}</b><small>${r.ms.length} ${r.ms.length === 1 ? 'máquina' : 'máquinas'}</small>${extra}</span><span class="chev">›</span></button>`;
    }).join('');
  }

  // ---------- 2 · Cliente ----------
  async function vCliente() {
    const c = await D.get('clientes', cur().id); if (!c) return vGone();
    const [maq, col] = await Promise.all([D.all('maquinas'), D.all('coletas')]);
    const ms = maq.filter(m => m.clienteAppId === c.appId).sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
    const rows = ms.map((m, i) => {
      const an = analisesDe(col, m.appId); const f = an[0], l = an[an.length - 1];
      const d = an.length > 1 && isoMid(f.iso) != null && isoMid(l.iso) != null ? isoMid(l.iso) - isoMid(f.iso) : null;
      const comp = d == null ? '' : ` · ISO ${isoMid(f.iso)} → ${isoMid(l.iso)} ${d > 0 ? '▲' : d < 0 ? '▼' : '='}`;
      return `<button class="n-m" style="animation-delay:${Math.min(i, 12) * 40}ms" data-go="maquina" data-id="${esc(m.appId)}" data-s="${esc(norm([m.nome, m.tag, m.modelo, m.fabricante].join(' ')))}">
        <span class="t"><b>${esc(m.nome)}</b>${tagChip(m.tag)}<small>${l ? 'Última análise: ' + esc(fmtDate(l.data)) + comp : 'Nenhuma análise ainda'}</small></span>
        <span class="r">${pill(l && l.status)}${spark(an)}</span></button>`;
    }).join('');
    // Dados do cliente: card que abre pela seta ao lado do nome (começa fechado)
    const cd = [['CNPJ', c.cnpj], ['Cidade / UF', [c.cidade, c.uf].filter(Boolean).join(' – ')], ['Contato', c.contato], ['Telefone', c.telefone], ['E-mail', c.email]]
      .filter(([, b]) => b).map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`).join('');
    const cOpen = !!cur().cliOpen, mq = cur().mq || '';
    const tog = `<button class="n-tog${cOpen ? ' open' : ''}" data-act="cliDados" aria-expanded="${cOpen}" aria-controls="cliDados" aria-label="Dados do cliente"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
    return nHeader([c.cidade, c.uf].filter(Boolean).join(' – ') || 'Cliente', c.nome, 'editCliente', '', tog) + `<main class="n-pg">
      <div class="n-clix${cOpen ? ' open' : ''}" id="cliDados"><div><section class="n-dados"><div class="in"><div class="sec">Dados do cliente</div>${cd ? `<div class="kv">${cd}</div>` : '<span style="color:var(--muted)">Nenhum dado além do nome. Toque no lápis para completar.</span>'}</div></section></div></div>
      <hr class="n-div">
      ${ms.length > 2 ? `<label class="n-search${mq ? ' has' : ''}">${SEARCH}<input id="mq" type="search" placeholder="Buscar máquina ou TAG deste cliente" value="${esc(mq)}" autocomplete="off" aria-label="Buscar máquina ou TAG deste cliente"><button class="x" data-act="clearmq" aria-label="Limpar busca">✕</button></label>` : ''}
      <div class="n-sec"><h2>Máquinas</h2><small>${ms.length}</small></div>
      ${rows || '<div class="empty"><b>Nenhuma máquina cadastrada</b>Toque em “Nova máquina”.</div>'}</main>
      <button class="n-fab" data-go="maquinaForm" data-cli="${esc(c.appId)}">${PLUS}<span class="lbl">Nova máquina</span></button>`;
  }
  function filterMaquinas() { const t = norm((cur().mq || '').trim()); document.querySelectorAll('.n-m').forEach(b => b.classList.toggle('hide', !!t && !b.dataset.s.includes(t))); }
  function spark(an) {
    const pts = an.map(k => ({ v: isoMid(k.iso), s: k.status })).filter(p => p.v != null); if (pts.length < 2) return '';
    const v = pts.map(p => p.v), lo = Math.min(...v) - 1, hi = Math.max(...v) + 1, col = statusColor(pts[pts.length - 1].s);
    const P = v.map((x, i) => [4 + i * 70 / (pts.length - 1), 26 - (x - lo) / (hi - lo) * 22]);
    return `<svg class="n-spark" viewBox="0 0 78 30" width="78" height="30" aria-hidden="true"><path class="ln" pathLength="1" d="${P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ')}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/><circle cx="${P[P.length - 1][0]}" cy="${P[P.length - 1][1]}" r="3.2" fill="${col}"/></svg>`;
  }
  const statusColor = s => (STATUS.find(x => x[0] === s) || [0, 'var(--pend)'])[1];

  // ---------- 3 · Máquina: comparativo, histórico e dados ----------
  async function vMaquina() {
    const m = await D.get('maquinas', cur().id); if (!m) return vGone();
    const cli = await D.get('clientes', m.clienteAppId);
    const an = analisesDe(await D.all('coletas'), m.appId);
    const files = await D.filesOf(m.appId);
    const fotos = mergeFiles(m.fotos, files.filter(f => f.kind === 'fotos'));
    const anexos = mergeFiles(m.anexos, files.filter(f => f.kind === 'anexos'));
    // Relatório: só o mais recente. Um gerado agora (ainda não enviado) vale mais que a versão do SharePoint.
    const relNovo = files.filter(f => f.kind === 'relatorio' && !f.uploaded).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')).slice(-1);
    const rel = relNovo.length ? relNovo.map(l => ({ name: l.name, path: l.path, key: l.key })) : mergeFiles(m.relatorio, files.filter(f => f.kind === 'relatorio')).slice(-1);
    cur().files = { fotos, anexos, rel };
    const f = an[0], l = an[an.length - 1];
    const card = (a, lbl) => { const v = isoMid(a.iso); return `<div class="n-cc" style="background:${ST_SOFT[a.status] || 'var(--surface-2)'}"><small>${lbl} · ${esc(fmtDate(a.data))}</small>
      <div class="cbig" style="color:${ST_HEX[a.status] || 'var(--fg)'}">${v != null ? v : '—'}<span>ISO</span></div><span class="codes">${esc(a.iso || '—')}</span>${pill(a.status)}<span class="ct">${esc(a.contaminante || 'Sem contaminantes')}</span></div>`; };
    let comp = '<div class="empty" style="padding:14px"><b>Sem análise de óleo</b>Toque em “Nova coleta” para registrar.</div>';
    if (an.length === 1) comp = `${card(f, 'Coleta inicial')}<p class="n-cmpnote plain">Faça uma nova coleta para comparar com a primeira.</p>`;
    else if (an.length > 1) {
      const d = isoMid(l.iso) != null && isoMid(f.iso) != null ? isoMid(l.iso) - isoMid(f.iso) : null;
      const cls = d == null ? 'plain' : d > 0 ? 'up' : d < 0 ? 'down' : 'plain';
      const msg = d == null ? 'ISO incompleta em uma das coletas.' : d > 0 ? `A contaminação subiu ${d} ${d === 1 ? 'código' : 'códigos'} desde a coleta inicial.` : d < 0 ? `A contaminação caiu ${-d} ${d === -1 ? 'código' : 'códigos'} desde a coleta inicial.` : 'ISO igual à da coleta inicial.';
      comp = `<div class="n-cmpg">${card(f, '1ª coleta')}<div class="n-cmpmid ${cls}">${d == null ? '·' : d > 0 ? '▲' : d < 0 ? '▼' : '='}<b>${d == null ? '' : d > 0 ? '+' + d : d}</b></div>${card(l, 'Última')}</div><p class="n-cmpnote ${cls}">${msg}</p>`;
    }
    const hist = an.slice().reverse().map((a, i) => {
      const first = a === f;
      return `<button class="n-hi" data-go="coletaForm" data-id="${esc(a.appId)}"><span class="rail"><i style="background:${ST_HEX[a.status] || '#8A90A6'}"></i><u></u></span>
        <span class="box"><span class="t"><b>${esc(fmtDate(a.data))}${first ? '<em>coleta inicial</em>' : ''}</b><small>ISO <span class="mono">${esc(a.iso || '—')}</span> · ${esc(a.contaminante || 'sem contaminantes')}</small></span>${pill(a.status)}</span></button>`;
    }).join('');
    const dados = [['Modelo', m.modelo], ['Fabricante', m.fabricante], ['Cadastro', fmtDate(m.data)], ['Usuário', m.tecnico], ['Temperatura', m.temperatura && m.temperatura + ' °C'], ['Pressão', m.pressao && m.pressao + ' bar'],
      ['Tipo de óleo', m.tipoOleo], ['Volume de óleo', m.volume && m.volume + ' L'], ['Conexão de pressão', m.conexaoPressao], ['Conexão de retorno', m.conexaoRetorno], ['Tensão', m.tensao]]
      .map(([a, b]) => `<div><small>${a}</small><b>${esc(b || '—')}</b></div>`).join('');
    const open = cur().dadosOpen, anOpen = !!cur().anOpen; // as duas seções começam minimizadas
    const dadosSec = `<section class="n-dados${open ? ' open' : ''}"><button class="hd" data-act="dados" aria-expanded="${!!open}">Dados da máquina<span class="chev" aria-hidden="true">›</span></button>
        <div class="bd"><div><div class="in"><div class="kv">${dados}</div>
          ${m.observacoes ? `<div class="obsx"><small>Observações</small>${esc(m.observacoes).replace(/\n/g, '<br>')}</div>` : ''}
          <div class="sec">Fotos (${fotos.length})</div>
          ${fotos.length ? `<div class="photos">${fotos.map((x, i) => `<div class="ph"><img data-thumb="${i}" alt="${esc(x.name)}"></div>`).join('')}</div>` : '<span style="color:var(--muted)">Sem fotos.</span>'}
          <div class="sec">Anexos (${anexos.length})</div>
          <div class="files">${anexos.map((x, i) => `<div class="file"><span>${esc(x.name)}</span><button data-act="verAnexo" data-i="${i}" style="color:var(--brand)">Abrir</button></div>`).join('') || '<span style="color:var(--muted)">Sem anexos.</span>'}</div>
        </div></div></div></section>`;
    // Análise de óleo: gráfico + histórico, que também abre e fecha (começa minimizada)
    const anSec = `<section class="n-dados n-anal${anOpen ? ' open' : ''}"><button class="hd" data-act="analise" aria-expanded="${anOpen}">Análise de óleo<small class="cnt">${an.length} ${an.length === 1 ? 'análise' : 'análises'}</small><span class="chev" aria-hidden="true">›</span></button>
        <div class="bd"><div><div class="in">${an.length ? `${an.length > 1 ? `<div class="n-hchart">${lightChart(an)}</div>` : ''}<div class="n-hist">${hist}</div>` : '<div class="empty" style="padding:14px 6px"><b>Sem análise de óleo</b>Toque em “Nova coleta” para registrar.</div>'}</div></div></div></section>`;
    return nHeader(cli ? cli.nome : 'Máquina', m.nome, 'editMaquina', tagChip(m.tag)) + `<main class="n-pg">
      <div class="n-pdfrow"><button class="btn g" data-act="verPdf" ${rel.length ? '' : 'disabled'}>${rel.length ? 'Ver relatório da máquina (PDF)' : 'Relatório ainda não gerado'}</button><button class="btn out" data-act="regerarPdf" aria-label="Gerar o relatório novamente">↻</button></div>
      ${dadosSec}
      ${anSec}
      </main><button class="n-fab g" data-go="coletaForm" data-maq="${esc(m.appId)}">${PLUS}<span class="lbl">Nova coleta</span></button>`;
  }
  function lightChart(an) {
    const pts = an.map(a => ({ v: isoMid(a.iso), s: a.status, d: a.data })).filter(p => p.v != null); if (pts.length < 2) return '';
    const W = 320, H = 120, pad = 24, vals = pts.map(p => p.v), lo = Math.min(...vals) - 1, hi = Math.max(...vals) + 1;
    const X = i => pad + i * (W - 2 * pad) / (pts.length - 1), Y = x => H - pad - (x - lo) / (hi - lo) * (H - 2 * pad - 6);
    const P = pts.map((p, i) => [X(i), Y(p.v)]), d = P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    let g = ''; const step = Math.max(1, Math.round((hi - lo) / 3));
    for (let t = Math.ceil(lo); t <= hi; t += step) g += `<line x1="${pad}" x2="${W - 8}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" stroke="var(--line)"/><text x="3" y="${(Y(t) + 4).toFixed(1)}" font-size="10" fill="var(--muted)">${t}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="ISO 4406, código do meio, por análise">${g}<path class="area" d="${d} L${P[P.length - 1][0].toFixed(1)} ${H - pad} L${P[0][0].toFixed(1)} ${H - pad} Z" fill="rgba(14,18,112,.08)"/>
      <path class="ln" pathLength="1" d="${d}" fill="none" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${P.map((p, i) => `<circle class="pt" style="--i:${i}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === P.length - 1 ? 7 : 5}" fill="${ST_HEX[pts[i].s] || '#8A90A6'}" stroke="#fff" stroke-width="2"/>`).join('')}
      ${pts.map((p, i) => `<text x="${X(i).toFixed(1)}" y="${H - 5}" font-size="10" text-anchor="middle" fill="var(--muted)">${esc(fmtDate(p.d).slice(0, 5))}</text>`).join('')}</svg>`;
  }
  function mergeFiles(remote, local) {
    const out = (remote || []).map(r => Object.assign({}, r));
    local.forEach(l => { if (!out.some(o => o.key === l.key || o.path === l.path)) out.push({ name: l.name, path: l.path, key: l.key }); });
    return out;
  }
  async function paintThumbs() {
    const v = cur(); if (v.v !== 'maquina' || !v.files) return;
    for (const img of document.querySelectorAll('img[data-thumb]')) {
      const f = v.files.fotos[+img.dataset.thumb];
      try { const b = await D.fileBlob(f); if (b) img.src = URL.createObjectURL(b); else img.alt = 'Disponível online'; } catch (e) { img.alt = 'Erro ao carregar'; }
      img.onclick = () => img.src && viewer(f.name, img.src, 'img');
    }
  }

  // ---------- cadastro de cliente ----------
  async function vClienteForm() {
    const c = cur().id ? await D.get('clientes', cur().id) : {};
    form = form || Object.assign({}, c);
    const fld = (k, l, t) => `<div class="f"><label for="f_${k}">${l}</label><input class="in" id="f_${k}" data-k="${k}" type="${t || 'text'}" value="${esc(form[k] || '')}"></div>`;
    return header(c.appId ? 'Editar cliente' : 'Novo cliente', '', { nosync: true }) + `<main class="body"><div class="form">
      ${fld('nome', 'Nome do cliente *')}${fld('cnpj', 'CNPJ')}
      <div class="two">${fld('cidade', 'Cidade')}${fld('uf', 'UF')}</div>
      ${fld('contato', 'Contato')}<div class="two">${fld('telefone', 'Telefone', 'tel')}${fld('email', 'E-mail', 'email')}</div>
      <div class="actions"><button class="btn g" data-act="saveCliente">Salvar cliente</button>
      ${c.appId ? (cur().confirm ? `<div class="card" style="display:block;cursor:default"><b>Excluir o cliente e todas as máquinas e análises dele?</b><div class="two" style="margin-top:10px"><button class="btn out" data-act="cancelDel">Cancelar</button><button class="btn danger" data-act="delCliente">Excluir</button></div></div>` : '<button class="btn danger" data-act="askDel">Excluir cliente</button>') : ''}</div></div></main>`;
  }

  // ---------- 4 · Nova máquina (Ficha viva) ----------
  const num = v => { const n = parseFloat(String(v || '').replace(',', '.')); return isNaN(n) ? null : n; };
  const isoParts = () => { const p = String(form.iso || '').split('/'); return [0, 1, 2].map(i => p[i] || ''); };
  const SECS = [
    { id: 'du', t: 'Data e usuário', ok: f => !!f.data, sum: f => [fmtDate(f.data), f.tecnico].filter(Boolean).join(' · ') },
    { id: 'maq', t: 'Máquina', req: true, ok: f => !!f.nome && !!f.tag, sum: f => [f.nome, f.tag && 'TAG ' + f.tag].filter(Boolean).join(' · ') || 'Nome, TAG, modelo e fabricante' },
    { id: 'med', t: 'Medições', ok: f => !!f.temperatura || !!f.pressao, sum: f => [f.temperatura && f.temperatura + ' °C', f.pressao && f.pressao + ' bar'].filter(Boolean).join(' · ') || 'Temperatura e pressão' },
    { id: 'oleo', t: 'Óleo e conexões', ok: f => !!f.tipoOleo, sum: f => [f.tipoOleo, f.volume && f.volume + ' L', f.tensao].filter(Boolean).join(' · ') || 'Tipo de óleo, volume, conexões e tensão' },
    { id: 'an', t: 'Análise de óleo', req: true, ok: f => !!f.status, sum: f => f.status ? [f.iso && 'ISO ' + f.iso, f.contaminante, f.status].filter(Boolean).join(' · ') : 'ISO 4406, contaminantes e status' },
    { id: 'ax', t: 'Anexos e observações', ok: f => (f.newFotos.length + (f.oldPrev || []).length + f.newAnexos.length) > 0 || !!f.observacoes, sum: f => { const n = f.newFotos.length + (f.oldPrev || []).length; return [n && n + ' foto(s)', f.newAnexos.length && f.newAnexos.length + ' documento(s)', f.observacoes && 'com observação'].filter(Boolean).join(' · ') || 'Câmera, galeria, laudos e observações'; } }
  ];
  // Blocos reaproveitados no cadastro da máquina e na nova coleta
  const isoBlock = () => { const ip = isoParts(); return `<small class="lbl">ISO 4406 · o código do meio vai para o comparativo</small><div class="n-iso">${ip.map((x, i) => `<div class="${i === 1 ? 'mid' : ''}"><small>${['≥ 4 µm', '≥ 6 µm', '≥ 14 µm'][i]}</small>
      <input id="iso${i}" data-iso="${i}" inputmode="numeric" maxlength="2" value="${esc(x)}" placeholder="—" aria-label="ISO ${['≥ 4 µm', '≥ 6 µm', '≥ 14 µm'][i]}">
      <div class="pm"><button type="button" data-act="isoDec" data-i="${i}" aria-label="Diminuir">−</button><button type="button" data-act="isoInc" data-i="${i}" aria-label="Aumentar">+</button></div></div>`).join('')}</div>`; };
  const contBlock = col => { const conts = [...new Set(CONT_BASE.concat(col.flatMap(c => contList(c.contaminante))).concat(contList(form.contaminante)))];
    return `<small class="lbl">Contaminantes · toque em quantos precisar</small><div class="n-tg">${conts.map(x => `<button type="button" class="${contList(form.contaminante).includes(x) ? 'on' : ''}" data-act="tgCont" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <div class="addrow"><input class="in" id="f_contNovo" autocomplete="off" placeholder="Outro contaminante"><button type="button" class="btn out" data-act="addCont" aria-label="Adicionar contaminante">＋</button></div>`; };
  const stBlock = () => `<small class="lbl">Status *</small><div class="n-sts">${STATUS.map(([s]) => `<button type="button" data-status="${s}" aria-pressed="${form.status === s}" style="--c:${ST_HEX[s]}"><i></i><span><b>${s}</b><small>${ST_HINT[s]}</small></span></button>`).join('')}</div>`;

  async function vMaquinaForm() {
    const v = cur();
    const m = v.id ? await D.get('maquinas', v.id) : null;
    const cliId = m ? m.clienteAppId : v.cli; const cli = await D.get('clientes', cliId);
    const col = await D.all('coletas');
    if (!form) {
      const ini = m ? analisesDe(col, m.appId)[0] : null; // coleta inicial: editada junto com a máquina
      form = Object.assign({ data: today() }, m || { clienteAppId: cliId },
        { tecnico: m ? m.tecnico : D.user().name, tecnicoEmail: m ? m.tecnicoEmail : D.user().username, newFotos: [], newAnexos: [], open: m ? '' : 'maq',
          iniId: ini ? ini.appId : '', iso: ini ? ini.iso : '', contaminante: ini ? ini.contaminante : '', status: ini ? ini.status : '' });
    }
    if (m && !form.oldPrev) {
      form.oldPrev = [];
      const saved = mergeFiles(m.fotos, (await D.filesOf(m.appId)).filter(f => f.kind === 'fotos'));
      for (const f of saved) { try { const b = await D.fileBlob(f); if (b) form.oldPrev.push({ url: URL.createObjectURL(b), f }); } catch (e) { } }
    }
    const oldPrev = form.oldPrev || [];
    const txt = (key, label, attrs) => `<label class="n-fld"><small>${label}</small><input id="f_${key}" data-k="${key}" value="${esc(form[key] || '')}" ${attrs || ''}></label>`;
    const stepper = (key, label, unit) => `<div class="n-meas"><small>${label}</small><div class="row"><button type="button" class="sb" data-act="dec" data-k2="${key}" aria-label="Diminuir ${label}">−</button>
      <label class="val"><input id="f_${key}" data-k="${key}" inputmode="decimal" value="${esc(form[key] || '')}" placeholder="—" aria-label="${label}"><span>${unit}</span></label>
      <button type="button" class="sb" data-act="inc" data-k2="${key}" aria-label="Aumentar ${label}">+</button></div></div>`;
    const body = {
      maq: txt('nome', 'Nome da máquina *', 'autocomplete="off" placeholder="Ex.: Prensa hidráulica 02"') + txt('tag', 'TAG *', 'autocomplete="off" autocapitalize="characters" placeholder="Ex.: PH-02"') + `<div class="two">${txt('modelo', 'Modelo', 'autocomplete="off"')}${txt('fabricante', 'Fabricante', 'autocomplete="off"')}</div>`,
      du: `<div class="two">${txt('data', 'Data', 'type="date"')}<div class="n-fld ro"><small>Usuário</small><span>${esc(form.tecnico)}</span></div></div>`,
      med: stepper('temperatura', 'Temperatura', '°C') + stepper('pressao', 'Pressão', 'bar'),
      oleo: txt('tipoOleo', 'Tipo de óleo', 'autocomplete="off"') + `<div class="two">${txt('volume', 'Volume de óleo (L)', 'inputmode="decimal"')}${txt('tensao', 'Tensão', 'autocomplete="off"')}</div>`
        + txt('conexaoPressao', 'Conexão de pressão', 'autocomplete="off"') + txt('conexaoRetorno', 'Conexão de retorno', 'autocomplete="off"'),
      an: (m ? '<small class="lbl">Esta é a análise da coleta inicial.</small>' : '') + isoBlock() + contBlock(col) + stBlock(),
      ax: `<label class="btn out n-attach" for="inAnexo">${PLUS}Anexar arquivo</label><input id="inAnexo" type="file" multiple hidden>
        ${form.newAnexos.length ? `<div class="files">${form.newAnexos.map((a, i) => `<div class="file"><span>${esc(a.name)}</span><button type="button" data-delanexo="${i}">Remover</button></div>`).join('')}</div>` : ''}
        ${oldPrev.length + form.newFotos.length ? `<small class="lbl">Pré-visualização das imagens (${oldPrev.length + form.newFotos.length} de até ${CFG.maxPhotos})</small><div class="photos">
          ${oldPrev.map((o, i) => `<div class="ph"><img src="${o.url}" alt="Imagem salva ${i + 1}"><button type="button" data-deloldfoto="${i}" aria-label="Excluir imagem">✕</button></div>`).join('')}
          ${form.newFotos.map((p, i) => `<div class="ph"><img src="${p.url}" alt="Imagem nova ${i + 1}"><button type="button" data-delfoto="${i}" aria-label="Remover imagem">✕</button></div>`).join('')}</div>` : ''}
        <label class="n-fld"><small>Observações</small><textarea id="f_observacoes" data-k="observacoes" rows="3">${esc(form.observacoes || '')}</textarea></label>`
    };
    return `<header class="n-ftop"><div class="n-ph"><button class="n-back" data-act="back" aria-label="Voltar">‹</button>
        <div class="t"><small>${m ? 'Editar máquina' : 'Nova máquina'}${navigator.onLine ? '' : ' · salva no celular até sincronizar'}</small><h1>${esc(cli ? cli.nome : '')}</h1></div><div class="n-ring" id="ring"></div></div>
        <div class="n-falta" id="falta"></div></header>
      <main class="n-pg n-form">${SECS.map(s => `<section class="n-acc${form.open === s.id ? ' open' : ''}" id="acc_${s.id}">
        <button type="button" class="hd" data-act="acc" data-s="${s.id}" aria-expanded="${form.open === s.id}"><span class="ck" aria-hidden="true">✓</span>
          <span class="t"><b>${s.t}</b><small id="sum_${s.id}"></small></span><span class="chev" aria-hidden="true">›</span></button>
        <div class="bd"><div><div class="in">${body[s.id]}</div></div></div></section>`).join('')}
        ${m ? (v.confirm ? `<div class="card" style="display:block;cursor:default;margin-top:6px"><b>Excluir a máquina e todas as análises dela?</b><br><span style="color:var(--muted)">Fotos e relatório continuam na pasta do SharePoint.</span><div class="two" style="margin-top:10px"><button class="btn out" data-act="cancelDel">Cancelar</button><button class="btn danger" data-act="delMaquina">Excluir</button></div></div>` : '<button class="btn danger" style="margin-top:6px" data-act="askDel">Excluir máquina</button>') : ''}
      </main>
      <div class="n-foot"><button class="btn" id="saveBtn" data-act="saveMaquina">${m ? 'Salvar e gerar relatório' : 'Salvar máquina e gerar relatório'}</button></div>`;
  }

  // ---------- 5 · Nova coleta (só análise de óleo) ----------
  async function vColetaForm() {
    const v = cur();
    const k = v.id ? await D.get('coletas', v.id) : null;
    const m = await D.get('maquinas', k ? k.maquinaAppId : v.maq); if (!m) return vGone();
    const col = await D.all('coletas'); const an = analisesDe(col, m.appId);
    const isInicial = k && an[0] && an[0].appId === k.appId;
    if (!form) {
      const l = an[an.length - 1];
      form = Object.assign({ data: today(), status: '', contaminante: '', iso: k ? '' : (l ? l.iso : '') }, k || { maquinaAppId: m.appId, clienteAppId: m.clienteAppId },
        { tecnico: k ? k.tecnico : D.user().name, tecnicoEmail: k ? k.tecnicoEmail : D.user().username });
      if (!k) { form.status = ''; form.contaminante = ''; }
    }
    return `<header class="n-ftop"><div class="n-ph"><button class="n-back" data-act="back" aria-label="Voltar">‹</button>
        <div class="t"><small>${k ? (isInicial ? 'Coleta inicial' : 'Editar análise de óleo') : 'Nova coleta · análise de óleo'}</small><h1>${esc(m.nome)}</h1>${tagChip(m.tag)}</div></div></header>
      <main class="n-pg n-form"><section class="n-acc open n-solo"><div class="bd"><div><div class="in">
        <div class="two"><label class="n-fld"><small>Data</small><input id="f_data" data-k="data" type="date" value="${esc(form.data || '')}"></label><div class="n-fld ro"><small>Usuário</small><span>${esc(form.tecnico)}</span></div></div>
        ${isoBlock()}${contBlock(col)}${stBlock()}
        ${an.length && !k ? `<p class="n-cmpnote plain">A coleta inicial é de ${esc(fmtDate(an[0].data))}, com ISO ${esc(an[0].iso || '—')} (${esc(an[0].status || '—')}). Os números já vêm da última análise para facilitar.</p>` : ''}
      </div></div></div></section>
      ${k && !isInicial ? (v.confirm ? `<div class="card" style="display:block;cursor:default"><b>Excluir esta análise?</b><div class="two" style="margin-top:10px"><button class="btn out" data-act="cancelDel">Cancelar</button><button class="btn danger" data-act="delColeta">Excluir</button></div></div>` : '<button class="btn danger" data-act="askDel">Excluir análise</button>') : ''}
      ${isInicial ? '<p class="n-cmpnote plain">A coleta inicial faz parte do cadastro da máquina e não pode ser excluída sozinha.</p>' : ''}
      </main>
      <div class="n-foot"><button class="btn" id="saveBtn" data-act="saveColeta">Salvar coleta</button></div>`;
  }

  // ---------- progresso e campos do formulário ----------
  function formProgress() {
    if (!form) return;
    const save = document.getElementById('saveBtn');
    if (cur().v === 'coletaForm') { if (save) save.className = 'btn ' + (form.status ? 'g' : 'n-off'); return; }
    if (!document.getElementById('ring')) return;
    const done = SECS.filter(s => s.ok(form)); const pct = Math.round(done.length / SECS.length * 100); const C = 2 * Math.PI * 20;
    document.getElementById('ring').innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="none" stroke="var(--tint)" stroke-width="5"/><circle class="arc" cx="24" cy="24" r="20" fill="none" stroke="var(--green)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct / 100)).toFixed(1)}"/></svg><b>${pct}%</b>`;
    SECS.forEach(s => { const el = document.getElementById('acc_' + s.id); if (!el) return; el.classList.toggle('done', s.ok(form)); document.getElementById('sum_' + s.id).textContent = s.sum(form); });
    const miss = SECS.filter(s => s.req && !s.ok(form)).map(s => s.id === 'maq' ? 'nome e TAG da máquina' : 'status da análise de óleo');
    document.getElementById('falta').textContent = miss.length ? 'Falta: ' + miss.join(' e ') : 'Pronto para salvar';
    document.getElementById('falta').classList.toggle('ok', !miss.length);
    if (save) save.className = 'btn ' + (miss.length ? 'n-off' : 'g');
  }
  function openSec(id) {
    if (!form) return; form.open = id;
    document.querySelectorAll('.n-acc:not(.n-solo)').forEach(x => { const on = x.id === 'acc_' + id; x.classList.toggle('open', on); x.querySelector('.hd').setAttribute('aria-expanded', on); });
    const o = document.getElementById('acc_' + id); if (o) setTimeout(() => o.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 260);
  }
  function readForm() {
    document.querySelectorAll('[data-k]').forEach(el => { form[el.dataset.k] = el.value.trim(); });
    if (document.getElementById('iso0')) {
      const p = [0, 1, 2].map(i => document.getElementById('iso' + i).value.replace(/\D/g, ''));
      form.iso = p.some(Boolean) ? p.join('/') : '';
    }
  }
  function contList(s) { return (s || '').split(/[,;]/).map(x => x.trim()).filter(Boolean); }
  function addCont() {
    const el = document.getElementById('f_contNovo'); const v = el && el.value.trim(); if (!v) return false;
    const list = contList(form.contaminante);
    v.split(/[,;]/).map(x => x.trim()).filter(Boolean).forEach(x => { if (!list.some(y => y.toLowerCase() === x.toLowerCase())) list.push(x); });
    form.contaminante = list.join(', '); el.value = ''; return true;
  }
  // Reduz a foto para no máximo photoMaxPx no maior lado (JPEG).
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(); const u = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, CFG.photoMaxPx / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        c.toBlob(b => b ? res(b) : rej(new Error('Falha ao processar a foto')), 'image/jpeg', CFG.photoQuality);
      };
      img.onerror = () => rej(new Error('Formato de imagem não suportado')); img.src = u;
    });
  }

  // ---------- salvar ----------
  function savingOverlay(titulo) {
    const o = document.createElement('div'); o.className = 'n-saving';
    o.innerHTML = `<h2>${esc(titulo)}</h2>${['Guardado no celular', 'Relatório da máquina gerado', navigator.onLine ? 'Enviado ao SharePoint' : 'Enviado ao sincronizar (sem internet agora)'].map(s => `<div><i aria-hidden="true">✓</i>${s}</div>`).join('')}`;
    document.body.appendChild(o); const rows = [...o.querySelectorAll('div')];
    return { step(i) { rows.forEach((r, j) => { r.classList.toggle('on', j <= i); r.classList.toggle('ok', j < i); }); }, done() { rows.forEach(r => r.classList.add('on', 'ok')); setTimeout(() => o.remove(), 650); }, fail() { o.remove(); } };
  }
  async function saveMaquina() {
    readForm(); addCont();
    if (!form.nome || !form.tag) { openSec('maq'); return toast('Informe o nome e a TAG da máquina.'); }
    if (!form.status) { openSec('an'); return toast('Escolha o status da análise de óleo.'); }
    form.tag = form.tag.toUpperCase();
    const ov = savingOverlay('Salvando a máquina'); ov.step(0);
    try {
      const cli = await D.get('clientes', form.clienteAppId);
      const pasta = `${safe(cli && cli.nome)}/${safe(form.nome)} - ${safe(form.tag)}`;
      const rec = { pasta };
      D.FIELDS.maquinas.forEach(([k]) => { if (k !== 'pasta' && k in form) rec[k] = form[k]; });
      ['appId', 'spId', 'criadoPor', 'fotos', 'anexos', 'relatorio'].forEach(k => { if (form[k] !== undefined) rec[k] = form[k]; });
      const removed = form.removeFotos || [];
      const isRemoved = f => removed.some(r => (r.key && r.key === f.key) || r.path === f.path);
      rec.fotos = (rec.fotos || []).filter(f => !isRemoved(f)); rec.anexos = rec.anexos || []; rec.relatorio = rec.relatorio || [];
      const saved = await D.save('maquinas', rec);
      // Análise de óleo da coleta inicial
      const ini = { appId: form.iniId || undefined, maquinaAppId: saved.appId, clienteAppId: saved.clienteAppId, numero: 'Inicial · ' + saved.tag, data: form.data,
        tecnico: form.tecnico, tecnicoEmail: form.tecnicoEmail, iso: form.iso, contaminante: form.contaminante, status: form.status };
      if (!ini.appId) delete ini.appId;
      await D.save('coletas', ini);
      for (const f of removed) await D.removeFile(saved.appId, f);
      // Fotos: TAG_AAAA-MM-DD_NN.jpg, sem repetir números já usados (inclusive excluídos)
      const usedN = saved.fotos.concat((await D.filesOf(saved.appId)).filter(f => f.kind === 'fotos'), removed).map(f => +((/_(\d+)\.jpe?g$/i.exec(f.name || '') || [])[1] || 0));
      let n = Math.max(0, ...usedN); const base = slug(saved.tag) || slug(saved.nome);
      for (const p of form.newFotos) { n++; const name = `${base}_${form.data}_${String(n).padStart(2, '0')}.jpg`; await D.addFile(saved.appId, 'fotos', name, `${pasta}/${name}`, p.blob); }
      for (const a of form.newAnexos) await D.addFile(saved.appId, 'anexos', a.name, `${pasta}/anexos/${safe(a.name)}`, a.blob);
      ov.step(1); await makePdf(saved.appId);
      ov.step(2); if (navigator.onLine) { try { await D.sync(); } catch (e) { } }
      ov.done(); const editing = !!cur().id; form = null; toast('Máquina salva');
      if (editing) { history.back(); return; }
      stack[stack.length - 1] = { v: 'maquina', id: saved.appId }; await render(); window.scrollTo(0, 0);
    } catch (e) { ov.fail(); toast('Não foi possível salvar: ' + (e.message || e)); }
  }
  async function saveColeta() {
    readForm(); addCont();
    if (!form.status) return toast('Escolha o status: Normal, Atenção ou Crítico.');
    if (!form.data) return toast('Informe a data.');
    const ov = savingOverlay('Salvando a coleta'); ov.step(0);
    try {
      const m = await D.get('maquinas', form.maquinaAppId);
      const rec = { maquinaAppId: form.maquinaAppId, clienteAppId: form.clienteAppId, numero: (form.numero && !/^Inicial/.test(form.numero) ? form.numero : null) || ('Coleta · ' + fmtDate(form.data)),
        data: form.data, tecnico: form.tecnico, tecnicoEmail: form.tecnicoEmail, iso: form.iso, contaminante: form.contaminante, status: form.status };
      if (form.appId) { rec.appId = form.appId; if (/^Inicial/.test(form.numero || '')) rec.numero = form.numero; }
      await D.save('coletas', rec);
      ov.step(1); await makePdf(m.appId);
      ov.step(2); if (navigator.onLine) { try { await D.sync(); } catch (e) { } }
      ov.done(); form = null; toast('Coleta salva · comparativo atualizado'); history.back();
    } catch (e) { ov.fail(); toast('Não foi possível salvar: ' + (e.message || e)); }
  }
  // Relatório da máquina: refeito ao salvar a máquina e a cada nova coleta
  async function makePdf(maqId) {
    const m = await D.get('maquinas', maqId); const cli = await D.get('clientes', m.clienteAppId);
    const an = analisesDe(await D.all('coletas'), m.appId);
    const files = await D.filesOf(m.appId);
    const fotos = mergeFiles(m.fotos, files.filter(f => f.kind === 'fotos'));
    const blobs = []; for (const f of fotos) { try { const b = await D.fileBlob(f); if (b) blobs.push(b); } catch (e) { } }
    const pdf = await window.Relatorio.build({ maquina: m, cliente: cli, analises: an, fotos: blobs });
    const pasta = m.pasta || `${safe(cli && cli.nome)}/${safe(m.nome)} - ${safe(m.tag)}`;
    const name = `relatorio_${slug(m.tag || m.nome)}.pdf`, path = `${pasta}/${name}`;
    // O relatório novo substitui o antigo: apaga as versões anteriores (também as de outro nome, se a TAG ou o nome mudou).
    const antigos = mergeFiles(m.relatorio, files.filter(f => f.kind === 'relatorio')).filter(f => f.path !== path);
    for (const f of antigos) await D.removeFile(m.appId, f);
    await D.addFile(m.appId, 'relatorio', name, path, pdf);
  }

  // ----- visualizador -----
  function viewer(title, url, kind) {
    const v = document.createElement('div'); v.className = 'viewer';
    v.innerHTML = `<div class="vt"><b>${esc(title)}</b><a class="chip" href="${url}" target="_blank" rel="noopener">Abrir</a><button class="ib" aria-label="Fechar">✕</button></div>` +
      (kind === 'img' ? `<img src="${url}" alt="${esc(title)}">` : `<iframe src="${url}" title="${esc(title)}"></iframe>`);
    v.querySelector('button').onclick = () => v.remove(); document.body.appendChild(v);
  }
  async function openFile(f, kind) {
    if (!f) return;
    try { const b = await D.fileBlob(f); if (b) return viewer(f.name, URL.createObjectURL(b), kind); } catch (e) { }
    if (f.url && navigator.onLine) window.open(f.url, '_blank'); else toast('Arquivo disponível quando houver conexão.');
  }

  // ----- login -----
  function vLogin() {
    return `<div class="login"><div><img src="icons/logo-v.png" alt="Triple R · PROativa"><h2>Cadastro de Máquinas</h2><p>Clientes, máquinas e análises de óleo.</p></div>
      <div style="display:flex;flex-direction:column;gap:10px"><button class="ms" data-act="login"><span class="msq"><b style="background:#F25022"></b><b style="background:#7FBA00"></b><b style="background:#00A4EF"></b><b style="background:#FFB900"></b></span>Entrar com a conta Microsoft</button>
      <p style="font-size:12.5px">Acesso restrito a contas @${esc(CFG.allowedDomain)}</p></div></div>`;
  }
  function vGone() { return header('Registro não encontrado', '', { nosync: true }) + '<main class="body"><div class="empty"><b>Este registro foi excluído.</b></div></main>'; }

  // ----- render -----
  const VIEWS = { clientes: vClientes, cliente: vCliente, maquina: vMaquina, clienteForm: vClienteForm, maquinaForm: vMaquinaForm, coletaForm: vColetaForm };
  let renderSeq = 0;
  async function render() {
    const my = ++renderSeq;
    if (!D.user()) { $app.innerHTML = vLogin(); return; }
    const html = await (VIEWS[cur().v] || vClientes)();
    if (my !== renderSeq) return;
    const focus = document.activeElement && document.activeElement.id; const pos = document.activeElement && document.activeElement.selectionStart;
    const anim = !cur().drawn; cur().drawn = true;
    $app.innerHTML = html; $app.classList.toggle('n-anim', anim);
    paintSync(); paintThumbs();
    if (cur().v === 'cliente') filterMaquinas();
    if (cur().v === 'maquinaForm' || cur().v === 'coletaForm') formProgress();
    if (focus) { const el = document.getElementById(focus); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { } } }
  }

  // ----- eventos -----
  $app.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { cur().q = t.value; t.closest('.n-search').classList.toggle('has', !!t.value); document.getElementById('list').innerHTML = homeList(); return; }
    if (t.id === 'mq') { cur().mq = t.value; t.closest('.n-search').classList.toggle('has', !!t.value); filterMaquinas(); return; }
    if (t.dataset.iso != null && form) { t.value = t.value.replace(/\D/g, '').slice(0, 2); readForm(); formProgress(); if (t.value.length === 2 && +t.dataset.iso < 2) document.getElementById('iso' + (+t.dataset.iso + 1)).focus(); return; }
    if (t.dataset.k && form) { form[t.dataset.k] = t.value; formProgress(); }
  });
  $app.addEventListener('keydown', async e => {
    if (e.target.id === 'f_contNovo' && e.key === 'Enter') { e.preventDefault(); readForm(); if (addCont()) { await render(); document.getElementById('f_contNovo')?.focus(); } }
  });
  $app.addEventListener('change', async e => {
    if (e.target.id === 'inAnexo') {
      // Imagens (câmera ou galeria) viram fotos da máquina; os demais arquivos ficam como anexos.
      const files = [...e.target.files];
      const isImg = f => /^image\/(jpeg|png|webp|gif|bmp)$/i.test(f.type) || (!f.type && /\.(jpe?g|png|webp)$/i.test(f.name));
      const imgs = files.filter(isImg), docs = files.filter(f => !isImg(f));
      readForm();
      docs.forEach(f => form.newAnexos.push({ name: f.name, blob: f }));
      const room = CFG.maxPhotos - (form.oldPrev || []).length - form.newFotos.length;
      for (const f of imgs.slice(0, Math.max(0, room))) { try { const b = await shrink(f); form.newFotos.push({ blob: b, url: URL.createObjectURL(b) }); } catch (er) { toast(er.message); } }
      if (imgs.length > room) toast(`Limite de ${CFG.maxPhotos} imagens por máquina.`);
      render();
    }
  });
  $app.addEventListener('click', async e => {
    const t = e.target.closest('[data-go],[data-act],[data-status],[data-delfoto],[data-deloldfoto],[data-delanexo]'); if (!t) return;
    const d = t.dataset;
    if (d.go) { form = null; return go({ v: d.go, id: d.id, cli: d.cli, maq: d.maq }); }
    if (d.status) {
      readForm(); form.status = d.status;
      document.querySelectorAll('.n-sts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.status === d.status));
      formProgress(); if (cur().v === 'maquinaForm' && !cur().id) setTimeout(() => openSec('ax'), 380); return;
    }
    if (d.delfoto) { readForm(); form.newFotos.splice(+d.delfoto, 1); return render(); }
    if (d.deloldfoto) { readForm(); form.removeFotos = (form.removeFotos || []).concat(form.oldPrev.splice(+d.deloldfoto, 1).map(o => o.f)); toast('Imagem será excluída ao salvar'); return render(); }
    if (d.delanexo) { readForm(); form.newAnexos.splice(+d.delanexo, 1); return render(); }
    const v = cur();
    switch (d.act) {
      case 'back': return back();
      case 'login': return D.login();
      case 'perfil': { if (D.DEMO) return toast('Modo demonstração'); if (confirmLogout()) return D.logout(); return; }
      case 'sync': return D.sync().then(() => { toast('Sincronizado'); render(); }).catch(() => {});
      case 'clearq': e.preventDefault(); v.q = ''; { const q = document.getElementById('q'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); q.focus(); } return;
      case 'clearmq': e.preventDefault(); v.mq = ''; { const q = document.getElementById('mq'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); } return;
      case 'dados': v.dadosOpen = !v.dadosOpen; t.parentElement.classList.toggle('open', v.dadosOpen); t.setAttribute('aria-expanded', v.dadosOpen); return;
      case 'cliDados': { v.cliOpen = !v.cliOpen; t.classList.toggle('open', v.cliOpen); t.setAttribute('aria-expanded', v.cliOpen); const b = document.getElementById('cliDados'); if (b) b.classList.toggle('open', v.cliOpen); return; }
      case 'analise': v.anOpen = !v.anOpen; t.parentElement.classList.toggle('open', v.anOpen); t.setAttribute('aria-expanded', v.anOpen); return;
      case 'acc': readForm(); return openSec(form.open === d.s ? '' : d.s);
      case 'inc': case 'dec': {
        readForm(); const k = d.k2; const cur0 = num(form[k]); const def = k === 'temperatura' ? 50 : 150;
        const nv = cur0 == null ? def : Math.max(0, cur0 + (d.act === 'inc' ? 1 : -1));
        form[k] = String(Number.isInteger(nv) ? nv : nv.toFixed(1)).replace('.', ','); document.getElementById('f_' + k).value = form[k]; return formProgress();
      }
      case 'isoInc': case 'isoDec': {
        const i = +d.i; const el = document.getElementById('iso' + i); const base = [18, 16, 13][i];
        const nv = el.value === '' ? base : Math.max(0, Math.min(28, +el.value + (d.act === 'isoInc' ? 1 : -1)));
        el.value = nv; [0, 1, 2].forEach(j => { const o = document.getElementById('iso' + j); if (o.value === '') o.value = [18, 16, 13][j]; });
        readForm(); return formProgress();
      }
      case 'tgCont': {
        readForm(); const val = d.v; const l = contList(form.contaminante);
        form.contaminante = (l.includes(val) ? l.filter(x => x !== val) : l.concat([val])).join(', ');
        t.classList.toggle('on'); return formProgress();
      }
      case 'addCont': readForm(); if (addCont()) { await render(); document.getElementById('f_contNovo')?.focus(); } return;
      case 'editCliente': form = null; return go({ v: 'clienteForm', id: v.id });
      case 'editMaquina': form = null; return go({ v: 'maquinaForm', id: v.id });
      case 'askDel': v.confirm = true; if (form) readForm(); return render();
      case 'cancelDel': v.confirm = false; return render();
      case 'saveCliente': { readForm(); if (!form.nome) return toast('Informe o nome do cliente.'); const r = await D.save('clientes', form); form = null; toast('Cliente salvo'); stack[stack.length - 1] = { v: 'cliente', id: r.appId }; if (v.id) { history.back(); } else render(); return; }
      case 'saveMaquina': return saveMaquina();
      case 'saveColeta': return saveColeta();
      case 'delCliente': await D.remove('clientes', v.id); form = null; stack = [{ v: 'clientes' }]; toast('Cliente excluído'); return render();
      case 'delMaquina': { const m = await D.get('maquinas', v.id); await D.remove('maquinas', v.id); form = null; stack = [{ v: 'clientes' }, { v: 'cliente', id: m.clienteAppId }]; toast('Máquina excluída'); return render(); }
      case 'delColeta': { const k = await D.get('coletas', v.id); await D.remove('coletas', v.id); form = null; if (k) await makePdf(k.maquinaAppId).catch(() => {}); D.sync().catch(() => {}); toast('Análise excluída'); return back(); }
      case 'verPdf': return openFile(v.files && v.files.rel[v.files.rel.length - 1], 'pdf');
      case 'verAnexo': return openFile(v.files.anexos[+d.i], 'pdf');
      case 'regerarPdf': t.disabled = true; await makePdf(v.id); toast('Relatório gerado'); D.sync().catch(() => {}); return render();
    }
  });
  let logoutArm = 0;
  function confirmLogout() { const now = Date.now(); if (now - logoutArm < 3000) return true; logoutArm = now; const u = D.user(); toast(u.name + ' · toque de novo para sair'); return false; }
  let lastY = 0;
  window.addEventListener('scroll', () => { const f = document.querySelector('.n-fab'); const y = window.scrollY; if (f) f.classList.toggle('mini', y > 40 && y > lastY); lastY = y; }, { passive: true });

  // ---------- início ----------
  (async function start() {
    await D.initAuth();
    await D.seedDemo();
    await D.refreshPending();
    history.replaceState({ d: 1 }, '');
    await render();
    if (D.user() && navigator.onLine) D.sync().then(render).catch(() => {});
    setInterval(() => { if (D.user() && navigator.onLine && document.visibilityState === 'visible' && !form) D.sync().then(render).catch(() => {}); }, 120000);
    window.addEventListener('online', () => { paintSync(); });
    window.addEventListener('offline', () => { paintSync(); });
  })();
})();
