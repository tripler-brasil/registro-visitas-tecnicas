/* Relatórios PDF (A4), gerados no aparelho com jsPDF — funcionam offline.
   v3: quatro relatórios, todos com o mesmo cabeçalho e rodapé:
   - visitaMaquina: uma máquina numa visita (análise, comparação com a anterior, dados e observações)
   - visita: todas as máquinas atendidas numa visita
   - maquina: histórico da máquina com todas as visitas
   - cliente: todas as máquinas do cliente e todas as visitas de cada uma
   As imagens sempre começam numa página nova (a partir da página 2), como "Imagem 1 – legenda". */
(function () {
  const NAVY = [14, 18, 112], GREEN = [93, 178, 135], GREY = [93, 100, 130], LINE = [223, 227, 238], INK = [21, 25, 51], SOFT = [238, 240, 250];
  const STATUS = { 'Normal': [46, 155, 98], 'Atenção': [217, 139, 18], 'Crítico': [201, 54, 43] };
  const W = 210, M = 15, BOTTOM = 280;
  const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  const imgSize = url => new Promise(res => { const i = new Image(); i.onload = () => res({ w: i.width, h: i.height }); i.onerror = () => res({ w: 4, h: 3 }); i.src = url; });
  let logoCache;
  async function logo() {
    if (logoCache) return logoCache;
    try {
      const r = await fetch('icons/logo-h.png'); if (!r.ok) throw new Error('logo ' + r.status);
      const u = await toDataUrl(await r.blob()); logoCache = { u, s: await imgSize(u) };
    } catch (e) { console.warn('Logo do relatório indisponível', e); return null; }
    return logoCache;
  }
  const fmt = d => d ? String(d).slice(0, 10).split('-').reverse().join('/') : '—';
  const isoMid = iso => { const p = String(iso || '').split('/'); const v = parseInt(p[1], 10); return p.length === 3 && !isNaN(v) ? v : null; };
  const val = v => (v == null || v === '') ? '—' : String(v);

  // Documento com utilidades de layout
  function make() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const P = { doc, y: 14 };
    P.newPage = () => { doc.addPage(); P.y = 18; };
    P.need = h => { if (P.y + h > BOTTOM) P.newPage(); };
    P.title = t => { P.need(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY); doc.setFontSize(11.5); doc.text(t, M, P.y); P.y += 5; };
    P.pill = (st, x, yy) => {
      const sc = STATUS[st]; if (!sc) return 0;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); const tw = doc.getTextWidth(st) + 7;
      doc.setFillColor(...sc); doc.roundedRect(x, yy - 4.6, tw, 6.4, 3.2, 3.2, 'F'); doc.setTextColor(255, 255, 255); doc.text(st, x + tw / 2, yy - 0.2, { align: 'center' });
      return tw;
    };
    // Cabeçalho: logo, identificação à direita, tipo do relatório, título e subtítulo
    P.head = async (right, kind, titulo, sub, status) => {
      const lg = await logo();
      if (lg) { const h = 12; doc.addImage(lg.u, 'PNG', M, P.y, h * lg.s.w / lg.s.h, h); }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...GREY);
      doc.text(right, W - M, P.y + 5, { align: 'right' });
      doc.text('Gerado em ' + new Date().toLocaleString('pt-BR'), W - M, P.y + 10, { align: 'right' });
      P.y += 17; doc.setDrawColor(...NAVY); doc.setLineWidth(0.8); doc.line(M, P.y, W - M, P.y); P.y += 9;
      doc.setTextColor(...NAVY); doc.setFontSize(9.5); doc.setFont('helvetica', 'bold'); doc.text(kind.toUpperCase(), M, P.y); P.y += 7;
      doc.setFontSize(17); const tl = doc.splitTextToSize(titulo, W - 2 * M - (status ? 30 : 0));
      doc.text(tl, M, P.y); if (status && STATUS[status]) { doc.setFontSize(8.5); P.pill(status, W - M - (doc.getTextWidth(status) + 7) - 0.5, P.y); }
      P.y += tl.length * 7 + 1;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...GREY);
      const sl = doc.splitTextToSize(sub, W - 2 * M); doc.text(sl, M, P.y); P.y += sl.length * 4.6 + 4;
    };
    // Tabela de duas colunas (rótulo / valor)
    P.kv = rows => {
      const cw = 58, rh = 7; rows = rows.filter(r => r);
      doc.setLineWidth(0.2); doc.setDrawColor(...LINE); doc.setFontSize(9.5);
      P.need(rows.length * rh + 2); const y0 = P.y;
      rows.forEach(([a, b], i) => {
        doc.setFillColor(i % 2 ? 255 : 247, i % 2 ? 255 : 248, i % 2 ? 255 : 252); doc.rect(M, P.y, W - 2 * M, rh, 'F');
        doc.setFont('helvetica', 'bold'); doc.setTextColor(...GREY); doc.text(a, M + 3, P.y + 4.8);
        doc.setFont('helvetica', 'normal'); doc.setTextColor(...INK); doc.text(doc.splitTextToSize(val(b), W - 2 * M - cw - 3)[0], M + cw, P.y + 4.8);
        P.y += rh;
      });
      doc.rect(M, y0, W - 2 * M, P.y - y0); P.y += 8;
    };
    // Quatro caixas: ISO, ppm, mcp, status
    P.meas = a => {
      P.need(20); const bw = (W - 2 * M - 9) / 4, h = 16;
      [['ISO 4406', val(a.iso)], ['Água · ppm', val(a.agua)], ['Verniz · mcp', val(a.verniz)], ['Status', val(a.status)]].forEach(([l, v], i) => {
        const x = M + i * (bw + 3);
        doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.roundedRect(x, P.y, bw, h, 2, 2, 'S');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GREY); doc.text(l.toUpperCase(), x + 3, P.y + 5);
        doc.setFontSize(i === 3 ? 12 : 13); doc.setTextColor(...(i === 3 ? (STATUS[a.status] || INK) : INK)); doc.text(v, x + 3, P.y + 12.5);
      });
      P.y += h + 8;
    };
    // Tabela de análises (uma linha por visita)
    P.table = (cols, rows) => {
      const xs = cols.map(c => c[1]);
      P.need(14); doc.setFillColor(...SOFT); doc.rect(M, P.y - 4.5, W - 2 * M, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...GREY);
      cols.forEach((c, i) => doc.text(c[0], M + xs[i], P.y)); P.y += 6;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
      rows.forEach(r => {
        P.need(7);
        r.forEach((cell, i) => {
          const st = STATUS[cell]; doc.setTextColor(...(st || INK)); doc.setFont('helvetica', st ? 'bold' : 'normal');
          const w = (i < cols.length - 1 ? xs[i + 1] - xs[i] : W - 2 * M - xs[i]) - 2;
          doc.text(doc.splitTextToSize(val(cell), w)[0], M + xs[i], P.y);
        });
        doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(M, P.y + 2.2, W - M, P.y + 2.2); P.y += 6.5;
      });
      doc.setFont('helvetica', 'normal'); P.y += 4;
    };
    P.text = (t, size) => {
      doc.setFont('helvetica', 'normal'); doc.setTextColor(...INK); doc.setFontSize(size || 9.5);
      const lines = doc.splitTextToSize(String(t), W - 2 * M);
      lines.forEach(l => { P.need(5); doc.text(l, M, P.y); P.y += 4.6; }); P.y += 3;
    };
    // Imagens: página nova, duas por linha, "Imagem N – legenda" embaixo
    P.images = async fotos => {
      if (!fotos || !fotos.length) return;
      P.newPage(); P.title('Imagens'); P.y += 1;
      const cols = 2, gap = 8, bw = (W - 2 * M - gap) / cols, bh = bw * 0.75, cap = 11;
      for (let i = 0; i < fotos.length; i++) {
        const c = i % cols;
        if (c === 0 && P.y + bh + cap > BOTTOM) P.newPage();
        const x = M + c * (bw + gap);
        try {
          const u = await toDataUrl(fotos[i].blob); const s = await imgSize(u);
          const r = Math.min(bw / s.w, bh / s.h), w = s.w * r, h = s.h * r;
          doc.setFillColor(...SOFT); doc.rect(x, P.y, bw, bh, 'F');
          doc.addImage(u, 'JPEG', x + (bw - w) / 2, P.y + (bh - h) / 2, w, h, undefined, 'MEDIUM');
        } catch (e) { doc.setFillColor(...SOFT); doc.rect(x, P.y, bw, bh, 'F'); }
        const leg = 'Imagem ' + (i + 1) + ' – ' + (fotos[i].legenda || 'sem legenda') + (fotos[i].extra ? ' (' + fotos[i].extra + ')' : '');
        doc.setFontSize(8.8); doc.setTextColor(...INK); doc.setFont('helvetica', 'bold');
        const lines = doc.splitTextToSize(leg, bw); doc.text(lines.slice(0, 2), x, P.y + bh + 4.5);
        doc.setFont('helvetica', 'normal');
        if (c === cols - 1 || i === fotos.length - 1) P.y += bh + cap + 4;
      }
    };
    P.finish = () => {
      const pages = doc.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p); doc.setFillColor(...GREEN); doc.rect(0, 291, W, 6, 'F');
        doc.setFontSize(8); doc.setTextColor(255, 255, 255); doc.text('Triple R · ProAtiva', M, 295);
        doc.text(p + '/' + pages, W - M, 295, { align: 'right' });
      }
      return doc.output('blob');
    };
    return P;
  }
  const dadosMaquina = m => [
    ['Modelo / Fabricante', [m.modelo, m.fabricante].filter(Boolean).join(' / ')],
    ['Temperatura', m.temperatura ? m.temperatura + ' °C' : ''], ['Pressão', m.pressao ? m.pressao + ' bar' : ''],
    ['Tipo de óleo', m.tipoOleo], ['Volume de óleo', m.volume ? m.volume + ' L' : ''],
    ['Conexão de pressão', m.conexaoPressao], ['Conexão de retorno', m.conexaoRetorno], ['Tensão', m.tensao]];
  const cnpjLbl = c => c && c.cnpj ? (String(c.cnpj).replace(/\D/g, '').length === 11 ? 'CPF ' : 'CNPJ ') + c.cnpj : '';
  const HIST_COLS = [['Data', 3], ['ISO 4406', 30], ['ppm', 62], ['mcp', 84], ['Status', 106], ['Técnico', 136]];
  const histRow = a => [fmt(a.data), a.iso, a.agua, a.verniz, a.status, a.tecnico];

  // 1 · Uma máquina numa visita
  async function visitaMaquina({ cliente: c, maquina: m, analise: a, anterior: p, fotos }) {
    const P = make();
    await P.head('TAG ' + (m.tag || '—'), 'Relatório de visita técnica', (m.nome || '') + '  ·  TAG ' + (m.tag || '—'),
      [c && c.nome, cnpjLbl(c), 'Visita em ' + fmt(a.data), a.tecnico].filter(Boolean).join('  ·  '), a.status);
    P.title('Análise de óleo'); P.meas(a);
    P.title('Comparação com a visita anterior');
    if (p) P.table([['', 3], ['Anterior · ' + fmt(p.data), 50], ['Esta visita · ' + fmt(a.data), 115]],
      [['ISO 4406', p.iso, a.iso], ['Água (ppm)', p.agua, a.agua], ['Verniz (mcp)', p.verniz, a.verniz], ['Status', p.status, a.status]]);
    else P.text('Primeira visita registrada para esta máquina.');
    if (a.observacoes) { P.title('Observações'); P.text(a.observacoes); }
    P.title('Dados da máquina'); P.kv(dadosMaquina(m));
    await P.images(fotos);
    return P.finish();
  }
  // 2 · Visita completa (todas as máquinas)
  async function visita({ cliente: c, visita: v, itens, fotos }) {
    const P = make();
    await P.head(cnpjLbl(c) || (c && c.nome) || '', 'Relatório da visita técnica', (c ? c.nome : 'Cliente'),
      ['Visita em ' + fmt(v.data), v.tecnico, itens.length + (itens.length === 1 ? ' máquina' : ' máquinas')].filter(Boolean).join('  ·  '));
    P.title('Resumo');
    P.table([['Máquina', 3], ['TAG', 62], ['ISO 4406', 88], ['ppm', 116], ['mcp', 134], ['Status', 152]],
      itens.map(({ maquina: m, analise: a }) => [m.nome, m.tag, a.iso, a.agua, a.verniz, a.status]));
    if (v.observacoes) { P.title('Observações gerais'); P.text(v.observacoes); }
    for (const { maquina: m, analise: a } of itens) {
      P.need(40); P.title((m.nome || '') + '  ·  TAG ' + (m.tag || '—')); P.meas(a);
      if (a.observacoes) P.text(a.observacoes);
    }
    await P.images(fotos);
    return P.finish();
  }
  // 3 · Histórico da máquina
  async function maquina({ cliente: c, maquina: m, analises, fotos }) {
    const P = make(); const an = analises.slice(); const last = an[an.length - 1];
    await P.head('TAG ' + (m.tag || '—'), 'Histórico da máquina', (m.nome || '') + '  ·  TAG ' + (m.tag || '—'),
      [c && c.nome, an.length + (an.length === 1 ? ' visita técnica' : ' visitas técnicas')].filter(Boolean).join('  ·  '), last && last.status);
    P.title('Dados da máquina'); P.kv([['Cadastro', [fmt(m.data), m.tecnico].filter(Boolean).join(' · ')]].concat(dadosMaquina(m)));
    if (m.observacoes) { P.title('Observações da máquina'); P.text(m.observacoes); }
    P.title('Visitas técnicas');
    if (an.length) P.table(HIST_COLS, an.map(histRow)); else P.text('Nenhuma visita técnica registrada.');
    const obs = an.filter(a => a.observacoes);
    if (obs.length) { P.title('Observações das visitas'); obs.forEach(a => P.text(fmt(a.data) + ' · ' + a.observacoes)); }
    await P.images(fotos);
    return P.finish();
  }
  // 4 · Cliente: todas as máquinas e todas as visitas de cada uma
  async function cliente({ cliente: c, maquinas, analises, fotos }) {
    const P = make();
    await P.head(cnpjLbl(c), 'Relatório do cliente', c.nome || '',
      [[c.cidade, c.uf].filter(Boolean).join(' – '), maquinas.length + (maquinas.length === 1 ? ' máquina' : ' máquinas')].filter(Boolean).join('  ·  '));
    P.title('Dados do cliente');
    P.kv([[String(c.cnpj || '').replace(/\D/g, '').length === 11 ? 'CPF' : 'CNPJ', c.cnpj], ['Cidade / UF', [c.cidade, c.uf].filter(Boolean).join(' – ')], ['Contato', c.contato], ['Telefone', c.telefone], ['E-mail', c.email]]);
    P.title('Máquinas · situação atual');
    P.table([['Máquina', 3], ['TAG', 70], ['Última visita', 100], ['ISO 4406', 128], ['Status', 155]],
      maquinas.map(m => { const h = analises.filter(a => a.maquinaAppId === m.appId); const l = h[h.length - 1]; return [m.nome, m.tag, l ? fmt(l.data) : 'Sem visita', l && l.iso, l ? l.status : '—']; }));
    for (const m of maquinas) {
      const h = analises.filter(a => a.maquinaAppId === m.appId);
      P.need(30); P.title((m.nome || '') + '  ·  TAG ' + (m.tag || '—'));
      if (h.length) P.table(HIST_COLS, h.map(histRow)); else P.text('Nenhuma visita técnica registrada.');
    }
    await P.images(fotos);
    return P.finish();
  }
  window.Relatorio = { visitaMaquina, visita, maquina, cliente };
})();
