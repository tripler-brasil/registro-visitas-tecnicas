/* Relatório PDF da máquina (A4), gerado no aparelho com jsPDF — funciona offline.
   v2: um relatório por máquina, com o cadastro, a análise de óleo da coleta inicial, o comparativo com a última e o histórico. */
(function () {
  const NAVY = [14, 18, 112], GREEN = [93, 178, 135], GREY = [93, 100, 130], LINE = [223, 227, 238], INK = [21, 25, 51];
  const STATUS = { 'Normal': [46, 155, 98], 'Atenção': [217, 139, 18], 'Crítico': [201, 54, 43] };
  const toDataUrl = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
  const imgSize = url => new Promise(res => { const i = new Image(); i.onload = () => res({ w: i.width, h: i.height }); i.onerror = () => res({ w: 4, h: 3 }); i.src = url; });
  let logoCache;
  async function logo() {
    if (logoCache) return logoCache;
    // Se falhar, não guarda a falha: tenta de novo no próximo relatório.
    try {
      const r = await fetch('icons/logo-h.png'); if (!r.ok) throw new Error('logo ' + r.status);
      const u = await toDataUrl(await r.blob()); logoCache = { u, s: await imgSize(u) };
    } catch (e) { console.warn('Logo do relatório indisponível', e); return null; }
    return logoCache;
  }
  const fmt = d => d ? d.slice(0, 10).split('-').reverse().join('/') : '—';
  const mid = iso => { const p = String(iso || '').split('/'); const v = parseInt(p[1], 10); return p.length === 3 && !isNaN(v) ? v : null; };

  async function build({ maquina: m, cliente: c, analises, fotos }) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, M = 15; let y = 14;
    const an = (analises || []).slice().sort((a, b) => (a.data || '').localeCompare(b.data || ''));
    const first = an[0], last = an[an.length - 1];
    const newPage = () => { doc.addPage(); y = 18; };
    const need = h => { if (y + h > 280) newPage(); };
    const title = t => { need(14); doc.setFont('helvetica', 'bold'); doc.setTextColor(...NAVY); doc.setFontSize(11.5); doc.text(t, M, y); y += 5; };
    const pill = (st, x, yy) => {
      const sc = STATUS[st]; if (!sc) return 0;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); const tw = doc.getTextWidth(st) + 7;
      doc.setFillColor(...sc); doc.roundedRect(x, yy - 4.6, tw, 6.4, 3.2, 3.2, 'F'); doc.setTextColor(255, 255, 255); doc.text(st, x + tw / 2, yy - 0.2, { align: 'center' });
      return tw;
    };

    // Cabeçalho: logo, TAG e data de geração
    const lg = await logo();
    if (lg) { const h = 12; doc.addImage(lg.u, 'PNG', M, y, h * lg.s.w / lg.s.h, h); }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...GREY);
    doc.text('TAG ' + (m.tag || '—'), W - M, y + 5, { align: 'right' });
    doc.text('Gerado em ' + new Date().toLocaleString('pt-BR'), W - M, y + 10, { align: 'right' });
    y += 17; doc.setDrawColor(...NAVY); doc.setLineWidth(0.8); doc.line(M, y, W - M, y); y += 9;

    // Título: nome da máquina com a TAG
    doc.setTextColor(...NAVY); doc.setFontSize(9.5); doc.setFont('helvetica', 'bold'); doc.text('RELATÓRIO DA MÁQUINA', M, y); y += 7;
    doc.setFontSize(17); const tl = doc.splitTextToSize((m.nome || '') + '  ·  TAG ' + (m.tag || '—'), W - 2 * M - 30);
    doc.text(tl, M, y); if (last) pill(last.status, W - M - (doc.getTextWidth(last.status || '') + 7) - 0.5, y);
    y += tl.length * 7 + 1;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...GREY);
    doc.text([c && c.nome, [m.modelo, m.fabricante].filter(Boolean).join(' / ')].filter(Boolean).join('  ·  '), M, y); y += 7;

    // Dados da máquina
    const rows = [
      ['Cliente', c ? c.nome : ''], ['Máquina', m.nome], ['TAG', m.tag], ['Modelo / Fabricante', [m.modelo, m.fabricante].filter(Boolean).join(' / ')],
      ['Cadastro', [fmt(m.data), m.tecnico].filter(Boolean).join(' · ')], ['Temperatura', m.temperatura ? m.temperatura + ' °C' : ''], ['Pressão', m.pressao ? m.pressao + ' bar' : ''],
      ['Tipo de óleo', m.tipoOleo], ['Volume de óleo', m.volume ? m.volume + ' L' : ''], ['Conexão de pressão', m.conexaoPressao], ['Conexão de retorno', m.conexaoRetorno], ['Tensão', m.tensao]
    ];
    const cw = 58, rh = 7;
    doc.setLineWidth(0.2); doc.setDrawColor(...LINE); doc.setFontSize(9.5);
    const y0 = y;
    rows.forEach(([a, b], i) => {
      doc.setFillColor(i % 2 ? 255 : 247, i % 2 ? 255 : 248, i % 2 ? 255 : 252); doc.rect(M, y, W - 2 * M, rh, 'F');
      doc.setFont('helvetica', 'bold'); doc.setTextColor(...GREY); doc.text(a, M + 3, y + 4.8);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(...INK); doc.text(String(b || '—'), M + cw, y + 4.8, { maxWidth: W - 2 * M - cw - 3 });
      y += rh;
    });
    doc.rect(M, y0, W - 2 * M, y - y0); y += 9;

    // Análise de óleo: comparativo da coleta inicial com a última
    if (first) {
      title(an.length > 1 ? 'Análise de óleo · comparativo' : 'Análise de óleo · coleta inicial');
      const boxes = an.length > 1 ? [['Coleta inicial', first], ['Última coleta', last]] : [['Coleta inicial', first]];
      const bw = an.length > 1 ? (W - 2 * M - 8) / 2 : W - 2 * M, bh = 30; need(bh + 4);
      boxes.forEach(([lbl, a], i) => {
        const x = M + i * (bw + 8);
        doc.setFillColor(245, 247, 251); doc.roundedRect(x, y, bw, bh, 2.5, 2.5, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...GREY); doc.text(lbl.toUpperCase() + '  ·  ' + fmt(a.data), x + 4, y + 6);
        const v = mid(a.iso); doc.setFontSize(22); doc.setTextColor(...(STATUS[a.status] || INK)); doc.text(v != null ? String(v) : '—', x + 4, y + 17);
        doc.setFontSize(8); doc.setTextColor(...GREY); doc.text('ISO · código do meio', x + 16, y + 16);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text('ISO 4406: ' + (a.iso || '—'), x + 4, y + 23);
        doc.text(doc.splitTextToSize('Contaminantes: ' + (a.contaminante || '—'), bw - 8)[0], x + 4, y + 27.5);
        pill(a.status, x + bw - (doc.getTextWidth(a.status || '') + 7) - 4, y + 7);
      });
      y += bh + 5;
      if (an.length > 1) {
        const d = (mid(last.iso) != null && mid(first.iso) != null) ? mid(last.iso) - mid(first.iso) : null;
        if (d != null) {
          doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5);
          doc.setTextColor(...(d > 0 ? STATUS['Crítico'] : d < 0 ? STATUS['Normal'] : GREY));
          doc.text(d > 0 ? `A contaminação subiu ${d} código(s) desde a coleta inicial.` : d < 0 ? `A contaminação caiu ${-d} código(s) desde a coleta inicial.` : 'ISO igual à da coleta inicial.', M, y); y += 7;
        }
        // Histórico de todas as análises
        title('Histórico de análises');
        const cols = [M + 3, M + 32, M + 62, M + 140];
        need(8); doc.setFillColor(238, 240, 250); doc.rect(M, y - 4.5, W - 2 * M, 7, 'F');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...GREY);
        ['Data', 'ISO 4406', 'Contaminantes', 'Status'].forEach((h, i) => doc.text(h, cols[i], y)); y += 6;
        doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
        an.forEach((a, i) => {
          need(7); doc.setTextColor(...INK);
          doc.text(fmt(a.data) + (i === 0 ? ' *' : ''), cols[0], y); doc.text(a.iso || '—', cols[1], y);
          doc.text(doc.splitTextToSize(a.contaminante || '—', 74)[0], cols[2], y);
          doc.setTextColor(...(STATUS[a.status] || INK)); doc.setFont('helvetica', 'bold'); doc.text(a.status || '—', cols[3], y); doc.setFont('helvetica', 'normal');
          doc.setDrawColor(...LINE); doc.line(M, y + 2.2, W - M, y + 2.2); y += 6.5;
        });
        doc.setFontSize(8); doc.setTextColor(...GREY); doc.text('* coleta inicial', M, y); y += 6;
      }
    }

    // Observações
    if (m.observacoes) {
      title('Observações');
      doc.setFont('helvetica', 'normal'); doc.setTextColor(...INK); doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(m.observacoes, W - 2 * M); need(lines.length * 4.6); doc.text(lines, M, y); y += lines.length * 4.6 + 6;
    }

    // Fotos
    if (fotos && fotos.length) {
      title('Fotos'); y -= 1;
      const cols = 2, gap = 6, bw = (W - 2 * M - gap) / cols, bh = bw * 0.75;
      for (let i = 0; i < fotos.length; i++) {
        if (y + bh > 280) newPage();
        const u = await toDataUrl(fotos[i]); const s = await imgSize(u);
        const r = Math.min(bw / s.w, bh / s.h), w = s.w * r, h = s.h * r;
        const x = M + (i % cols) * (bw + gap);
        doc.setFillColor(238, 240, 250); doc.rect(x, y, bw, bh, 'F');
        doc.addImage(u, 'JPEG', x + (bw - w) / 2, y + (bh - h) / 2, w, h, undefined, 'MEDIUM');
        if (i % cols === cols - 1 || i === fotos.length - 1) y += bh + gap;
      }
    }

    // Assinaturas
    if (y > 255) newPage();
    y = Math.max(y + 10, 258);
    doc.setDrawColor(...INK); doc.setLineWidth(0.3);
    doc.line(M, y, M + 75, y); doc.line(W - M - 75, y, W - M, y);
    doc.setFontSize(9); doc.setTextColor(...GREY); doc.setFont('helvetica', 'normal');
    doc.text('Usuário: ' + ((last && last.tecnico) || m.tecnico || ''), M, y + 5); doc.text('Responsável', W - M - 75, y + 5);

    // Rodapé
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p); doc.setFillColor(...GREEN); doc.rect(0, 291, W, 6, 'F');
      doc.setFontSize(8); doc.setTextColor(255, 255, 255); doc.text('Triple R · ProAtiva', M, 295);
      doc.text(p + '/' + pages, W - M, 295, { align: 'right' });
    }
    return doc.output('blob');
  }
  window.Relatorio = { build };
})();
