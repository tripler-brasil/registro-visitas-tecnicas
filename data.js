/* Camada de dados: banco local (IndexedDB), login Microsoft (MSAL), Microsoft Graph e sincronização.
   Regra: tudo é gravado primeiro no aparelho; uma fila (outbox) envia ao SharePoint quando houver conexão. */
(function () {
  const CFG = window.APP_CONFIG;
  const DEMO = !CFG.clientId;
  const GRAPH = 'https://graph.microsoft.com/v1.0';
  const SCOPES = ['User.Read', 'Sites.ReadWrite.All'];

  // ---------- Campos de cada lista: [chave local, coluna no SharePoint, tipo] ----------
  const FIELDS = {
    clientes: [['nome', 'Title', 'text'], ['appId', 'AppId', 'text'], ['cnpj', 'CNPJ', 'text'], ['cidade', 'Cidade', 'text'],
      ['uf', 'UF', 'text'], ['contato', 'Contato', 'text'], ['telefone', 'Telefone', 'text'], ['email', 'Email', 'text'],
      ['relatorio', 'Relatorio', 'json']],
    // A máquina guarda só o cadastro técnico. A análise de óleo fica nas visitas técnicas.
    maquinas: [['nome', 'Title', 'text'], ['appId', 'AppId', 'text'], ['clienteAppId', 'ClienteAppId', 'text'],
      ['modelo', 'Modelo', 'text'], ['fabricante', 'Fabricante', 'text'], ['tag', 'Tag', 'text'],
      ['data', 'DataCadastro', 'text'], ['tecnico', 'Tecnico', 'text'], ['tecnicoEmail', 'TecnicoEmail', 'text'],
      ['temperatura', 'Temperatura', 'text'], ['pressao', 'Pressao', 'text'], ['volume', 'VolumeOleo', 'text'],
      ['tipoOleo', 'TipoOleo', 'text'], ['conexaoPressao', 'ConexaoPressao', 'text'], ['conexaoRetorno', 'ConexaoRetorno', 'text'],
      ['tensao', 'Tensao', 'text'], ['observacoes', 'Observacoes', 'note'], ['pasta', 'Pasta', 'note'],
      ['fotos', 'Fotos', 'json'], ['anexos', 'Anexos', 'json'], ['relatorio', 'Relatorio', 'json']],
    // v3: a visita técnica reúne as máquinas atendidas num dia. situacao: rascunho | concluida
    visitas: [['numero', 'Title', 'text'], ['appId', 'AppId', 'text'], ['clienteAppId', 'ClienteAppId', 'text'],
      ['data', 'DataVisita', 'text'], ['tecnico', 'Tecnico', 'text'], ['tecnicoEmail', 'TecnicoEmail', 'text'],
      ['situacao', 'Situacao', 'text'], ['observacoes', 'Observacoes', 'note'], ['relatorio', 'Relatorio', 'json']],
    // v3: uma análise de óleo por máquina em cada visita. agua = ppm, verniz = mcp. Fotos levam legenda.
    analises: [['numero', 'Title', 'text'], ['appId', 'AppId', 'text'], ['visitaAppId', 'VisitaAppId', 'text'],
      ['maquinaAppId', 'MaquinaAppId', 'text'], ['clienteAppId', 'ClienteAppId', 'text'], ['data', 'DataVisita', 'text'],
      ['tecnico', 'Tecnico', 'text'], ['iso', 'ISO', 'text'], ['agua', 'AguaPPM', 'text'], ['verniz', 'VernizMCP', 'text'],
      ['status', 'Status', 'text'], ['observacoes', 'Observacoes', 'note'],
      ['fotos', 'Fotos', 'json'], ['anexos', 'Anexos', 'json'], ['relatorio', 'Relatorio', 'json']]
  };
  // Lista da v2 (FM_Coletas), só lida para trazer as análises antigas.
  const LEGACY = [['numero', 'Title', 'text'], ['appId', 'AppId', 'text'], ['maquinaAppId', 'MaquinaAppId', 'text'],
    ['clienteAppId', 'ClienteAppId', 'text'], ['data', 'DataColeta', 'text'], ['tecnico', 'Tecnico', 'text'],
    ['contaminante', 'Contaminante', 'text'], ['iso', 'ISO', 'text'], ['status', 'Status', 'text'], ['observacoes', 'Observacoes', 'note'],
    ['fotos', 'Fotos', 'json'], ['anexos', 'Anexos', 'json']];
  const ENTITIES = Object.keys(FIELDS);

  // ---------- IndexedDB ----------
  let dbp;
  function db() {
    if (!dbp) dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DEMO ? 'cadastro-maquinas-demo-v3' : 'cadastro-maquinas-v3', 1); // banco próprio da v3 no mesmo aparelho
      r.onupgradeneeded = () => {
        const d = r.result;
        ENTITIES.forEach(e => d.createObjectStore(e, { keyPath: 'appId' }));
        d.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
        d.createObjectStore('files', { keyPath: 'key' });
        d.createObjectStore('meta', { keyPath: 'k' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  function tx(store, mode, fn) {
    return db().then(d => new Promise((res, rej) => {
      const t = d.transaction(store, mode); const s = t.objectStore(store); let out;
      Promise.resolve(fn(s)).then(v => { out = v; });
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    }));
  }
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const all = store => tx(store, 'readonly', s => req(s.getAll()));
  const get = (store, key) => tx(store, 'readonly', s => req(s.get(key)));
  const put = (store, obj) => tx(store, 'readwrite', s => req(s.put(obj)));
  const del = (store, key) => tx(store, 'readwrite', s => req(s.delete(key)));
  const meta = { get: k => get('meta', k).then(r => r ? r.v : undefined), set: (k, v) => put('meta', { k, v }) };

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const nowIso = () => new Date().toISOString();

  // ---------- Status para a interface ----------
  const listeners = new Set();
  let status = { state: navigator.onLine ? 'online' : 'offline', pending: 0, last: null, error: null, syncing: false };
  function emit(patch) { status = Object.assign({}, status, patch); listeners.forEach(f => f(status)); }
  async function refreshPending() { const ob = await all('outbox'); emit({ pending: ob.length }); }
  window.addEventListener('online', () => { emit({ state: 'online' }); });
  window.addEventListener('offline', () => { emit({ state: 'offline' }); });

  // ---------- Login (MSAL) ----------
  let msalApp = null, account = null;
  async function initAuth() {
    if (DEMO) { account = { name: 'Técnico Exemplo', username: 'demo@' + CFG.allowedDomain }; return account; }
    msalApp = new msal.PublicClientApplication({
      auth: { clientId: CFG.clientId, authority: 'https://login.microsoftonline.com/' + CFG.tenantId, redirectUri: new URL('./', location.href).href },
      cache: { cacheLocation: 'localStorage' }
    });
    try { const r = await msalApp.handleRedirectPromise(); if (r && r.account) msalApp.setActiveAccount(r.account); } catch (e) { console.warn(e); }
    account = msalApp.getActiveAccount() || msalApp.getAllAccounts()[0] || null;
    if (account && !account.username.toLowerCase().endsWith('@' + CFG.allowedDomain)) {
      await msalApp.logoutRedirect({ account }); return null;
    }
    if (account) msalApp.setActiveAccount(account);
    return account;
  }
  function login() { if (DEMO) return; msalApp.loginRedirect({ scopes: SCOPES, prompt: 'select_account', domainHint: 'organizations' }); }
  function logout() { if (DEMO) return; msalApp.logoutRedirect({ account }); }
  async function token(scopes) {
    scopes = scopes || SCOPES;
    try { return (await msalApp.acquireTokenSilent({ scopes, account })).accessToken; }
    catch (e) { await msalApp.acquireTokenRedirect({ scopes, account }); throw e; }
  }

  // ---------- Microsoft Graph ----------
  async function graph(method, path, body, opts) {
    opts = opts || {};
    const t = await token(opts.scopes);
    const headers = { Authorization: 'Bearer ' + t };
    let payload = body;
    if (body && !(body instanceof Blob)) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
    if (body instanceof Blob) headers['Content-Type'] = body.type || 'application/octet-stream';
    const r = await fetch(path.startsWith('http') ? path : GRAPH + path, { method, headers, body: payload });
    if (r.status === 404 && opts.allow404) return null;
    if (!r.ok) { const txt = await r.text(); throw new Error('Graph ' + r.status + ': ' + txt.slice(0, 300)); }
    if (opts.blob) return r.blob();
    return r.status === 204 ? null : r.json();
  }
  function shareToken(url) {
    const b64 = btoa(unescape(encodeURIComponent(url))).replace(/=+$/, '').replace(/\//g, '_').replace(/\+/g, '-');
    return 'u!' + b64;
  }

  const SETUP_V = 4; // aumente para forçar nova conferência das listas/colunas
  // Descobre site, biblioteca e pasta a partir do link; cria as listas se não existirem.
  async function ensureSetup() {
    let s = await meta.get('setup');
    // Refaz a configuração se a versão mudou ou se a pasta do SharePoint (config.js) foi trocada.
    if (s && s.lists && s.lists.analises && s.v === SETUP_V && s.share === CFG.folderShareUrl) return s;
    const tk = shareToken(CFG.folderShareUrl);
    const item = await graph('GET', '/shares/' + tk + '/driveItem?$select=id,name,webUrl,parentReference');
    const site = await graph('GET', '/shares/' + tk + '/site?$select=id,webUrl');
    s = { siteId: site.id, driveId: item.parentReference.driveId, folderId: item.id, folderName: item.name, folderUrl: item.webUrl, lists: {} };
    const existing = await graph('GET', '/sites/' + s.siteId + '/lists?$select=id,displayName&$top=999');
    for (const ent of ENTITIES) {
      const name = CFG.lists[ent];
      const found = existing.value.find(l => l.displayName === name);
      if (found) { s.lists[ent] = found.id; continue; }
      const columns = FIELDS[ent].filter(f => f[1] !== 'Title').map(f => ({
        name: f[1], text: f[2] === 'text' ? {} : { allowMultipleLines: true, linesForEditing: 6, textType: 'plain' }
      }));
      const created = await graph('POST', '/sites/' + s.siteId + '/lists',
        { displayName: name, columns, list: { template: 'genericList' } }, { scopes: ['Sites.Manage.All'] });
      s.lists[ent] = created.id;
    }
    // Garante que todas as colunas existem (lista criada antes ou coluna recusada).
    for (const ent of ENTITIES) {
      const cols = await graph('GET', '/sites/' + s.siteId + '/lists/' + s.lists[ent] + '/columns?$select=name&$top=999');
      const have = new Set(cols.value.map(c => c.name));
      for (const f of FIELDS[ent]) {
        if (have.has(f[1])) continue;
        await graph('POST', '/sites/' + s.siteId + '/lists/' + s.lists[ent] + '/columns',
          { name: f[1], text: f[2] === 'text' ? {} : { allowMultipleLines: true, linesForEditing: 6, textType: 'plain' } }, { scopes: ['Sites.Manage.All'] });
      }
    }
    s.v = SETUP_V; s.share = CFG.folderShareUrl;
    await meta.set('setup', s);
    return s;
  }

  // ---------- Conversão local <-> SharePoint ----------
  function toFields(ent, rec) {
    const f = {};
    FIELDS[ent].forEach(([k, col, type]) => {
      let v = rec[k];
      if (type === 'json') v = JSON.stringify(v || []);
      f[col] = v == null ? '' : String(v);
    });
    return f;
  }
  function fromItem(ent, it, fields) {
    const f = it.fields || {}; const rec = { spId: it.id };
    (fields || FIELDS[ent]).forEach(([k, col, type]) => {
      let v = f[col];
      if (type === 'json') { try { v = v ? JSON.parse(v) : []; } catch (e) { v = []; } }
      rec[k] = v == null ? '' : v;
    });
    if (!rec.appId) rec.appId = 'sp-' + ent + '-' + it.id;
    rec.criadoPor = (it.createdBy && it.createdBy.user && it.createdBy.user.displayName) || '';
    rec.alteradoPor = (it.lastModifiedBy && it.lastModifiedBy.user && it.lastModifiedBy.user.displayName) || '';
    rec.updatedAt = it.lastModifiedDateTime || '';
    return rec;
  }

  // ---------- Operações públicas (gravam local + fila) ----------
  async function enqueue(op) {
    const ob = await all('outbox');
    if (op.op === 'save' && ob.some(o => o.op === 'save' && o.entity === op.entity && o.appId === op.appId)) { await refreshPending(); return; }
    await put('outbox', op); await refreshPending();
  }
  async function save(ent, rec) {
    const old = rec.appId ? await get(ent, rec.appId) : null;
    const r = Object.assign({}, old || {}, rec);
    if (!r.appId) { r.appId = uid(); r.criadoPor = account ? account.name : ''; }
    r.alteradoPor = account ? account.name : ''; r.updatedAt = nowIso(); r._dirty = true;
    await put(ent, r);
    await enqueue({ op: 'save', entity: ent, appId: r.appId });
    autoSync();
    return r;
  }
  async function remove(ent, appId) {
    const r = await get(ent, appId); if (!r) return;
    await del(ent, appId);
    const ob = await all('outbox');
    for (const o of ob) if (o.entity === ent && o.appId === appId) await del('outbox', o.seq);
    if (r.spId) await enqueue({ op: 'delete', entity: ent, appId, spId: r.spId });
    // apagar em cascata
    if (ent === 'clientes') {
      for (const m of (await all('maquinas')).filter(m => m.clienteAppId === appId)) await remove('maquinas', m.appId);
      for (const v of (await all('visitas')).filter(v => v.clienteAppId === appId)) await remove('visitas', v.appId);
    }
    if (ent === 'visitas') { for (const a of (await all('analises')).filter(a => a.visitaAppId === appId)) await remove('analises', a.appId); }
    if (ent === 'maquinas') {
      const ans = (await all('analises')).filter(a => a.maquinaAppId === appId);
      for (const a of ans) await remove('analises', a.appId);
      // visita que ficou sem nenhuma máquina também sai
      const resto = await all('analises');
      for (const vid of new Set(ans.map(a => a.visitaAppId))) if (!resto.some(a => a.visitaAppId === vid)) await remove('visitas', vid);
    }
    await refreshPending(); autoSync();
  }
  // Arquivo: guardado no aparelho e enviado na sincronização. kind: fotos | anexos | relatorio
  async function addFile(coletaAppId, kind, name, path, blob, extra) {
    const key = uid();
    // Arquivo com o mesmo caminho (ex.: relatório gerado de novo) substitui a versão antiga guardada no aparelho.
    for (const f of await all('files')) if (f.path === path) await del('files', f.key);
    await put('files', Object.assign({ key, coletaAppId, kind, name, path, blob, uploaded: false, createdAt: nowIso() }, extra || {}));
    await enqueue({ op: 'file', key });
    return key;
  }
  async function fileBlob(entry) {
    // entry: {name, path, key?, etag?}. Primeiro procura no aparelho; se não tiver, baixa do SharePoint e guarda.
    // Cópia baixada (cache) só vale se for a mesma versão do SharePoint (etag); senão baixa de novo.
    const files = (await all('files')).filter(f => f.blob);
    const own = files.find(f => entry.key && f.key === entry.key) || files.find(f => f.path === entry.path && f.kind !== 'cache' && (!f.uploaded || !entry.etag || !f.etag || f.etag === entry.etag));
    if (own) return own.blob;
    const cache = files.filter(f => f.path === entry.path && f.kind === 'cache');
    const fresh = cache.find(f => !entry.etag || f.etag === entry.etag);
    if (fresh) return fresh.blob;
    if (DEMO || !navigator.onLine) return cache.length ? cache[0].blob : null; // offline: mostra a última cópia que tiver
    const s = await ensureSetup();
    const blob = await graph('GET', '/drives/' + s.driveId + '/items/' + s.folderId + ':/' + encPath(entry.path) + ':/content', null, { blob: true });
    for (const f of cache) await del('files', f.key);
    await put('files', { key: uid(), coletaAppId: '', kind: 'cache', name: entry.name, path: entry.path, blob, uploaded: true, etag: entry.etag || '' });
    return blob;
  }
  // Altera dados de um arquivo guardado no aparelho (ex.: legenda da foto).
  async function setFileMeta(key, patch) { const f = await get('files', key); if (f) await put('files', Object.assign(f, patch)); }
  // Exclui uma foto/anexo: some do aparelho e é apagada do SharePoint na sincronização.
  async function removeFile(coletaAppId, entry) {
    for (const f of await all('files')) {
      if ((entry.key && f.key === entry.key) || (f.path === entry.path && (f.coletaAppId === coletaAppId || f.kind === 'cache'))) await del('files', f.key);
    }
    if (!DEMO && entry.path) await enqueue({ op: 'delfile', path: entry.path });
  }
  const encPath = p => p.split('/').map(encodeURIComponent).join('/');

  // ---------- Sincronização ----------
  let syncing = null;
  function autoSync() { if (navigator.onLine) sync().catch(() => {}); }
  function sync() {
    if (syncing) return syncing;
    syncing = (async () => {
      emit({ syncing: true, error: null });
      try {
        if (!navigator.onLine) throw new Error('Sem conexão. As alterações ficam salvas no aparelho.');
        if (DEMO) { await demoPush(); }
        else { const s = await ensureSetup(); await push(s); await pull(s); }
        emit({ state: 'online', last: nowIso() });
      } catch (e) {
        emit({ error: e.message || String(e), state: navigator.onLine ? 'online' : 'offline' });
        throw e;
      } finally { syncing = null; await refreshPending(); emit({ syncing: false }); }
    })();
    return syncing;
  }
  async function demoPush() {
    await new Promise(r => setTimeout(r, 600));
    for (const o of await all('outbox')) {
      if (o.op === 'save') { const r = await get(o.entity, o.appId); if (r) { r._dirty = false; r.spId = r.spId || 'demo'; await put(o.entity, r); } }
      if (o.op === 'file') { const f = await get('files', o.key); if (f) { f.uploaded = true; await put('files', f); } }
      await del('outbox', o.seq);
    }
  }
  async function push(s) {
    let ob = await all('outbox');
    while (ob.length) {
      const o = ob[0];
      if (o.op === 'save') {
        const r = await get(o.entity, o.appId);
        if (r) {
          const fields = toFields(o.entity, r);
          const base = '/sites/' + s.siteId + '/lists/' + s.lists[o.entity] + '/items';
          if (r.spId) await graph('PATCH', base + '/' + r.spId + '/fields', fields);
          else { const it = await graph('POST', base, { fields }); r.spId = it.id; }
          const later = (await all('outbox')).some(x => x.seq !== o.seq && x.entity === o.entity && x.appId === o.appId);
          r._dirty = later; await put(o.entity, r);
        }
      } else if (o.op === 'delfile') {
        await graph('DELETE', '/drives/' + s.driveId + '/items/' + s.folderId + ':/' + encPath(o.path), null, { allow404: true });
      } else if (o.op === 'delete') {
        await graph('DELETE', '/sites/' + s.siteId + '/lists/' + s.lists[o.entity] + '/items/' + o.spId, null, { allow404: true });
      } else if (o.op === 'file') {
        const f = await get('files', o.key);
        if (f && !f.uploaded) {
          const up = await graph('PUT', '/drives/' + s.driveId + '/items/' + s.folderId + ':/' + encPath(f.path) + ':/content', f.blob);
          f.uploaded = true; f.webUrl = up.webUrl; f.etag = up.eTag || ''; await put('files', f);
          // O arquivo pertence a um registro: análise (fotos da visita), máquina, visita ou cliente (relatórios).
          let fent = null, c = null;
          for (const e of ['analises', 'maquinas', 'visitas', 'clientes']) { c = await get(e, f.coletaAppId); if (c) { fent = e; break; } }
          if (c) {
            const entry = { name: f.name, path: f.path, url: up.webUrl, key: f.key, etag: up.eTag || '' };
            if (f.kind === 'fotos') { const old = (c.fotos || []).find(x => x.key === f.key || x.path === f.path); entry.legenda = old && old.legenda != null ? old.legenda : (f.legenda || ''); }
            if (f.kind === 'relatorio') c.relatorio = [entry];
            else { c[f.kind] = (c[f.kind] || []).filter(x => x.key !== f.key && x.path !== f.path).concat([entry]); }
            await put(fent, c);
            await del('outbox', o.seq);
            await enqueue({ op: 'save', entity: fent, appId: c.appId });
            ob = await all('outbox'); continue;
          }
        }
      }
      await del('outbox', o.seq);
      ob = await all('outbox');
      await refreshPending();
    }
  }
  async function pull(s) {
    for (const ent of ENTITIES) {
      let url = '/sites/' + s.siteId + '/lists/' + s.lists[ent] + '/items?$expand=fields&$top=500';
      const remote = [];
      while (url) { const page = await graph('GET', url); remote.push(...page.value); url = page['@odata.nextLink'] || null; }
      const locals = await all(ent);
      const byId = new Map(locals.map(l => [l.appId, l]));
      const seen = new Set();
      for (const it of remote) {
        const rec = fromItem(ent, it); seen.add(rec.appId);
        const loc = byId.get(rec.appId);
        if (loc && loc._dirty) continue;           // alteração local ainda não enviada vence
        await put(ent, Object.assign({}, rec, { _dirty: false }));
      }
      for (const l of locals) if (l.spId && l.spId !== 'demo' && !seen.has(l.appId) && !l._dirty) await del(ent, l.appId);
    }
  }

  // ---------- Dados de demonstração ----------
  async function seedDemo() {
    if (!DEMO || await meta.get('seeded')) return;
    const T = 'Técnico Exemplo';
    const cl = [
      { appId: 'c1', nome: 'Metalúrgica Andrade', cnpj: '12.345.678/0001-95', cidade: 'Suzano', uf: 'SP', contato: 'Carlos Mendes', telefone: '(11) 4747-0000', email: 'manutencao@exemplo.com' },
      { appId: 'c2', nome: 'Usina Serra Verde', cnpj: '45.678.901/0001-75', cidade: 'Piracicaba', uf: 'SP', contato: 'Ana Ribeiro', telefone: '(19) 3400-0000' }];
    const mb = { tecnico: T, fotos: [], anexos: [], relatorio: [] };
    const ms = [
      Object.assign({}, mb, { appId: 'm1', clienteAppId: 'c1', nome: 'Prensa hidráulica 01', tag: 'PH-01', modelo: 'PH-200', fabricante: 'Bosch Rexroth', data: '2026-06-12', temperatura: '48', pressao: '180', tipoOleo: 'ISO VG 46 mineral', volume: '320', conexaoPressao: '1/2" BSP', conexaoRetorno: '3/4" BSP', tensao: '380 V tri', observacoes: 'Máquina em operação contínua, 2 turnos.' }),
      Object.assign({}, mb, { appId: 'm2', clienteAppId: 'c1', nome: 'Injetora 03', tag: 'INJ-03', modelo: 'HX-450', fabricante: 'Haitian', data: '2026-07-08', temperatura: '44', pressao: '140', tipoOleo: 'ISO VG 68 mineral', volume: '260', conexaoPressao: '3/8" BSP', conexaoRetorno: '1/2" BSP', tensao: '380 V tri' }),
      Object.assign({}, mb, { appId: 'm3', clienteAppId: 'c2', nome: 'Moenda 02 · Unidade hidráulica', tag: 'UH-M02', modelo: 'UH-90', fabricante: 'Parker', data: '2026-08-15', temperatura: '49', pressao: '150', tipoOleo: 'ISO VG 68 mineral', volume: '600', conexaoPressao: '1/2" BSP', conexaoRetorno: '3/4" BSP', tensao: '440 V tri' })];
    const vis = (id, c, d) => ({ appId: id, clienteAppId: c, numero: 'Visita · ' + d.split('-').reverse().join('/'), data: d, tecnico: T, situacao: 'concluida', observacoes: '', relatorio: [] });
    const vs = [vis('v1', 'c1', '2026-06-12'), vis('v2', 'c1', '2026-09-04'), vis('v3', 'c1', '2026-11-18')];
    const an = (id, v, m, d, iso, agua, verniz, st, obs) => ({ appId: id, visitaAppId: v, maquinaAppId: m, clienteAppId: 'c1', numero: id, data: d, tecnico: T, iso, agua, verniz, status: st, observacoes: obs || '', fotos: [], anexos: [], relatorio: [] });
    const as = [
      an('a1', 'v1', 'm1', '2026-06-12', '18/16/13', '120', '14', 'Normal', 'Óleo com aspecto limpo.'),
      an('a2', 'v1', 'm2', '2026-06-12', '18/16/13', '90', '10', 'Normal'),
      an('a3', 'v2', 'm1', '2026-09-04', '20/18/15', '260', '21', 'Atenção', 'Respiro do reservatório sem filtro.'),
      an('a4', 'v2', 'm2', '2026-09-04', '17/15/12', '80', '9', 'Normal'),
      an('a5', 'v3', 'm1', '2026-11-18', '21/19/16', '410', '33', 'Crítico', 'Água acima do limite. Verificar trocador de calor.')];
    for (const r of cl) await put('clientes', Object.assign({ spId: 'demo', relatorio: [] }, r));
    for (const r of ms) await put('maquinas', Object.assign({ spId: 'demo' }, r));
    for (const r of vs) await put('visitas', Object.assign({ spId: 'demo' }, r));
    for (const r of as) await put('analises', Object.assign({ spId: 'demo' }, r));
    // Coletas "da v2" só para testar a importação na demonstração
    await meta.set('legacy', [
      { appId: 'k6', maquinaAppId: 'm3', clienteAppId: 'c2', numero: 'Análise 2026-08-15', data: '2026-08-15', tecnico: T, iso: '18/16/14', contaminante: 'Partículas', status: 'Normal', fotos: [], anexos: [] },
      { appId: 'k7', maquinaAppId: 'm3', clienteAppId: 'c2', numero: 'Análise 2026-11-20', data: '2026-11-20', tecnico: T, iso: '19/17/14', contaminante: 'Partículas, Borra', status: 'Atenção', fotos: [], anexos: [] }]);
    await meta.set('seeded', true);
  }

  // ---------- Importação das análises da v2 (FM_Coletas) ----------
  async function legacyColetas() {
    if (DEMO) return (await meta.get('legacy')) || [];
    const s = await ensureSetup();
    const lists = await graph('GET', '/sites/' + s.siteId + '/lists?$select=id,displayName&$top=999');
    const l = lists.value.find(x => x.displayName === (CFG.legacyColetas || 'FM_Coletas')); if (!l) return [];
    let url = '/sites/' + s.siteId + '/lists/' + l.id + '/items?$expand=fields&$top=500'; const out = [];
    while (url) { const page = await graph('GET', url); page.value.forEach(it => out.push(fromItem('coletas', it, LEGACY))); url = page['@odata.nextLink'] || null; }
    return out;
  }
  // Cada coleta vira a análise da máquina; coletas do mesmo cliente na mesma data viram uma visita.
  // Os identificadores são fixos (mig-…), então rodar de novo não duplica.
  async function migrateV2() {
    if (!DEMO && navigator.onLine) await sync();
    const old = await legacyColetas();
    const [maqs, vis, ans] = await Promise.all([all('maquinas'), all('visitas'), all('analises')]);
    const hasV = new Set(vis.map(v => v.appId)), hasA = new Set(ans.map(a => a.appId));
    let nv = 0, na = 0, skip = 0;
    for (const k of old.sort((a, b) => (a.data || '').localeCompare(b.data || ''))) {
      const m = maqs.find(x => x.appId === k.maquinaAppId);
      if (!m || !k.data) { skip++; continue; }
      const cli = k.clienteAppId || m.clienteAppId, data = String(k.data).slice(0, 10);
      const vid = 'mig-v-' + cli + '-' + data, aid = 'mig-a-' + k.appId;
      if (!hasV.has(vid)) {
        await save('visitas', { appId: vid, clienteAppId: cli, numero: 'Visita · ' + data.split('-').reverse().join('/'), data, tecnico: k.tecnico || '', situacao: 'concluida', observacoes: 'Importada da versão 2.', relatorio: [] });
        hasV.add(vid); nv++;
      }
      if (hasA.has(aid)) continue;
      const obs = [k.contaminante && 'Contaminantes: ' + k.contaminante, k.observacoes].filter(Boolean).join('\n');
      await save('analises', { appId: aid, visitaAppId: vid, maquinaAppId: m.appId, clienteAppId: cli, numero: (m.tag || m.nome) + ' · ' + data, data, tecnico: k.tecnico || '',
        iso: k.iso || '', agua: '', verniz: '', status: k.status || '', observacoes: obs, fotos: k.fotos || [], anexos: k.anexos || [], relatorio: [] });
      hasA.add(aid); na++;
    }
    await meta.set('migrated', nowIso());
    return { visitas: nv, analises: na, ignoradas: skip, total: old.length };
  }

  window.Data = {
    DEMO, FIELDS, initAuth, login, logout, user: () => account,
    all, get, save, remove, addFile, removeFile, setFileMeta, fileBlob, sync, seedDemo, ensureSetup, migrateV2, meta,
    onStatus: f => { listeners.add(f); f(status); return () => listeners.delete(f); },
    refreshPending, filesOf: async coletaAppId => (await all('files')).filter(f => f.coletaAppId === coletaAppId)
  };
})();
