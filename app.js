/* Telas e navegação do Cadastro de Máquinas · versão 3
   Cliente (CNPJ único) › Máquinas (só cadastro técnico) › Visita técnica.
   A visita reúne as máquinas atendidas no dia; cada máquina recebe a análise de óleo (ISO, ppm, mcp, status),
   observações, fotos com legenda e anexos. Relatórios: visita da máquina, visita completa, histórico da máquina e cliente. */
(function () {
  const CFG = window.APP_CONFIG, D = window.Data;
  const $app = document.getElementById('app');
  const STATUS = [['Normal', 'var(--ok)'], ['Atenção', 'var(--warn)'], ['Crítico', 'var(--crit)']];
  const ST_HEX = { 'Normal': '#2E9B62', 'Atenção': '#D98B12', 'Crítico': '#C9362B' };
  const ST_HINT = { 'Normal': 'Dentro do padrão', 'Atenção': 'Acompanhar de perto', 'Crítico': 'Ação imediata' };
  const COLORS = ['#0E1270', '#0A78C8', '#2F7D58', '#5B4FB5', '#B5532F', '#1F7A8C', '#7A3E9D'];
  const METRICS = { iso: { l: 'ISO', d: 'ISO 4406 · código do meio (≥ 6 µm)' }, agua: { l: 'ppm', d: 'Água em ppm' }, verniz: { l: 'mcp', d: 'Verniz · mcp' } };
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
  const digits = s => String(s || '').replace(/\D/g, '');
  const hl = (txt, q) => { txt = String(txt || ''); if (!q) return esc(txt); const i = norm(txt).indexOf(q); return i < 0 ? esc(txt) : esc(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + q.length)) + '</mark>' + esc(txt.slice(i + q.length)); };
  const pill = st => st ? `<span class="pill s-${esc(st.split(' ')[0])}">${esc(st)}</span>` : '<span class="pill s-none">Sem visita</span>';
  const tagChip = t => t ? `<span class="n-tag">TAG ${esc(t)}</span>` : '';
  const byDateAsc = (a, b) => (a.data || '').localeCompare(b.data || '') || (a.numero || '').localeCompare(b.numero || '');
  const byName = (a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR');
  const isoMid = iso => { const p = String(iso || '').split('/'); const v = parseInt(p[1], 10); return p.length === 3 && !isNaN(v) ? v : null; };
  const metricVal = (a, k) => { if (k === 'iso') return isoMid(a.iso); const n = parseFloat(String(a[k] || '').replace(',', '.')); return isNaN(n) ? null : n; };
  const PLUS = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const SEARCH = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
  const SYNC = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M20 12a8 8 0 0 1-14 5.3M4 12a8 8 0 0 1 14-5.3"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>';
  const PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 5l12 7-12 7z" fill="currentColor"/></svg>';
  const DOWN = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2800); }
  function go(view) { stack.push(view); history.pushState({ d: stack.length }, ''); render(); window.scrollTo(0, 0); }
  function back() { if (stack.length > 1) { history.back(); } }
  function replaceView(view) { form = null; stack[stack.length - 1] = view; render(); window.scrollTo(0, 0); }
  window.addEventListener('popstate', () => { if (stack.length > 1) { stack.pop(); form = null; render(); } });
  const cur = () => stack[stack.length - 1];

  // ---------- CNPJ / CPF ----------
  function cnpjOk(d) {
    if (!/^\d{14}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
    const calc = (b, w) => { const s = [...b].reduce((a, x, i) => a + (+x) * w[i], 0) % 11; return s < 2 ? 0 : 11 - s; };
    const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], w2 = [6].concat(w1);
    const d1 = calc(d.slice(0, 12), w1), d2 = calc(d.slice(0, 12) + d1, w2);
    return d.endsWith('' + d1 + d2);
  }
  function cpfOk(d) {
    if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
    const calc = n => { let s = 0; for (let i = 0; i < n; i++) s += (+d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return calc(9) === +d[9] && calc(10) === +d[10];
  }
  function maskDoc(v) {
    const d = digits(v).slice(0, 14);
    if (d.length <= 11) return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
    return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  // Situação do CNPJ digitado: { ok, msg, cls, dup }
  function docCheck(value, clientes, selfId, original) {
    const d = digits(value);
    if (!d) return original ? { ok: true, cls: 'info', msg: 'Este cliente ainda não tem CNPJ. Informe para evitar cadastro repetido.' } : { ok: false, cls: 'info', msg: 'Informe o CNPJ (ou o CPF, se for pessoa física). Não é possível cadastrar o mesmo número duas vezes.' };
    const dup = clientes.find(c => c.appId !== selfId && digits(c.cnpj) === d);
    if (dup) return { ok: false, cls: 'dup', dup, msg: 'Este número já está cadastrado' };
    if (d === digits(original)) return { ok: true, cls: '', msg: '' };
    if (d.length === 14) return cnpjOk(d) ? { ok: true, cls: 'ok', msg: 'CNPJ válido e disponível' } : { ok: false, cls: 'dup', msg: 'CNPJ inválido: confira os números.' };
    if (d.length === 11 && cpfOk(d)) return { ok: true, cls: 'ok', msg: 'CPF válido e disponível' };
    if (d.length === 11) return { ok: false, cls: 'info', msg: 'Faltam 3 dígitos para o CNPJ (ou o CPF está incorreto).' };
    return { ok: false, cls: 'info', msg: d.length < 14 ? `Faltam ${14 - d.length} dígitos para o CNPJ.` : 'Número inválido.' };
  }
  const docMsgHtml = r => !r.msg ? '' : `<div class="n-note ${r.cls}">${r.dup ? `<b>${esc(r.msg)}</b><br>${esc(r.dup.nome)}${r.dup.cidade ? ' · ' + esc(r.dup.cidade) : ''}<br><button type="button" class="lnk" data-act="abrirDup" data-id="${esc(r.dup.appId)}">Abrir o cliente existente</button>` : esc(r.msg)}</div>`;

  // ---------- dados derivados ----------
  // Só contam as análises de visitas concluídas (rascunhos ficam de fora do histórico e dos relatórios).
  async function loadAll() {
    const [cli, maq, vis, ans] = await Promise.all([D.all('clientes'), D.all('maquinas'), D.all('visitas'), D.all('analises')]);
    const done = new Set(vis.filter(v => v.situacao !== 'rascunho').map(v => v.appId));
    const concl = ans.filter(a => done.has(a.visitaAppId)).sort(byDateAsc);
    return { cli, maq, vis, ans, concl };
  }
  const histOf = (concl, mid) => concl.filter(a => a.maquinaAppId === mid);
  const lastOf = (concl, mid) => { const h = histOf(concl, mid); return h[h.length - 1]; };
  function mergeFiles(remote, local) {
    const out = (remote || []).map(r => Object.assign({}, r));
    local.forEach(l => { if (!out.some(o => o.key === l.key || o.path === l.path)) out.push({ name: l.name, path: l.path, key: l.key, legenda: l.legenda || '' }); });
    return out;
  }
  // Relatório mais recente de um registro: um gerado agora (ainda não enviado) vale mais que o do SharePoint.
  function relOf(rec, files) {
    const novo = files.filter(f => f.kind === 'relatorio' && !f.uploaded).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')).slice(-1);
    if (novo.length) return { name: novo[0].name, path: novo[0].path, key: novo[0].key };
    return mergeFiles(rec.relatorio, files.filter(f => f.kind === 'relatorio')).slice(-1)[0] || null;
  }
  // Quantidade de fotos de uma análise, contando as que ainda estão só no celular
  const nFotos = (a, files) => mergeFiles(a.fotos, files.filter(f => f.coletaAppId === a.appId && f.kind === 'fotos')).length;
  const pastaMaq = (m, cli) => m.pasta || `${safe(cli && cli.nome)}/${safe(m.nome)} - ${safe(m.tag)}`;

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
    else txt = (D.DEMO ? 'Demonstração · dados só neste navegador' : 'Sincronizado com o SharePoint') + (s.last ? ' · ' + new Date(s.last).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
    el.innerHTML = `<i class="dot"></i><span class="txt">${esc(txt)}</span><button class="n-syncbtn${s.syncing ? ' run' : ''}" data-act="sync" aria-label="Sincronizar" ${s.syncing ? 'disabled' : ''}>${SYNC}</button>`;
  }
  D.onStatus(s => { const prevErr = syncState.error; syncState = s; paintSync(); if (s.error && s.error !== prevErr && !s.syncing) toast(s.error); });

  // ---------- 1 · Início ----------
  async function vClientes() {
    const all = await loadAll();
    const last = {}; all.concl.forEach(a => { last[a.maquinaAppId] = a; });
    const migrated = await D.meta.get('migrated');
    cur().data = { cli: all.cli, maq: all.maq, last };
    const u = D.user() || {}; const name = u.name || '';
    let dia = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); dia = dia.charAt(0).toUpperCase() + dia.slice(1);
    const q = cur().q || '';
    const dups = dupGroups(all.cli);
    return `<main class="n-home">
      <div class="n-hd"><div><small>${esc(dia)}</small><h1>Olá, ${esc(name.split(' ')[0] || 'técnico')}</h1></div>
        <button class="n-av" data-act="perfil" aria-label="Sair da conta" title="${esc(name)}">${esc(initials(name))}</button></div>
      <div class="n-sync" id="syncbar"></div>
      ${migrated ? '' : `<div class="n-banner"><b>Análises da versão 2</b><span>Traga as coletas já registradas: cada coleta vira uma visita técnica da máquina.</span><div class="row"><button class="btn g" data-act="migrar">Trazer análises</button><button class="btn out" data-act="migrarDepois">Agora não</button></div></div>`}
      ${dups.length ? `<button class="n-banner warn" data-go="duplicados"><b>${dups.length} ${dups.length === 1 ? 'CNPJ repetido' : 'CNPJs repetidos'}</b><span>Toque para juntar os cadastros da mesma empresa.</span></button>` : ''}
      <label class="n-search${q ? ' has' : ''}">${SEARCH}<input id="q" type="search" placeholder="Buscar cliente, CNPJ, máquina ou TAG" value="${esc(q)}" autocomplete="off" aria-label="Buscar cliente, CNPJ, máquina ou TAG"><button class="x" data-act="clearq" aria-label="Limpar busca">✕</button></label>
      <div id="list">${homeList()}</div></main>
      <button class="n-fab" data-go="clienteForm">${PLUS}<span class="lbl">Novo cliente</span></button>`;
  }
  function homeList() {
    const dt = cur().data; if (!dt) return '';
    const q = norm((cur().q || '').trim()), qd = digits(q);
    const rows = dt.cli.slice().sort(byName).map(c => {
      const ms = dt.maq.filter(m => m.clienteAppId === c.appId);
      if (!q) return { c, ms };
      const byCli = [c.nome, c.cidade, c.uf, c.cnpj, c.contato, c.telefone, c.email].some(x => norm(x).includes(q)) || (qd.length >= 3 && digits(c.cnpj).includes(qd));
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
        <span class="t"><b>${hl(c.nome, q)}</b><small>${r.ms.length} ${r.ms.length === 1 ? 'máquina' : 'máquinas'}${c.cnpj ? ' · ' + esc(c.cnpj) : ''}</small>${extra}</span><span class="chev">›</span></button>`;
    }).join('');
  }
  const dupGroups = cli => { const g = {}; cli.forEach(c => { const d = digits(c.cnpj); if (d) (g[d] = g[d] || []).push(c); }); return Object.values(g).filter(x => x.length > 1); };

  // Clientes com o mesmo CNPJ (ex.: cadastrados em dois celulares sem internet)
  async function vDuplicados() {
    const all = await loadAll(); const groups = dupGroups(all.cli);
    const count = c => all.maq.filter(m => m.clienteAppId === c.appId).length;
    return header('CNPJs repetidos', 'Escolha o cadastro que fica. Máquinas e visitas do outro passam para ele.', { nosync: true }) + `<main class="body">
      ${groups.length ? groups.map(g => `<div class="n-dupg"><small>CNPJ ${esc(g[0].cnpj)}</small>${g.map(c => `<div class="n-dupc"><span><b>${esc(c.nome)}</b><small>${count(c)} máquina(s) · ${esc([c.cidade, c.uf].filter(Boolean).join(' – ') || 'sem cidade')}</small></span>
        <button class="btn g" data-act="juntar" data-keep="${esc(c.appId)}" data-others="${esc(g.filter(x => x !== c).map(x => x.appId).join(','))}">Manter este</button></div>`).join('')}</div>`).join('')
      : '<div class="empty"><b>Nenhum CNPJ repetido</b>Todos os clientes têm números diferentes.</div>'}</main>`;
  }

  // ---------- 2 · Cliente ----------
  async function vCliente() {
    const c = await D.get('clientes', cur().id); if (!c) return vGone();
    const all = await loadAll();
    const ms = all.maq.filter(m => m.clienteAppId === c.appId).sort(byName);
    const vs = all.vis.filter(v => v.clienteAppId === c.appId).sort((a, b) => b.data.localeCompare(a.data));
    const rasc = vs.filter(v => v.situacao === 'rascunho'), feitas = vs.filter(v => v.situacao !== 'rascunho');
    const tab = cur().tab || 'maq';
    const rows = ms.map((m, i) => {
      const h = histOf(all.concl, m.appId), l = h[h.length - 1];
      return `<button class="n-m" style="animation-delay:${Math.min(i, 12) * 40}ms" data-go="maquina" data-id="${esc(m.appId)}" data-s="${esc(norm([m.nome, m.tag, m.modelo, m.fabricante].join(' ')))}">
        <span class="t"><b>${esc(m.nome)}</b>${tagChip(m.tag)}<small>${l ? 'Última visita: ' + esc(fmtDate(l.data)) + (l.iso ? ' · ISO ' + esc(l.iso) : '') : 'Nenhuma visita ainda'}</small></span>
        <span class="r">${pill(l && l.status)}${spark(h)}</span></button>`;
    }).join('');
    const vrows = feitas.map(v => {
      const it = all.ans.filter(a => a.visitaAppId === v.appId);
      return `<button class="n-vis" data-go="visita" data-id="${esc(v.appId)}"><span class="h"><b>${esc(fmtDate(v.data))}</b><small>${esc(v.tecnico || '')}</small></span>
        <small>${it.length} ${it.length === 1 ? 'máquina' : 'máquinas'}</small>
        <span class="mini">${it.map(a => { const m = all.maq.find(x => x.appId === a.maquinaAppId); return `<span style="border-color:${ST_HEX[a.status] || 'var(--line)'}">${esc(m ? m.tag || m.nome : '?')} · ${esc(a.status || '—')}</span>`; }).join('')}</span></button>`;
    }).join('');
    const cd = [[digits(c.cnpj).length === 11 ? 'CPF' : 'CNPJ', c.cnpj], ['Cidade / UF', [c.cidade, c.uf].filter(Boolean).join(' – ')], ['Contato', c.contato], ['Telefone', c.telefone], ['E-mail', c.email]]
      .filter(([, b]) => b).map(([a, b]) => `<div><small>${a}</small><b>${esc(b)}</b></div>`).join('');
    const cOpen = !!cur().cliOpen, mq = cur().mq || '';
    const tog = `<button class="n-tog${cOpen ? ' open' : ''}" data-act="cliDados" aria-expanded="${cOpen}" aria-controls="cliDados" aria-label="Dados do cliente">${DOWN}</button>`;
    return nHeader([c.cidade, c.uf].filter(Boolean).join(' – ') || 'Cliente', c.nome, 'editCliente', '', tog) + `<main class="n-pg">
      <div class="n-clix${cOpen ? ' open' : ''}" id="cliDados"><div><section class="n-dados"><div class="in"><div class="sec">Dados do cliente</div>${cd ? `<div class="kv">${cd}</div>` : '<span style="color:var(--muted)">Nenhum dado além do nome. Toque no lápis para completar.</span>'}</div></section></div></div>
      <hr class="n-div">
      <div class="n-acts"><button class="btn g" data-act="novaVisita" ${ms.length ? '' : 'disabled'}>${PLAY}Iniciar visita técnica</button><button class="btn out" data-act="pdfCliente" aria-label="Relatório do cliente em PDF">PDF</button></div>
      ${rasc.map(v => { const it = all.ans.filter(a => a.visitaAppId === v.appId), ok = it.filter(a => a.status).length;
        return `<button class="n-banner" data-go="visita" data-id="${esc(v.appId)}"><b>Visita em andamento · ${esc(fmtDate(v.data))}</b><span>${ok} de ${it.length} ${it.length === 1 ? 'máquina preenchida' : 'máquinas preenchidas'}. Toque para continuar.</span></button>`; }).join('')}
      <div class="n-tabs" role="tablist"><button role="tab" data-act="tab" data-tab="maq" aria-selected="${tab === 'maq'}">Máquinas · ${ms.length}</button><button role="tab" data-act="tab" data-tab="vis" aria-selected="${tab === 'vis'}">Visitas · ${feitas.length}</button></div>
      ${tab === 'maq' ? `${ms.length > 2 ? `<label class="n-search${mq ? ' has' : ''}">${SEARCH}<input id="mq" type="search" placeholder="Buscar máquina ou TAG deste cliente" value="${esc(mq)}" autocomplete="off" aria-label="Buscar máquina ou TAG deste cliente"><button class="x" data-act="clearmq" aria-label="Limpar busca">✕</button></label>` : ''}
      <div class="n-list">${rows || '<div class="empty"><b>Nenhuma máquina cadastrada</b>Toque em “Nova máquina”.</div>'}</div>`
      : `<div class="n-list">${vrows || '<div class="empty"><b>Nenhuma visita ainda</b>Toque em “Iniciar visita técnica”.</div>'}</div>`}
      </main>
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

  // ---------- 3 · Máquina: visitas técnicas, gráfico e dados ----------
  async function vMaquina() {
    const m = await D.get('maquinas', cur().id); if (!m) return vGone();
    const cli = await D.get('clientes', m.clienteAppId);
    const all = await loadAll(); const h = histOf(all.concl, m.appId);
    const files = await D.filesOf(m.appId);
    const fotos = mergeFiles(m.fotos, files.filter(f => f.kind === 'fotos'));
    const anexos = mergeFiles(m.anexos, files.filter(f => f.kind === 'anexos'));
    const rel = relOf(m, files);
    cur().files = { fotos, anexos, rel };
    const rasc = all.ans.filter(a => a.maquinaAppId === m.appId && !all.concl.includes(a));
    const allFiles = await D.all('files');
    const metric = cur().metric || 'iso';
    const hist = h.slice().reverse().map(a => `<div class="n-hi"><span class="rail"><i style="background:${ST_HEX[a.status] || '#8A90A6'}"></i><u></u></span>
        <span class="box"><button class="t" data-go="analiseForm" data-id="${esc(a.appId)}"><b>${esc(fmtDate(a.data))}</b><small>ISO <span class="mono">${esc(a.iso || '—')}</span> · ${esc(a.agua || '—')} ppm · ${esc(a.verniz || '—')} mcp${nFotos(a, allFiles) ? ' · ' + nFotos(a, allFiles) + ' foto(s)' : ''}</small>${a.observacoes ? `<small class="obs">${esc(a.observacoes)}</small>` : ''}</button>
        <span class="r">${pill(a.status)}<button class="n-pdfmini" data-act="pdfAnalise" data-id="${esc(a.appId)}" aria-label="Relatório desta visita em PDF">PDF</button></span></span></div>`).join('');
    const dados = [['Modelo', m.modelo], ['Fabricante', m.fabricante], ['Cadastro', fmtDate(m.data)], ['Usuário', m.tecnico], ['Temperatura', m.temperatura && m.temperatura + ' °C'], ['Pressão', m.pressao && m.pressao + ' bar'],
      ['Tipo de óleo', m.tipoOleo], ['Volume de óleo', m.volume && m.volume + ' L'], ['Conexão de pressão', m.conexaoPressao], ['Conexão de retorno', m.conexaoRetorno], ['Tensão', m.tensao]]
      .map(([a, b]) => `<div><small>${a}</small><b>${esc(b || '—')}</b></div>`).join('');
    const open = cur().dadosOpen, anOpen = !!cur().anOpen; // as duas seções começam minimizadas
    const dadosSec = `<section class="n-dados${open ? ' open' : ''}"><button class="hd" data-act="dados" aria-expanded="${!!open}">Dados da máquina<span class="chev" aria-hidden="true">›</span></button>
        <div class="bd"><div><div class="in"><div class="kv">${dados}</div>
          ${m.observacoes ? `<div class="obsx"><small>Observações</small>${esc(m.observacoes).replace(/\n/g, '<br>')}</div>` : ''}
          <div class="sec">Fotos da máquina (${fotos.length})</div>
          ${fotos.length ? `<div class="photos">${fotos.map((x, i) => `<div class="ph"><img data-thumb="${i}" alt="${esc(x.legenda || x.name)}"></div>`).join('')}</div>` : '<span style="color:var(--muted)">Sem fotos.</span>'}
          <div class="sec">Anexos (${anexos.length})</div>
          <div class="files">${anexos.map((x, i) => `<div class="file"><span>${esc(x.name)}</span><button data-act="verAnexo" data-i="${i}" style="color:var(--brand)">Abrir</button></div>`).join('') || '<span style="color:var(--muted)">Sem anexos.</span>'}</div>
        </div></div></div></section>`;
    const chart = h.length > 1 ? `<div class="n-hchart"><div class="n-chips">${Object.keys(METRICS).map(k => `<button data-act="metric" data-k="${k}" aria-pressed="${metric === k}">${METRICS[k].l}</button>`).join('')}</div>${lightChart(h, metric) || `<p class="n-cmpnote plain">Sem valores de ${METRICS[metric].l} suficientes para o gráfico.</p>`}<small class="cap">${METRICS[metric].d}</small></div>` : '';
    const anSec = `<section class="n-dados n-anal${anOpen ? ' open' : ''}"><button class="hd" data-act="analise" aria-expanded="${anOpen}">Visitas técnicas<small class="cnt">${h.length} ${h.length === 1 ? 'visita' : 'visitas'}</small><span class="chev" aria-hidden="true">›</span></button>
        <div class="bd"><div><div class="in">${h.length ? `${chart}<div class="n-hist">${hist}</div>` : '<div class="empty" style="padding:14px 6px"><b>Nenhuma visita técnica</b>Toque em “Nova visita” para registrar.</div>'}</div></div></div></section>`;
    return nHeader(cli ? cli.nome : 'Máquina', m.nome, 'editMaquina', tagChip(m.tag)) + `<main class="n-pg">
      ${rasc.length ? `<button class="n-banner" data-go="visita" data-id="${esc(rasc[0].visitaAppId)}"><b>Visita em andamento · ${esc(fmtDate(rasc[0].data))}</b><span>Esta máquina está numa visita ainda não finalizada.</span></button>` : ''}
      <div class="n-pdfrow"><button class="btn g" data-act="verPdf" ${h.length ? '' : 'disabled'}>${h.length ? 'Relatório completo da máquina (PDF)' : 'Relatório depois da primeira visita'}</button><button class="btn out" data-act="regerarPdf" ${h.length ? '' : 'disabled'} aria-label="Gerar o relatório novamente">↻</button></div>
      ${dadosSec}
      ${anSec}
      </main><button class="n-fab g" data-act="novaVisita" data-maq="${esc(m.appId)}">${PLUS}<span class="lbl">Nova visita</span></button>`;
  }
  function lightChart(an, k) {
    const pts = an.map(a => ({ v: metricVal(a, k), s: a.status, d: a.data })).filter(p => p.v != null); if (pts.length < 2) return '';
    const W = 320, H = 120, pad = 26, vals = pts.map(p => p.v), span = Math.max(1, Math.max(...vals) - Math.min(...vals)), lo = Math.min(...vals) - span * .15, hi = Math.max(...vals) + span * .15;
    const X = i => pad + 4 + i * (W - 2 * pad - 4) / (pts.length - 1), Y = x => H - pad - (x - lo) / (hi - lo) * (H - 2 * pad - 6);
    const P = pts.map((p, i) => [X(i), Y(p.v)]), d = P.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const ticks = [...new Set([Math.min(...vals), (Math.min(...vals) + Math.max(...vals)) / 2, Math.max(...vals)].map(t => Math.round(t)))];
    const g = ticks.map(t => `<line x1="${pad + 2}" x2="${W - 8}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" stroke="var(--line)"/><text x="${pad - 2}" y="${(Y(t) + 4).toFixed(1)}" font-size="10" text-anchor="end" fill="var(--muted)">${t}</text>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(METRICS[k].d)} por visita">${g}<path class="area" d="${d} L${P[P.length - 1][0].toFixed(1)} ${H - pad} L${P[0][0].toFixed(1)} ${H - pad} Z" fill="rgba(14,18,112,.08)"/>
      <path class="ln" pathLength="1" d="${d}" fill="none" stroke="var(--brand)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${P.map((p, i) => `<circle class="pt" style="--i:${i}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === P.length - 1 ? 7 : 5}" fill="${ST_HEX[pts[i].s] || '#8A90A6'}" stroke="#fff" stroke-width="2"/>`).join('')}
      ${pts.map((p, i) => `<text x="${X(i).toFixed(1)}" y="${H - 6}" font-size="10" text-anchor="middle" fill="var(--muted)">${esc(fmtDate(p.d).slice(0, 5))}</text>`).join('')}</svg>`;
  }
  async function paintThumbs() {
    const v = cur(); const list = v.v === 'maquina' && v.files ? v.files.fotos : null;
    for (const img of document.querySelectorAll('img[data-thumb]')) {
      const f = list ? list[+img.dataset.thumb] : null; if (!f) continue;
      try { const b = await D.fileBlob(f); if (b) img.src = URL.createObjectURL(b); else img.alt = 'Disponível online'; } catch (e) { img.alt = 'Erro ao carregar'; }
      img.onclick = () => img.src && viewer(f.legenda || f.name, img.src, 'img');
    }
  }

  // ---------- cadastro de cliente (CNPJ único) ----------
  async function vClienteForm() {
    const c = cur().id ? await D.get('clientes', cur().id) : {};
    form = form || Object.assign({}, c);
    const clientes = await D.all('clientes'); cur().clientes = clientes;
    const chk = docCheck(form.cnpj, clientes, c.appId, c.cnpj);
    const fld = (k, l, t, extra) => `<div class="f"><label for="f_${k}">${l}</label><input class="in" id="f_${k}" data-k="${k}" type="${t || 'text'}" value="${esc(form[k] || '')}" ${extra || ''}></div>`;
    return header(c.appId ? 'Editar cliente' : 'Novo cliente', '', { nosync: true }) + `<main class="body"><div class="form">
      ${fld('cnpj', 'CNPJ (ou CPF) *', 'text', 'inputmode="numeric" autocomplete="off" placeholder="00.000.000/0000-00"')}<div id="cnpjMsg">${docMsgHtml(chk)}</div>
      ${fld('nome', 'Nome do cliente *')}
      <div class="two">${fld('cidade', 'Cidade')}${fld('uf', 'UF')}</div>
      ${fld('contato', 'Contato')}<div class="two">${fld('telefone', 'Telefone', 'tel')}${fld('email', 'E-mail', 'email')}</div>
      <div class="actions"><button class="btn g" data-act="saveCliente">Salvar cliente</button>
      ${c.appId ? (cur().confirm ? `<div class="card" style="display:block;cursor:default"><b>Excluir o cliente e todas as máquinas e visitas dele?</b><div class="two" style="margin-top:10px"><button class="btn out" data-act="cancelDel">Cancelar</button><button class="btn danger" data-act="delCliente">Excluir</button></div></div>` : '<button class="btn danger" data-act="askDel">Excluir cliente</button>') : ''}</div></div></main>`;
  }

  // ---------- 4 · Máquina: só o cadastro técnico ----------
  const num = v => { const n = parseFloat(String(v || '').replace(',', '.')); return isNaN(n) ? null : n; };
  const isoParts = () => { const p = String(form.iso || '').split('/'); return [0, 1, 2].map(i => p[i] || ''); };
  const SECS = [
    { id: 'du', t: 'Data e usuário', ok: f => !!f.data, sum: f => [fmtDate(f.data), f.tecnico].filter(Boolean).join(' · ') },
    { id: 'maq', t: 'Máquina', req: true, ok: f => !!f.nome && !!f.tag, sum: f => [f.nome, f.tag && 'TAG ' + f.tag].filter(Boolean).join(' · ') || 'Nome, TAG, modelo e fabricante' },
    { id: 'med', t: 'Medições', ok: f => !!f.temperatura || !!f.pressao, sum: f => [f.temperatura && f.temperatura + ' °C', f.pressao && f.pressao + ' bar'].filter(Boolean).join(' · ') || 'Temperatura e pressão' },
    { id: 'oleo', t: 'Óleo e conexões', ok: f => !!f.tipoOleo, sum: f => [f.tipoOleo, f.volume && f.volume + ' L', f.tensao].filter(Boolean).join(' · ') || 'Tipo de óleo, volume, conexões e tensão' },
    { id: 'ax', t: 'Fotos, anexos e observações', ok: f => (f.newFotos.length + (f.oldPrev || []).length + f.newAnexos.length) > 0 || !!f.observacoes, sum: f => { const n = f.newFotos.length + (f.oldPrev || []).length; return [n && n + ' foto(s)', f.newAnexos.length && f.newAnexos.length + ' documento(s)', f.observacoes && 'com observação'].filter(Boolean).join(' · ') || 'Placa, visão geral, manuais e observações'; } }
  ];
  const isoBlock = () => { const ip = isoParts(); return `<small class="lbl">ISO · 4406 · o código do meio vai para o gráfico</small><div class="n-iso">${ip.map((x, i) => `<div class="${i === 1 ? 'mid' : ''}"><small>${['≥ 4 µm', '≥ 6 µm', '≥ 14 µm'][i]}</small>
      <input id="iso${i}" data-iso="${i}" inputmode="numeric" maxlength="2" value="${esc(x)}" placeholder="—" aria-label="ISO ${['≥ 4 µm', '≥ 6 µm', '≥ 14 µm'][i]}">
      <div class="pm"><button type="button" data-act="isoDec" data-i="${i}" aria-label="Diminuir">−</button><button type="button" data-act="isoInc" data-i="${i}" aria-label="Aumentar">+</button></div></div>`).join('')}</div>`; };
  const stBlock = () => `<small class="lbl">Status *</small><div class="n-sts">${STATUS.map(([s]) => `<button type="button" data-status="${s}" aria-pressed="${form.status === s}" style="--c:${ST_HEX[s]}"><i></i><span><b>${s}</b><small>${ST_HINT[s]}</small></span></button>`).join('')}</div>`;
  const txt = (key, label, attrs) => `<label class="n-fld"><small>${label}</small><input id="f_${key}" data-k="${key}" value="${esc(form[key] || '')}" ${attrs || ''}></label>`;

  async function vMaquinaForm() {
    const v = cur();
    const m = v.id ? await D.get('maquinas', v.id) : null;
    const cliId = m ? m.clienteAppId : v.cli; const cli = await D.get('clientes', cliId);
    if (!form) {
      form = Object.assign({ data: today() }, m || { clienteAppId: cliId },
        { tecnico: m ? m.tecnico : D.user().name, tecnicoEmail: m ? m.tecnicoEmail : D.user().username, newFotos: [], newAnexos: [], open: m ? '' : 'maq' });
    }
    if (m && !form.oldPrev) {
      form.oldPrev = [];
      const saved = mergeFiles(m.fotos, (await D.filesOf(m.appId)).filter(f => f.kind === 'fotos'));
      for (const f of saved) { try { const b = await D.fileBlob(f); if (b) form.oldPrev.push({ url: URL.createObjectURL(b), f }); } catch (e) { } }
    }
    const oldPrev = form.oldPrev || [];
    const stepper = (key, label, unit) => `<div class="n-meas"><small>${label}</small><div class="row"><button type="button" class="sb" data-act="dec" data-k2="${key}" aria-label="Diminuir ${label}">−</button>
      <label class="val"><input id="f_${key}" data-k="${key}" inputmode="decimal" value="${esc(form[key] || '')}" placeholder="—" aria-label="${label}"><span>${unit}</span></label>
      <button type="button" class="sb" data-act="inc" data-k2="${key}" aria-label="Aumentar ${label}">+</button></div></div>`;
    const body = {
      maq: txt('nome', 'Nome da máquina *', 'autocomplete="off" placeholder="Ex.: Prensa hidráulica 02"') + txt('tag', 'TAG *', 'autocomplete="off" autocapitalize="characters" placeholder="Ex.: PH-02"') + `<div class="two">${txt('modelo', 'Modelo', 'autocomplete="off"')}${txt('fabricante', 'Fabricante', 'autocomplete="off"')}</div>`,
      du: `<div class="two">${txt('data', 'Data do cadastro', 'type="date"')}<div class="n-fld ro"><small>Usuário</small><span>${esc(form.tecnico)}</span></div></div>`,
      med: stepper('temperatura', 'Temperatura', '°C') + stepper('pressao', 'Pressão', 'bar'),
      oleo: txt('tipoOleo', 'Tipo de óleo', 'autocomplete="off"') + `<div class="two">${txt('volume', 'Volume de óleo (L)', 'inputmode="decimal"')}${txt('tensao', 'Tensão', 'autocomplete="off"')}</div>`
        + txt('conexaoPressao', 'Conexão de pressão', 'autocomplete="off"') + txt('conexaoRetorno', 'Conexão de retorno', 'autocomplete="off"'),
      ax: `<label class="btn out n-attach" for="inAnexo">${PLUS}Foto ou arquivo da máquina</label><input id="inAnexo" type="file" multiple hidden>
        ${form.newAnexos.length ? `<div class="files">${form.newAnexos.map((a, i) => `<div class="file"><span>${esc(a.name)}</span><button type="button" data-delanexo="${i}">Remover</button></div>`).join('')}</div>` : ''}
        ${oldPrev.length + form.newFotos.length ? `<small class="lbl">Fotos da máquina (${oldPrev.length + form.newFotos.length} de até ${CFG.maxPhotos})</small><div class="photos">
          ${oldPrev.map((o, i) => `<div class="ph"><img src="${o.url}" alt="Imagem salva ${i + 1}"><button type="button" data-deloldfoto="${i}" aria-label="Excluir imagem">✕</button></div>`).join('')}
          ${form.newFotos.map((p, i) => `<div class="ph"><img src="${p.url}" alt="Imagem nova ${i + 1}"><button type="button" data-delfoto="${i}" aria-label="Remover imagem">✕</button></div>`).join('')}</div>` : ''}
        <label class="n-fld"><small>Observações</small><textarea id="f_observacoes" data-k="observacoes" rows="3">${esc(form.observacoes || '')}</textarea></label>`
    };
    return `<header class="n-ftop"><div class="n-ph"><button class="n-back" data-act="back" aria-label="Voltar">‹</button>
        <div class="t"><small>${m ? 'Editar máquina' : 'Nova máquina'}${navigator.onLine ? '' : ' · salva no celular até sincronizar'}</small><h1>${esc(cli ? cli.nome : '')}</h1></div><div class="n-ring" id="ring"></div></div>
        <div class="n-falta" id="falta"></div></header>
      <main class="n-pg n-form">${m ? '' : '<p class="n-note info" style="margin:0 0 10px">A análise de óleo não fica mais no cadastro. Depois de salvar, use “Iniciar visita técnica”.</p>'}
        ${SECS.map(s => `<section class="n-acc${form.open === s.id ? ' open' : ''}" id="acc_${s.id}">
        <button type="button" class="hd" data-act="acc" data-s="${s.id}" aria-expanded="${form.open === s.id}"><span class="ck" aria-hidden="true">✓</span>
          <span class="t"><b>${s.t}</b><small id="sum_${s.id}"></small></span><span class="chev" aria-hidden="true">›</span></button>
        <div class="bd"><div><div class="in">${body[s.id]}</div></div></div></section>`).join('')}
        ${m ? (v.confirm ? `<div class="card" style="display:block;cursor:default;margin-top:6px"><b>Excluir a máquina e todas as visitas dela?</b><br><span style="color:var(--muted)">Fotos e relatórios continuam na pasta do SharePoint.</span><div class="two" style="margin-top:10px"><button class="btn out" data-act="cancelDel">Cancelar</button><button class="btn danger" data-act="delMaquina">Excluir</button></div></div>` : '<button class="btn danger" style="margin-top:6px" data-act="askDel">Excluir máquina</button>') : ''}
      </main>
      <div class="n-foot"><button class="btn" id="saveBtn" data-act="saveMaquina">Salvar máquina</button></div>`;
  }

  // ---------- 5 · Visita técnica: escolher máquinas ----------
  async function vVisitaNova() {
    const v = cur();
    const vis = v.id ? await D.get('visitas', v.id) : null;
    const cliId = vis ? vis.clienteAppId : v.cli; const cli = await D.get('clientes', cliId); if (!cli) return vGone();
    const all = await loadAll();
    const ms = all.maq.filter(m => m.clienteAppId === cliId).sort(byName);
    if (!form) {
      const sel = vis ? all.ans.filter(a => a.visitaAppId === vis.appId).map(a => a.maquinaAppId) : (v.maq ? [v.maq] : []);
      form = { cli: cliId, data: vis ? vis.data : today(), sel, vid: vis ? vis.appId : '' };
    }
    const n = form.sel.length;
    return `<header class="n-ftop"><div class="n-ph"><button class="n-back" data-act="back" aria-label="Voltar">‹</button>
        <div class="t"><small>${esc(cli.nome)}</small><h1>${vis ? 'Máquinas da visita' : 'Nova visita técnica'}</h1></div></div></header>
      <main class="n-pg n-form">
        <div class="two"><label class="n-fld"><small>Data da visita</small><input id="f_data" data-k="data" type="date" value="${esc(form.data)}"></label><div class="n-fld ro"><small>Técnico</small><span>${esc(vis ? vis.tecnico : D.user().name)}</span></div></div>
        <div class="n-sec"><h2>Quais máquinas?</h2><button class="lnk" data-act="selAll">${n === ms.length ? 'Limpar' : 'Selecionar todas'}</button></div>
        ${ms.map(m => { const on = form.sel.includes(m.appId), l = lastOf(all.concl, m.appId);
          return `<button class="n-chk" role="checkbox" aria-checked="${on}" data-act="sel" data-id="${esc(m.appId)}"><span class="bx" aria-hidden="true">${on ? '✓' : ''}</span><span class="t"><b>${esc(m.nome)}</b>${tagChip(m.tag)}<small>${l ? 'Última visita ' + esc(fmtDate(l.data)) : 'Primeira visita'}</small></span>${l ? pill(l.status) : ''}</button>`; }).join('') || '<div class="empty"><b>Nenhuma máquina</b>Cadastre as máquinas do cliente antes.</div>'}
        ${vis ? '<p class="n-note info">Desmarcar uma máquina apaga o que já foi preenchido para ela nesta visita.</p>' : ''}
      </main>
      <div class="n-foot"><button class="btn ${n ? 'g' : 'n-off'}" data-act="selOk">${vis ? 'Salvar máquinas' : 'Continuar'} · ${n} ${n === 1 ? 'máquina' : 'máquinas'}</button></div>`;
  }
  async function saveSelecao() {
    readForm();
    if (!form.sel.length) return toast('Escolha pelo menos uma máquina.');
    if (!form.data) return toast('Informe a data da visita.');
    const u = D.user();
    let vis = form.vid ? await D.get('visitas', form.vid) : null;
    vis = await D.save('visitas', Object.assign({}, vis || { clienteAppId: form.cli, tecnico: u.name, tecnicoEmail: u.username, situacao: 'rascunho', observacoes: '', relatorio: [] },
      { data: form.data, numero: 'Visita · ' + fmtDate(form.data) }));
    const ans = (await D.all('analises')).filter(a => a.visitaAppId === vis.appId);
    for (const a of ans) {
      if (!form.sel.includes(a.maquinaAppId)) await D.remove('analises', a.appId);
      else if (a.data !== vis.data) await D.save('analises', { appId: a.appId, data: vis.data });
    }
    const maqs = await D.all('maquinas');
    for (const mid of form.sel) {
      if (ans.some(a => a.maquinaAppId === mid)) continue;
      const m = maqs.find(x => x.appId === mid);
      await D.save('analises', { visitaAppId: vis.appId, maquinaAppId: mid, clienteAppId: form.cli, data: vis.data, numero: ((m && (m.tag || m.nome)) || '') + ' · ' + vis.data,
        tecnico: vis.tecnico, iso: '', agua: '', verniz: '', status: '', observacoes: '', fotos: [], anexos: [], relatorio: [] });
    }
    const editing = !!form.vid; form = null;
    if (editing) { if (vis.situacao !== 'rascunho') await gerarRelatoriosVisita(vis.appId); return back(); }
    // A seleção vira o resumo da visita; a primeira máquina abre por cima dele.
    stack[stack.length - 1] = { v: 'visita', id: vis.appId };
    const first = await itensVisita(vis.appId);
    go({ v: 'analiseForm', id: first[0].analise.appId });
  }
  // Análises da visita com a máquina, em ordem de nome da máquina
  async function itensVisita(vid) {
    const [ans, maqs] = await Promise.all([D.all('analises'), D.all('maquinas')]);
    return ans.filter(a => a.visitaAppId === vid).map(a => ({ analise: a, maquina: maqs.find(m => m.appId === a.maquinaAppId) || { nome: '(máquina excluída)', tag: '' } }))
      .sort((x, y) => byName(x.maquina, y.maquina));
  }

  // ---------- 6 · Análise de uma máquina na visita ----------
  async function vAnaliseForm() {
    const v = cur();
    const a = await D.get('analises', v.id); if (!a) return vGone();
    const vis = await D.get('visitas', a.visitaAppId); const m = await D.get('maquinas', a.maquinaAppId);
    const itens = await itensVisita(a.visitaAppId);
    const idx = itens.findIndex(x => x.analise.appId === a.appId), rasc = !vis || vis.situacao === 'rascunho';
    if (!form) {
      const files = await D.filesOf(a.appId);
      const old = mergeFiles(a.fotos, files.filter(f => f.kind === 'fotos'));
      const fotos = [];
      for (const f of old) { let url = ''; try { const b = await D.fileBlob(f); if (b) url = URL.createObjectURL(b); } catch (e) { } fotos.push({ old: f, url, legenda: f.legenda || '' }); }
      form = Object.assign({}, a, { fotosF: fotos, anexosOld: mergeFiles(a.anexos, files.filter(f => f.kind === 'anexos')), newAnexos: [], removeFotos: [] });
    }
    const sts = x => x.analise.appId === a.appId ? (form.status ? 'done' : '') : (x.analise.status ? 'done' : '');
    const nxt = itens[idx + 1];
    return `<header class="n-ftop"><div class="n-ph"><button class="n-back" data-act="back" aria-label="Voltar">‹</button>
        <div class="t"><small>${rasc ? `Visita técnica · máquina ${idx + 1} de ${itens.length}` : 'Visita de ' + esc(fmtDate(a.data)) + ' · editar análise'}</small><h1>${esc(m ? m.nome : '')}</h1>${tagChip(m && m.tag)}</div></div>
        ${rasc && itens.length > 1 ? `<div class="n-stp">${itens.map(x => `<button data-act="irAnalise" data-id="${esc(x.analise.appId)}" aria-current="${x.analise.appId === a.appId}" class="${sts(x)}">${sts(x) ? '✓ ' : ''}${esc(x.maquina.tag || x.maquina.nome)}</button>`).join('')}</div>` : ''}</header>
      <main class="n-pg n-form"><section class="n-acc open n-solo"><div class="bd"><div><div class="in">
        <div class="n-secx">Análise de óleo</div>
        ${isoBlock()}
        <div class="two">
          <label class="n-fld n-big2"><small><b>ppm</b> · água</small><input id="f_agua" data-k="agua" inputmode="decimal" value="${esc(form.agua || '')}" placeholder="—" aria-label="Água em ppm"></label>
          <label class="n-fld n-big2"><small><b>mcp</b> · verniz</small><input id="f_verniz" data-k="verniz" inputmode="decimal" value="${esc(form.verniz || '')}" placeholder="—" aria-label="Verniz em mcp"></label>
        </div>
        ${stBlock()}
        <label class="n-fld"><small>Observações</small><textarea id="f_observacoes" data-k="observacoes" rows="3" placeholder="O que foi visto, recomendações…">${esc(form.observacoes || '')}</textarea></label>
      </div></div></div></section>
      <section class="n-acc open n-solo"><div class="bd"><div><div class="in">
        <div class="n-secx">Fotos e anexos <small>${form.fotosF.length} foto(s) · ${form.anexosOld.length + form.newAnexos.length} anexo(s)</small></div>
        ${form.fotosF.map((f, i) => `<div class="n-phl"><button type="button" class="th" data-act="verFoto" data-i="${i}" aria-label="Ver imagem ${i + 1}">${f.url ? `<img src="${f.url}" alt="">` : ''}<em>Imagem ${i + 1}</em></button>
          <label class="n-fld"><small>Legenda da imagem ${i + 1}</small><input id="leg_${i}" data-leg="${i}" value="${esc(f.legenda)}" placeholder="Ex.: ponto de coleta na linha de retorno" autocomplete="off"></label>
          <button type="button" class="x" data-act="rmFoto" data-i="${i}" aria-label="Remover imagem ${i + 1}">✕</button></div>`).join('')}
        <div class="files">${form.anexosOld.map((x, i) => `<div class="file"><span>📄 ${esc(x.name)}</span><button type="button" data-act="verAnexoA" data-i="${i}" style="color:var(--brand)">Abrir</button></div>`).join('')}
          ${form.newAnexos.map((x, i) => `<div class="file"><span>📄 ${esc(x.name)}</span><button type="button" data-delanexo="${i}">Remover</button></div>`).join('')}</div>
        <div class="two"><label class="btn out n-attach" for="inFoto">${PLUS}Foto</label><label class="btn out n-attach" for="inDoc">${PLUS}Anexo</label></div>
        <input id="inFoto" type="file" accept="image/*" multiple hidden><input id="inDoc" type="file" multiple hidden>
        <p class="n-note info">A legenda aparece no relatório em PDF, abaixo de cada imagem, a partir da página 2.</p>
      </div></div></div></section>
      ${!rasc ? (v.confirm ? `<div class="card" style="display:block;cursor:default"><b>Excluir esta análise da visita?</b><div class="two" style="margin-top:10px"><button class="btn out" data-act="cancelDel">Cancelar</button><button class="btn danger" data-act="delAnalise">Excluir</button></div></div>` : '<button class="btn danger" data-act="askDel">Excluir análise</button>') : ''}
      </main>
      <div class="n-foot">${rasc ? (nxt ? `<button class="btn" id="saveBtn" data-act="saveAnalise" data-next="${esc(nxt.analise.appId)}">Salvar e ir para ${esc(nxt.maquina.tag || nxt.maquina.nome)} ›</button>` : '<button class="btn g" id="saveBtn" data-act="saveAnalise" data-next="rev">Salvar e revisar a visita ›</button>')
        : '<button class="btn g" id="saveBtn" data-act="saveAnalise" data-next="back">Salvar e atualizar relatórios</button>'}</div>`;
  }
  // Grava a análise (campos, legendas, fotos e anexos). Não gera PDF.
  async function persistAnalise() {
    readForm();
    const a = await D.get('analises', form.appId); if (!a) return null;
    const m = await D.get('maquinas', a.maquinaAppId); const cli = await D.get('clientes', a.clienteAppId);
    const pasta = `${pastaMaq(m, cli)}/Visitas/${a.data}`;
    for (const f of form.removeFotos) await D.removeFile(a.appId, f);
    const isRemoved = f => form.removeFotos.some(r => (r.key && r.key === f.key) || r.path === f.path);
    // legendas das fotos já salvas
    const fotos = (a.fotos || []).filter(f => !isRemoved(f)).map(f => { const x = form.fotosF.find(y => y.old && (y.old.key === f.key || y.old.path === f.path)); return x ? Object.assign({}, f, { legenda: x.legenda }) : f; });
    for (const x of form.fotosF) if (x.old && x.old.key) await D.setFileMeta(x.old.key, { legenda: x.legenda });
    const rec = { appId: a.appId, iso: form.iso, agua: form.agua, verniz: form.verniz, status: form.status, observacoes: form.observacoes, fotos };
    await D.save('analises', rec);
    // fotos novas: TAG_AAAA-MM-DD_NN.jpg na pasta da visita
    const base = slug(m.tag) || slug(m.nome);
    const used = form.fotosF.map(x => x.old ? x.old.name : '').concat(form.removeFotos.map(f => f.name)).map(n => +((/_(\d+)\.jpe?g$/i.exec(n || '') || [])[1] || 0));
    let n = Math.max(0, ...used);
    for (const x of form.fotosF.filter(x => x.blob)) { n++; const name = `${base}_${a.data}_${String(n).padStart(2, '0')}.jpg`; await D.addFile(a.appId, 'fotos', name, `${pasta}/${name}`, x.blob, { legenda: x.legenda }); }
    for (const x of form.newAnexos) await D.addFile(a.appId, 'anexos', x.name, `${pasta}/anexos/${safe(x.name)}`, x.blob);
    return a;
  }
  async function saveAnalise(next) {
    const t = document.getElementById('saveBtn'); if (t) t.disabled = true;
    try {
      const a = await persistAnalise(); if (!a) return;
      const vis = await D.get('visitas', a.visitaAppId);
      if (vis && vis.situacao !== 'rascunho') {
        const ov = savingOverlay('Salvando a análise', ['Guardado no celular', 'Relatórios atualizados', navigator.onLine ? 'Enviado ao SharePoint' : 'Enviado ao sincronizar (sem internet agora)']); ov.step(1);
        await gerarRelatoriosVisita(vis.appId, [a.maquinaAppId]);
        ov.step(2); if (navigator.onLine) { try { await D.sync(); } catch (e) { } }
        ov.done(); form = null; toast('Análise salva · relatórios atualizados'); return back();
      }
      form = null; toast('Análise salva');
      if (next && next !== 'rev' && next !== 'back') return replaceView({ v: 'analiseForm', id: next });
      return back();
    } catch (e) { toast('Não foi possível salvar: ' + (e.message || e)); if (t) t.disabled = false; }
  }

  // ---------- 7 · Resumo da visita (revisar, finalizar, relatórios) ----------
  async function vVisita() {
    const v = cur();
    const vis = await D.get('visitas', v.id); if (!vis) return vGone();
    const cli = await D.get('clientes', vis.clienteAppId);
    const itens = await itensVisita(vis.appId);
    const rasc = vis.situacao === 'rascunho';
    const files = await D.filesOf(vis.appId); const rel = relOf(vis, files);
    v.rel = rel; const allFiles = await D.all('files');
    const falta = itens.filter(x => !x.analise.status).length;
    const rows = itens.map(({ analise: a, maquina: m }) => `<div class="n-rev"><button class="t" data-go="analiseForm" data-id="${esc(a.appId)}"><b>${esc(m.nome)}</b>${tagChip(m.tag)}
        <span class="mini"><span>ISO ${esc(a.iso || '—')}</span><span>${esc(a.agua || '—')} ppm</span><span>${esc(a.verniz || '—')} mcp</span><span>${nFotos(a, allFiles)} foto(s)</span></span>
        <small class="lnk">${rasc ? (a.status ? 'Editar ›' : 'Preencher ›') : 'Editar ›'}</small></button>
        <span class="r">${a.status ? pill(a.status) : '<span class="pill s-none">Incompleta</span>'}${rasc ? '' : `<button class="n-pdfmini" data-act="pdfAnalise" data-id="${esc(a.appId)}" aria-label="Relatório desta máquina em PDF">PDF</button>`}</span></div>`).join('');
    return nHeader(cli ? cli.nome : 'Visita', (rasc ? 'Visita em andamento' : 'Visita técnica') + ' · ' + fmtDate(vis.data), '', `<small class="n-sub2">${esc(vis.tecnico || '')} · ${itens.length} ${itens.length === 1 ? 'máquina' : 'máquinas'}</small>`) + `<main class="n-pg">
      ${rasc ? '' : `<div class="n-pdfrow"><button class="btn g" data-act="pdfVisita">Relatório da visita completa (PDF)</button><button class="btn out" data-act="regerarVisita" aria-label="Gerar os relatórios novamente">↻</button></div>`}
      <div class="n-sec"><h2>Máquinas</h2>${rasc ? '<button class="lnk" data-act="editSel">Adicionar ou remover</button>' : ''}</div>
      ${rows || '<div class="empty"><b>Nenhuma máquina nesta visita</b></div>'}
      <label class="n-fld" style="margin-top:12px"><small>Observações gerais da visita</small><textarea id="v_obs" rows="3" placeholder="Acompanhante, condições do local, próximos passos…">${esc(vis.observacoes || '')}</textarea></label>
      ${rasc ? (falta ? `<p class="n-note dup">Falta o status de ${falta} ${falta === 1 ? 'máquina' : 'máquinas'}. Toque nela para preencher.</p>` : '<p class="n-note ok">Tudo preenchido. Ao finalizar, os relatórios em PDF são gerados.</p>')
        : ''}
      <p class="n-note info">${rasc ? 'A visita fica salva no celular e pode ser continuada depois, mesmo sem internet.' : 'Cada máquina tem o relatório da visita (PDF) e o histórico completo na página dela.'}</p>
      ${v.confirm ? `<div class="card" style="display:block;cursor:default"><b>Excluir esta visita e as análises de todas as máquinas dela?</b><div class="two" style="margin-top:10px"><button class="btn out" data-act="cancelDel">Cancelar</button><button class="btn danger" data-act="delVisita">Excluir visita</button></div></div>` : '<button class="btn danger" data-act="askDel" style="margin-top:6px">Excluir visita</button>'}
      </main>
      <div class="n-foot">${rasc ? `<button class="btn ${falta ? 'n-off' : 'g'}" data-act="finalizar">✓ Finalizar visita</button>` : '<button class="btn" data-act="salvarObs">Salvar observações</button>'}</div>`;
  }

  // ---------- relatórios PDF ----------
  async function fotosDe(entries, extra) {
    const out = [];
    for (const f of entries) { try { const b = await D.fileBlob(f); if (b) out.push({ blob: b, legenda: f.legenda || '', extra: extra || '' }); } catch (e) { } }
    return out;
  }
  const fotosAnalise = async a => mergeFiles(a.fotos, (await D.filesOf(a.appId)).filter(f => f.kind === 'fotos'));
  // Grava o relatório no registro e apaga as versões anteriores (também as de outro nome).
  async function guardarRel(rec, name, path, blob) {
    const files = await D.filesOf(rec.appId);
    const antigos = mergeFiles(rec.relatorio, files.filter(f => f.kind === 'relatorio')).filter(f => f.path !== path);
    for (const f of antigos) await D.removeFile(rec.appId, f);
    await D.addFile(rec.appId, 'relatorio', name, path, blob);
  }
  async function pdfAnalise(aid) {
    const a = await D.get('analises', aid); const m = await D.get('maquinas', a.maquinaAppId); const cli = await D.get('clientes', a.clienteAppId);
    const all = await loadAll(); const h = histOf(all.concl, m.appId); const i = h.findIndex(x => x.appId === a.appId);
    const anterior = i > 0 ? h[i - 1] : h.filter(x => x.appId !== a.appId && x.data <= a.data).slice(-1)[0];
    const blob = await window.Relatorio.visitaMaquina({ cliente: cli, maquina: m, analise: a, anterior, fotos: await fotosDe(await fotosAnalise(a)) });
    const name = `relatorio_visita_${slug(m.tag || m.nome)}_${a.data}.pdf`;
    await guardarRel(a, name, `${pastaMaq(m, cli)}/Visitas/${a.data}/${name}`, blob);
  }
  async function pdfMaquina(mid) {
    const m = await D.get('maquinas', mid); const cli = await D.get('clientes', m.clienteAppId);
    const all = await loadAll(); const h = histOf(all.concl, mid);
    const files = await D.filesOf(mid);
    let fotos = await fotosDe(mergeFiles(m.fotos, files.filter(f => f.kind === 'fotos')).map(f => Object.assign({}, f, { legenda: f.legenda || 'Foto do cadastro da máquina' })));
    for (const a of h) fotos = fotos.concat(await fotosDe(await fotosAnalise(a), 'visita de ' + fmtDate(a.data)));
    const blob = await window.Relatorio.maquina({ cliente: cli, maquina: m, analises: h, fotos });
    const name = `relatorio_${slug(m.tag || m.nome)}.pdf`;
    await guardarRel(m, name, `${pastaMaq(m, cli)}/${name}`, blob);
  }
  async function pdfVisitaCompleta(vid) {
    const vis = await D.get('visitas', vid); const cli = await D.get('clientes', vis.clienteAppId);
    const itens = await itensVisita(vid); let fotos = [];
    for (const x of itens) fotos = fotos.concat(await fotosDe(await fotosAnalise(x.analise), x.maquina.tag || x.maquina.nome));
    const blob = await window.Relatorio.visita({ cliente: cli, visita: vis, itens, fotos });
    const mesmoDia = (await D.all('visitas')).filter(x => x.clienteAppId === vis.clienteAppId && x.data === vis.data).sort((a, b) => (a.appId > b.appId ? 1 : -1));
    const k = mesmoDia.findIndex(x => x.appId === vid);
    const name = `relatorio_visita_${vis.data}${k > 0 ? '_' + (k + 1) : ''}.pdf`;
    await guardarRel(vis, name, `${safe(cli && cli.nome)}/Visitas/${vis.data}/${name}`, blob);
  }
  async function pdfCliente(cid) {
    const c = await D.get('clientes', cid); const all = await loadAll();
    const maquinas = all.maq.filter(m => m.clienteAppId === cid).sort(byName);
    const analises = all.concl.filter(a => maquinas.some(m => m.appId === a.maquinaAppId));
    let fotos = [];
    for (const m of maquinas) for (const a of histOf(analises, m.appId)) fotos = fotos.concat(await fotosDe(await fotosAnalise(a), (m.tag || m.nome) + ', ' + fmtDate(a.data)));
    const blob = await window.Relatorio.cliente({ cliente: c, maquinas, analises, fotos });
    const name = `relatorio_cliente_${slug(c.nome)}.pdf`;
    await guardarRel(c, name, `${safe(c.nome)}/${name}`, blob);
  }
  // Depois de finalizar ou alterar uma visita: relatório de cada máquina, histórico de cada máquina e a visita completa.
  async function gerarRelatoriosVisita(vid, soMaquinas) {
    const itens = await itensVisita(vid);
    for (const x of itens) if (!soMaquinas || soMaquinas.includes(x.analise.maquinaAppId)) await pdfAnalise(x.analise.appId);
    for (const x of itens) if (!soMaquinas || soMaquinas.includes(x.analise.maquinaAppId)) await pdfMaquina(x.analise.maquinaAppId);
    if (itens.length) await pdfVisitaCompleta(vid);
  }
  async function abrirRel(ent, id, gerar) {
    const rec = await D.get(ent, id); if (!rec) return;
    let rel = relOf(rec, await D.filesOf(id));
    if (!rel) { toast('Gerando o relatório…'); await gerar(); rel = relOf(await D.get(ent, id), await D.filesOf(id)); D.sync().catch(() => {}); }
    return openFile(rel, 'pdf');
  }
  async function finalizar() {
    const v = cur(); const vis = await D.get('visitas', v.id);
    const itens = await itensVisita(vis.appId);
    if (!itens.length) return toast('Adicione pelo menos uma máquina.');
    const falta = itens.filter(x => !x.analise.status);
    if (falta.length) return toast('Preencha o status de: ' + falta.map(x => x.maquina.tag || x.maquina.nome).join(', '));
    const obs = document.getElementById('v_obs');
    const ov = savingOverlay('Finalizando a visita', ['Guardado no celular', 'Relatórios gerados', navigator.onLine ? 'Enviado ao SharePoint' : 'Enviado ao sincronizar (sem internet agora)']); ov.step(0);
    try {
      await D.save('visitas', { appId: vis.appId, situacao: 'concluida', observacoes: obs ? obs.value.trim() : vis.observacoes });
      ov.step(1); await gerarRelatoriosVisita(vis.appId);
      ov.step(2); if (navigator.onLine) { try { await D.sync(); } catch (e) { } }
      ov.done(); toast('Visita finalizada · relatórios gerados'); render();
    } catch (e) { ov.fail(); toast('Não foi possível finalizar: ' + (e.message || e)); }
  }

  // ---------- progresso e campos do formulário ----------
  function formProgress() {
    if (!form) return;
    const save = document.getElementById('saveBtn');
    if (cur().v === 'analiseForm') return;
    if (!document.getElementById('ring')) return;
    const done = SECS.filter(s => s.ok(form)); const pct = Math.round(done.length / SECS.length * 100); const C = 2 * Math.PI * 20;
    document.getElementById('ring').innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="none" stroke="var(--tint)" stroke-width="5"/><circle class="arc" cx="24" cy="24" r="20" fill="none" stroke="var(--green)" stroke-width="5" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct / 100)).toFixed(1)}"/></svg><b>${pct}%</b>`;
    SECS.forEach(s => { const el = document.getElementById('acc_' + s.id); if (!el) return; el.classList.toggle('done', s.ok(form)); document.getElementById('sum_' + s.id).textContent = s.sum(form); });
    const miss = SECS.filter(s => s.req && !s.ok(form)).map(() => 'nome e TAG da máquina');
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
    if (!form) return;
    document.querySelectorAll('[data-k]').forEach(el => { form[el.dataset.k] = el.value.trim(); });
    if (document.getElementById('iso0')) {
      const p = [0, 1, 2].map(i => document.getElementById('iso' + i).value.replace(/\D/g, ''));
      form.iso = p.some(Boolean) ? p.join('/') : '';
    }
    if (form.fotosF) document.querySelectorAll('[data-leg]').forEach(el => { const f = form.fotosF[+el.dataset.leg]; if (f) f.legenda = el.value.trim(); });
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
  const isImg = f => /^image\/(jpeg|png|webp|gif|bmp|heic|heif)$/i.test(f.type) || (!f.type && /\.(jpe?g|png|webp)$/i.test(f.name));

  // ---------- salvar ----------
  function savingOverlay(titulo, passos) {
    const o = document.createElement('div'); o.className = 'n-saving';
    o.innerHTML = `<h2>${esc(titulo)}</h2>${passos.map(s => `<div><i aria-hidden="true">✓</i>${s}</div>`).join('')}`;
    document.body.appendChild(o); const rows = [...o.querySelectorAll('div')];
    return { step(i) { rows.forEach((r, j) => { r.classList.toggle('on', j <= i); r.classList.toggle('ok', j < i); }); }, done() { rows.forEach(r => r.classList.add('on', 'ok')); setTimeout(() => o.remove(), 650); }, fail() { o.remove(); } };
  }
  async function saveMaquina() {
    readForm();
    if (!form.nome || !form.tag) { openSec('maq'); return toast('Informe o nome e a TAG da máquina.'); }
    form.tag = form.tag.toUpperCase();
    const ov = savingOverlay('Salvando a máquina', ['Guardado no celular', 'Fotos e anexos preparados', navigator.onLine ? 'Enviado ao SharePoint' : 'Enviado ao sincronizar (sem internet agora)']); ov.step(0);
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
      for (const f of removed) await D.removeFile(saved.appId, f);
      ov.step(1);
      const usedN = saved.fotos.concat((await D.filesOf(saved.appId)).filter(f => f.kind === 'fotos'), removed).map(f => +((/_(\d+)\.jpe?g$/i.exec(f.name || '') || [])[1] || 0));
      let n = Math.max(0, ...usedN); const base = slug(saved.tag) || slug(saved.nome);
      for (const p of form.newFotos) { n++; const name = `${base}_cadastro_${String(n).padStart(2, '0')}.jpg`; await D.addFile(saved.appId, 'fotos', name, `${pasta}/${name}`, p.blob, { legenda: 'Foto do cadastro da máquina' }); }
      for (const a of form.newAnexos) await D.addFile(saved.appId, 'anexos', a.name, `${pasta}/anexos/${safe(a.name)}`, a.blob);
      // Máquina que já tem visitas: o histórico em PDF é refeito com os dados novos.
      const all = await loadAll(); if (histOf(all.concl, saved.appId).length) await pdfMaquina(saved.appId);
      ov.step(2); if (navigator.onLine) { try { await D.sync(); } catch (e) { } }
      ov.done(); const editing = !!cur().id; form = null; toast('Máquina salva');
      if (editing) { history.back(); return; }
      stack[stack.length - 1] = { v: 'maquina', id: saved.appId }; await render(); window.scrollTo(0, 0);
    } catch (e) { ov.fail(); toast('Não foi possível salvar: ' + (e.message || e)); }
  }
  async function saveCliente() {
    readForm(); const v = cur();
    const orig = v.id ? await D.get('clientes', v.id) : null;
    if (!form.nome) return toast('Informe o nome do cliente.');
    const chk = docCheck(form.cnpj, await D.all('clientes'), orig && orig.appId, orig && orig.cnpj);
    if (!chk.ok) { document.getElementById('cnpjMsg').innerHTML = docMsgHtml(chk); document.getElementById('f_cnpj').focus(); return toast(chk.dup ? 'Este CNPJ já está cadastrado.' : 'Confira o CNPJ.'); }
    form.cnpj = digits(form.cnpj) ? maskDoc(form.cnpj) : '';
    const r = await D.save('clientes', form); form = null; toast('Cliente salvo');
    stack[stack.length - 1] = { v: 'cliente', id: r.appId }; if (v.id) { history.back(); } else render();
  }
  // Junta clientes com o mesmo CNPJ: máquinas e visitas passam para o que fica; os outros são excluídos.
  async function juntar(keep, others) {
    const all = await loadAll();
    for (const id of others) {
      for (const m of all.maq.filter(x => x.clienteAppId === id)) await D.save('maquinas', { appId: m.appId, clienteAppId: keep });
      for (const v of all.vis.filter(x => x.clienteAppId === id)) await D.save('visitas', { appId: v.appId, clienteAppId: keep });
      for (const a of all.ans.filter(x => x.clienteAppId === id)) await D.save('analises', { appId: a.appId, clienteAppId: keep });
      await D.remove('clientes', id);
    }
    toast('Cadastros juntados'); render();
  }

  // ----- visualizador -----
  function viewer(title, url, kind) {
    const v = document.createElement('div'); v.className = 'viewer';
    v.innerHTML = `<div class="vt"><b>${esc(title)}</b><a class="chip" href="${url}" target="_blank" rel="noopener">Abrir</a><button class="ib" aria-label="Fechar">✕</button></div>` +
      (kind === 'img' ? `<img src="${url}" alt="${esc(title)}">` : `<iframe src="${url}" title="${esc(title)}"></iframe>`);
    v.querySelector('button').onclick = () => v.remove(); document.body.appendChild(v);
  }
  async function openFile(f, kind) {
    if (!f) return toast('Relatório ainda não gerado.');
    try { const b = await D.fileBlob(f); if (b) return viewer(f.name, URL.createObjectURL(b), kind); } catch (e) { }
    if (f.url && navigator.onLine) window.open(f.url, '_blank'); else toast('Arquivo disponível quando houver conexão.');
  }

  // ----- login -----
  function vLogin() {
    return `<div class="login"><div><img src="icons/logo-v.png" alt="Triple R · PROativa"><h2>Cadastro de Máquinas</h2><p>Clientes, máquinas e visitas técnicas.</p></div>
      <div style="display:flex;flex-direction:column;gap:10px"><button class="ms" data-act="login"><span class="msq"><b style="background:#F25022"></b><b style="background:#7FBA00"></b><b style="background:#00A4EF"></b><b style="background:#FFB900"></b></span>Entrar com a conta Microsoft</button>
      <p style="font-size:12.5px">Acesso restrito a contas @${esc(CFG.allowedDomain)}</p></div></div>`;
  }
  function vGone() { return header('Registro não encontrado', '', { nosync: true }) + '<main class="body"><div class="empty"><b>Este registro foi excluído.</b></div></main>'; }

  // ----- render -----
  const VIEWS = { clientes: vClientes, cliente: vCliente, maquina: vMaquina, clienteForm: vClienteForm, maquinaForm: vMaquinaForm,
    visitaNova: vVisitaNova, analiseForm: vAnaliseForm, visita: vVisita, duplicados: vDuplicados };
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
    if (cur().v === 'maquinaForm') formProgress();
    if (focus) { const el = document.getElementById(focus); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { } } }
  }

  // ----- eventos -----
  $app.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { cur().q = t.value; t.closest('.n-search').classList.toggle('has', !!t.value); document.getElementById('list').innerHTML = homeList(); return; }
    if (t.id === 'mq') { cur().mq = t.value; t.closest('.n-search').classList.toggle('has', !!t.value); filterMaquinas(); return; }
    if (t.id === 'f_cnpj' && form) {
      const end = t.selectionStart === t.value.length; t.value = maskDoc(t.value); form.cnpj = t.value; if (end) t.setSelectionRange(t.value.length, t.value.length);
      const v = cur(); D.get('clientes', v.id || '').then(o => { document.getElementById('cnpjMsg').innerHTML = docMsgHtml(docCheck(t.value, v.clientes || [], o && o.appId, o && o.cnpj)); });
      return;
    }
    if (t.dataset.iso != null && form) { t.value = t.value.replace(/\D/g, '').slice(0, 2); readForm(); formProgress(); if (t.value.length === 2 && +t.dataset.iso < 2) document.getElementById('iso' + (+t.dataset.iso + 1)).focus(); return; }
    if (t.dataset.leg != null && form && form.fotosF) { const f = form.fotosF[+t.dataset.leg]; if (f) f.legenda = t.value; return; }
    if (t.dataset.k && form) { form[t.dataset.k] = t.value; formProgress(); }
  });
  $app.addEventListener('change', async e => {
    const id = e.target.id;
    if (id === 'inAnexo') {
      // Cadastro da máquina: imagens viram fotos da máquina; os demais arquivos ficam como anexos.
      const files = [...e.target.files];
      const imgs = files.filter(isImg), docs = files.filter(f => !isImg(f));
      readForm();
      docs.forEach(f => form.newAnexos.push({ name: f.name, blob: f }));
      const room = CFG.maxPhotos - (form.oldPrev || []).length - form.newFotos.length;
      for (const f of imgs.slice(0, Math.max(0, room))) { try { const b = await shrink(f); form.newFotos.push({ blob: b, url: URL.createObjectURL(b) }); } catch (er) { toast(er.message); } }
      if (imgs.length > room) toast(`Limite de ${CFG.maxPhotos} imagens por máquina.`);
      render();
    }
    if (id === 'inFoto' || id === 'inDoc') {
      // Visita: fotos ganham campo de legenda; anexos vão como estão.
      const files = [...e.target.files]; readForm();
      const imgs = id === 'inFoto' ? files.filter(isImg) : files.filter(isImg), docs = id === 'inDoc' ? files.filter(f => !isImg(f)) : [];
      docs.forEach(f => form.newAnexos.push({ name: f.name, blob: f }));
      const room = CFG.maxPhotos - form.fotosF.length;
      for (const f of imgs.slice(0, Math.max(0, room))) { try { const b = await shrink(f); form.fotosF.push({ blob: b, url: URL.createObjectURL(b), legenda: '' }); } catch (er) { toast(er.message); } }
      if (imgs.length > room) toast(`Limite de ${CFG.maxPhotos} imagens por máquina na visita.`);
      await render();
      if (imgs.length) { const ins = document.querySelectorAll('[data-leg]'); const last = ins[ins.length - 1]; if (last) { last.focus(); last.scrollIntoView({ block: 'center' }); } }
    }
  });
  $app.addEventListener('focusout', async e => {
    if (e.target.id === 'v_obs' && cur().v === 'visita') { const vis = await D.get('visitas', cur().id); if (vis && vis.situacao === 'rascunho' && (vis.observacoes || '') !== e.target.value.trim()) await D.save('visitas', { appId: vis.appId, observacoes: e.target.value.trim() }); }
  });
  $app.addEventListener('click', async e => {
    const t = e.target.closest('[data-go],[data-act],[data-status],[data-delfoto],[data-deloldfoto],[data-delanexo]'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.go) { form = null; return go({ v: d.go, id: d.id, cli: d.cli, maq: d.maq }); }
    if (d.status) {
      readForm(); form.status = d.status;
      document.querySelectorAll('.n-sts button').forEach(b => b.setAttribute('aria-pressed', b.dataset.status === d.status));
      return formProgress();
    }
    if (d.delfoto) { readForm(); form.newFotos.splice(+d.delfoto, 1); return render(); }
    if (d.deloldfoto) { readForm(); form.removeFotos = (form.removeFotos || []).concat(form.oldPrev.splice(+d.deloldfoto, 1).map(o => o.f)); toast('Imagem será excluída ao salvar'); return render(); }
    if (d.delanexo) { readForm(); form.newAnexos.splice(+d.delanexo, 1); return render(); }
    const v = cur();
    switch (d.act) {
      case 'back': return back();
      case 'login': return D.login();
      case 'perfil': { if (D.DEMO) return resetDemo(); if (confirmLogout()) return D.logout(); return; }
      case 'sync': return D.sync().then(() => { toast('Sincronizado'); render(); }).catch(() => {});
      case 'clearq': e.preventDefault(); v.q = ''; { const q = document.getElementById('q'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); q.focus(); } return;
      case 'clearmq': e.preventDefault(); v.mq = ''; { const q = document.getElementById('mq'); q.value = ''; q.dispatchEvent(new Event('input', { bubbles: true })); } return;
      case 'dados': v.dadosOpen = !v.dadosOpen; t.parentElement.classList.toggle('open', v.dadosOpen); t.setAttribute('aria-expanded', v.dadosOpen); return;
      case 'cliDados': { v.cliOpen = !v.cliOpen; t.classList.toggle('open', v.cliOpen); t.setAttribute('aria-expanded', v.cliOpen); const b = document.getElementById('cliDados'); if (b) b.classList.toggle('open', v.cliOpen); return; }
      case 'analise': v.anOpen = !v.anOpen; t.parentElement.classList.toggle('open', v.anOpen); t.setAttribute('aria-expanded', v.anOpen); return;
      case 'tab': v.tab = d.tab; return render();
      case 'metric': v.metric = d.k; return render();
      case 'acc': readForm(); return openSec(form.open === d.s ? '' : d.s);
      case 'inc': case 'dec': {
        readForm(); const k = d.k2; const cur0 = num(form[k]); const def = k === 'temperatura' ? 50 : 150;
        const nv = cur0 == null ? def : Math.max(0, cur0 + (d.act === 'inc' ? 1 : -1));
        form[k] = String(Number.isInteger(nv) ? nv : nv.toFixed(1)).replace('.', ','); document.getElementById('f_' + k).value = form[k]; return formProgress();
      }
      case 'isoInc': case 'isoDec': {
        const i = +d.i; const el = document.getElementById('iso' + i);
        const nv = el.value === '' ? [18, 16, 13][i] : Math.max(0, Math.min(28, +el.value + (d.act === 'isoInc' ? 1 : -1)));
        el.value = nv; [0, 1, 2].forEach(j => { const o = document.getElementById('iso' + j); if (o.value === '') o.value = [18, 16, 13][j]; });
        readForm(); return formProgress();
      }
      case 'abrirDup': form = null; stack[stack.length - 1] = { v: 'cliente', id: d.id }; return render();
      case 'editCliente': form = null; return go({ v: 'clienteForm', id: v.id });
      case 'editMaquina': form = null; return go({ v: 'maquinaForm', id: v.id });
      case 'askDel': v.confirm = true; if (form) readForm(); return render();
      case 'cancelDel': v.confirm = false; return render();
      case 'saveCliente': return saveCliente();
      case 'saveMaquina': return saveMaquina();
      case 'delCliente': await D.remove('clientes', v.id); form = null; stack = [{ v: 'clientes' }]; toast('Cliente excluído'); return render();
      case 'delMaquina': { const m = await D.get('maquinas', v.id); await D.remove('maquinas', v.id); form = null; stack = [{ v: 'clientes' }, { v: 'cliente', id: m.clienteAppId }]; toast('Máquina excluída'); return render(); }
      // visita técnica
      case 'novaVisita': { form = null; const m = d.maq ? await D.get('maquinas', d.maq) : null; return go({ v: 'visitaNova', cli: m ? m.clienteAppId : v.id, maq: d.maq }); }
      case 'sel': { const id = d.id; form.sel = form.sel.includes(id) ? form.sel.filter(x => x !== id) : form.sel.concat(id); readForm(); return render(); }
      case 'selAll': { readForm(); const ms = (await D.all('maquinas')).filter(m => m.clienteAppId === form.cli).map(m => m.appId); form.sel = form.sel.length === ms.length ? [] : ms; return render(); }
      case 'selOk': return saveSelecao();
      case 'editSel': form = null; return go({ v: 'visitaNova', id: v.id });
      case 'irAnalise': { if (d.id === v.id) return; await persistAnalise(); form = null; return replaceView({ v: 'analiseForm', id: d.id }); }
      case 'saveAnalise': return saveAnalise(d.next);
      case 'rmFoto': { readForm(); const [f] = form.fotosF.splice(+d.i, 1); if (f && f.old) form.removeFotos.push(f.old); return render(); }
      case 'verFoto': { readForm(); const f = form.fotosF[+d.i]; if (f && f.url) viewer(f.legenda || 'Imagem ' + (+d.i + 1), f.url, 'img'); return; }
      case 'verAnexoA': return openFile(form.anexosOld[+d.i], 'pdf');
      case 'delAnalise': {
        const a = await D.get('analises', v.id); await D.remove('analises', v.id); form = null;
        const resto = (await D.all('analises')).filter(x => x.visitaAppId === a.visitaAppId);
        if (!resto.length) await D.remove('visitas', a.visitaAppId); else await pdfVisitaCompleta(a.visitaAppId).catch(() => {});
        if (histOf((await loadAll()).concl, a.maquinaAppId).length) await pdfMaquina(a.maquinaAppId).catch(() => {});
        D.sync().catch(() => {}); toast('Análise excluída'); return back();
      }
      case 'finalizar': return finalizar();
      case 'salvarObs': { const el = document.getElementById('v_obs'); await D.save('visitas', { appId: v.id, observacoes: el.value.trim() }); t.disabled = true; await pdfVisitaCompleta(v.id); D.sync().catch(() => {}); toast('Observações salvas · relatório atualizado'); return render(); }
      case 'delVisita': {
        const ans = (await D.all('analises')).filter(a => a.visitaAppId === v.id); const ms = [...new Set(ans.map(a => a.maquinaAppId))];
        await D.remove('visitas', v.id); form = null;
        const all = await loadAll(); for (const mid of ms) if (histOf(all.concl, mid).length) await pdfMaquina(mid).catch(() => {});
        D.sync().catch(() => {}); toast('Visita excluída'); return back();
      }
      // relatórios
      case 'verPdf': return abrirRel('maquinas', v.id, () => pdfMaquina(v.id));
      case 'regerarPdf': t.disabled = true; await pdfMaquina(v.id); toast('Relatório gerado'); D.sync().catch(() => {}); return render();
      case 'pdfAnalise': return abrirRel('analises', d.id, () => pdfAnalise(d.id));
      case 'pdfVisita': return abrirRel('visitas', v.id, () => pdfVisitaCompleta(v.id));
      case 'regerarVisita': { t.disabled = true; const ov = savingOverlay('Gerando os relatórios', ['Relatórios gerados', navigator.onLine ? 'Enviado ao SharePoint' : 'Enviado ao sincronizar']); ov.step(0); await gerarRelatoriosVisita(v.id); ov.step(1); D.sync().catch(() => {}); ov.done(); toast('Relatórios gerados'); return render(); }
      case 'pdfCliente': { t.disabled = true; toast('Gerando o relatório do cliente…'); try { await pdfCliente(v.id); D.sync().catch(() => {}); await abrirRel('clientes', v.id, () => pdfCliente(v.id)); } finally { t.disabled = false; } return; }
      case 'verAnexo': return openFile(v.files.anexos[+d.i], 'pdf');
      // importação da v2 e CNPJ repetido
      case 'migrar': {
        t.disabled = true; const ov = savingOverlay('Trazendo as análises da versão 2', ['Lendo as coletas', 'Criando as visitas técnicas']); ov.step(0);
        try { const r = await D.migrateV2(); ov.step(1); ov.done(); toast(`${r.analises} análise(s) em ${r.visitas} visita(s) importadas${r.ignoradas ? ` · ${r.ignoradas} sem máquina ignorada(s)` : ''}`); D.sync().catch(() => {}); }
        catch (er) { ov.fail(); toast('Não foi possível importar: ' + (er.message || er)); }
        return render();
      }
      case 'migrarDepois': await D.meta.set('migrated', 'adiado'); return render();
      case 'juntar': return juntar(d.keep, d.others.split(',').filter(Boolean));
    }
  });
  let logoutArm = 0;
  function confirmLogout() { const now = Date.now(); if (now - logoutArm < 3000) return true; logoutArm = now; const u = D.user(); toast(u.name + ' · toque de novo para sair'); return false; }
  // Demonstração: tocar duas vezes nas iniciais apaga o que foi feito e volta aos dados de exemplo.
  let resetArm = 0;
  function resetDemo() {
    const now = Date.now();
    if (now - resetArm > 3000) { resetArm = now; return toast('Toque de novo para restaurar os dados de exemplo'); }
    const rq = indexedDB.deleteDatabase('cadastro-maquinas-demo-v3');
    rq.onsuccess = rq.onerror = rq.onblocked = () => location.reload();
  }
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
