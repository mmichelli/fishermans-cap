// The pattern as a PDF, for the size and language chosen. The words and drawings are read off the
// page, so they are written in one place only. Loaded when somebody asks for it, not before.
//
// On the page, class "screen" marks what makes no sense on paper, and "paper" what is only for it.

const PAGE = { width: 595.28, height: 841.89, margin: 48, foot: 40 };
const WIDTH = PAGE.width - 2 * PAGE.margin, GUTTER = 20, COLUMN = (WIDTH - 11 * GUTTER) / 12;
const COLOUR = { sea: '#cfeaf0', ink: '#10263a', soft: '#29475b', line: '#c9d3da', wash: '#f8dfda', thread: '#c67a36', white: '#ffffff' };
// face, weight, size, lead
const STYLE = {
  title: ['Barlow', 'bold', 40, 42], heading: ['Barlow', 'bold', 22, 24], name: ['Barlow', 'bold', 14, 18],
  sub: ['Familjen', 'bold', 12.5, 17], text: ['Familjen', 'normal', 10.5, 15.5], note: ['Familjen', 'normal', 8.5, 12],
};
const FONTS = [['familjen-400', 'Familjen', 'normal'], ['familjen-700', 'Familjen', 'bold'], ['barlow-700', 'Barlow', 'bold']];
const ADDRESS = (location.host + location.pathname).replace(/\/(index\.html)?$/, '');

const near = path => new URL(path, import.meta.url).href;

function script(path) {
  return new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = near(path); tag.onload = resolve; tag.onerror = () => reject(new Error('could not load ' + path));
    document.head.append(tag);
  });
}

async function fontData(name) {
  const answer = await fetch(near(`fonts/pdf/${name}.ttf`));
  if (!answer.ok) throw new Error('could not load ' + name);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

export default async function makePdf({ plan, sizes, words, lang, hat }) {
  if (!window.jspdf) await script('vendor/jspdf-4.2.1.min.js');
  if (!window.svg2pdf) await script('vendor/svg2pdf-2.10.0.min.js');
  const fonts = await Promise.all(FONTS.map(([name]) => fontData(name)));
  const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
  FONTS.forEach(([name, face, weight], i) => { doc.addFileToVFS(name + '.ttf', fonts[i]); doc.addFont(name + '.ttf', face, weight); });
  doc.setProperties({ title: words.title });
  doc.setLanguage(lang);

  /* Words */
  const skipped = e => (e.lang && e.lang !== lang) || e.classList.contains('screen') || ['BUTTON', 'DETAILS', 'CANVAS'].includes(e.tagName);
  function pieces(node, look = {}) {
    if (node.nodeType === Node.TEXT_NODE) return [{ ...look, text: node.textContent.replace(/[ \t\n]+/g, ' ') }];
    if (node.nodeType !== Node.ELEMENT_NODE || skipped(node)) return [];
    const inner = { ...look };
    if (node.tagName === 'B') inner.bold = true;
    if (node.tagName === 'A') inner.url = node.href;
    return [...node.childNodes].flatMap(child => pieces(child, inner));
  }
  function pen(style, bold) {
    const [face, weight, size] = STYLE[style];
    doc.setFont(face, bold ? 'bold' : weight); doc.setFontSize(size);
  }
  function measure(piece, style) { pen(style, piece.bold); return doc.getTextWidth(piece.text); }

  // A block knows its height, and can draw itself somewhere.
  function text(from, width, style = 'text', { colour = COLOUR.ink, capitals = false, align = 'left' } = {}) {
    const [, , size, lead] = STYLE[style], list = typeof from === 'string' ? [{ text: from }] : pieces(from);
    // a word can be made of several pieces: "144 stitches" in bold, then a full stop
    const all = [[]];
    for (const piece of list) {
      const parts = (capitals ? piece.text.toUpperCase() : piece.text).split(' ');
      parts.forEach((part, i) => { if (i) all.push([]); if (part) all.at(-1).push({ ...piece, text: part }); });
    }
    // "22 cm" stays on one line
    const spelled = word => word.map(piece => piece.text).join('');
    for (let i = all.length - 1; i; i--) {
      if (/^(cm|mm|g|m)\b/.test(spelled(all[i])) && /\d$/.test(spelled(all[i - 1]))) {
        const [unit] = all.splice(i, 1);
        unit[0].text = '\u00a0' + unit[0].text; all[i - 1].push(...unit);
      }
    }
    const wide = word => word.reduce((sum, piece) => sum + measure(piece, style), 0), space = measure({ text: ' ' }, style);
    const lines = []; let room = -1;
    for (const word of all.filter(w => w.length)) {
      const w = wide(word);
      if (w + space > room) { lines.push({ words: [], width: -space }); room = width + space; }
      lines.at(-1).words.push(word); lines.at(-1).width += w + space; room -= w + space;
    }
    return {
      height: lines.length * lead,
      draw(x, y) {
        lines.forEach((line, n) => {
          let at = align === 'right' ? x + width - line.width : x; const base = y + n * lead + (lead - size) / 2 + size * .8;
          for (const word of line.words) {
            for (const piece of word) {
              const w = measure(piece, style); doc.setTextColor(colour); doc.text(piece.text, at, base);
              if (piece.url) {
                doc.link(at, base - size, w, lead, { url: piece.url });
                doc.setDrawColor(colour); doc.setLineWidth(.5); doc.line(at, base + 2, at + w, base + 2);
              }
              at += w;
            }
            at += space;
          }
        });
      },
    };
  }
  function stack(blocks, gap) {
    const list = blocks.filter(b => b && b.height);
    return {
      height: list.reduce((sum, b) => sum + b.height, 0) + gap * Math.max(0, list.length - 1),
      async draw(x, y) { for (const b of list) { await b.draw(x, y); y += b.height + gap; } },
    };
  }
  function indent(block, left, first) {
    return { height: block.height, async draw(x, y) { first(x, y); await block.draw(x + left, y); } };
  }

  /* Drawings: a copy in daylight colours, with every colour and size written out */
  const table = document.createElement('div');
  table.style.cssText = 'position:absolute;left:-9999px;top:0;width:400px;color-scheme:light';
  document.body.append(table);
  function drawing(svg, width) {
    const { width: w, height: h } = svg.viewBox.baseVal, height = width * h / w, copy = svg.cloneNode(true);
    const arrow = document.getElementById('a').cloneNode(true), defs = document.createElementNS(svg.namespaceURI, 'defs');
    defs.append(arrow); copy.prepend(defs); table.replaceChildren(copy);
    for (const e of copy.querySelectorAll('*')) {
      const look = getComputedStyle(e);
      for (const name of ['fill', 'stroke']) if (e.hasAttribute(name) || e.style[name]) e.setAttribute(name, look[name]);
      if (e.tagName === 'text') {
        e.setAttribute('fill', look.fill); e.setAttribute('font-family', 'Familjen');
        e.setAttribute('font-weight', e.classList.contains('b') ? 'bold' : 'normal'); e.setAttribute('font-size', STYLE.note[2] * w / width);
      }
      e.removeAttribute('style'); e.removeAttribute('class');
    }
    copy.removeAttribute('style'); copy.remove();
    return { height, async draw(x, y) { table.replaceChildren(copy); await doc.svg(copy, { x, y, width, height }); } };
  }

  /* Things on the page, one kind at a time */
  function list(e, width) {
    const numbered = e.tagName === 'OL';
    return stack([...e.children].map((li, i) => indent(text(li, width - 16), 16, (x, y) => text(numbered ? `${i + 1}.` : '•', 14).draw(x + (numbered ? 0 : 3), y))), 3);
  }
  function heading(e, width) {
    const tag = e.querySelector('.tag');
    if (!tag) return text(e, width, 'heading', { capitals: true });
    return indent(text(tag.nextElementSibling, width - 32, 'heading', { capitals: true }), 32, (x, y) => {
      doc.setFillColor(COLOUR.ink); doc.roundedRect(x, y, 23, 23, 3, 3, 'F'); pen('name'); doc.setTextColor(COLOUR.white); doc.text(tag.textContent, x + 11.5, y + 16.3, { align: 'center' });
    });
  }
  function patch(inside, width) {
    const height = inside.height + 24;
    return { height, async draw(x, y) {
      doc.setFillColor(COLOUR.wash); doc.roundedRect(x, y, width, height, 3, 3, 'F'); stitch(() => doc.rect(x + 3.5, y + 3.5, width - 7, height - 7));
      await inside.draw(x + 14, y + 12);
    } };
  }
  function block(e, width) {
    if (skipped(e)) return null;
    if (e.classList.contains('tip')) return patch(e.tagName === 'P' ? text(e, width - 28) : inside(e, width - 28), width);
    if (e.tagName === 'svg') return drawing(e, width);
    switch (e.tagName) {
      case 'UL': case 'OL': return list(e, width);
      case 'H2': return heading(e, width);
      case 'H3': case 'H4': case 'DT': return text(e, width, 'sub');
      case 'P': case 'DD': return e.classList.contains('note') ? text(e, width, 'note', { colour: COLOUR.soft }) : text(e, width);
      default: return inside(e, width);
    }
  }
  function inside(e, width) { return stack([...e.children].map(child => block(child, width)), 7); }

  // the rounds go down the page, three columns, to be ticked with a pen
  function rounds() {
    const width = 4 * COLUMN + 3 * GUTTER, high = 22, gap = 4, long = Math.ceil(plan.rows.length / 3);
    return { height: long * (high + gap) - gap, draw(x0, y0) {
      plan.rows.forEach((round, i) => {
        const x = x0 + Math.floor(i / long) * (width + GUTTER), y = y0 + i % long * (high + gap), style = round.dec ? 'sub' : 'text';
        doc.setDrawColor(COLOUR.line); doc.setLineWidth(.8); doc.setFillColor(round.dec ? COLOUR.wash : COLOUR.white); doc.roundedRect(x, y, width, high, 2, 2, 'FD');
        doc.setDrawColor(COLOUR.ink); doc.setFillColor(COLOUR.white); doc.rect(x + 7, y + 6, 10, 10, 'FD');
        doc.setTextColor(COLOUR.ink); pen('text', round.dec);
        doc.text(String(i + 1), x + 26, y + 14.6); doc.text(round.dec ? words.dec : words.plain, x + 46, y + 14.6); doc.text(String(round.n), x + width - 8, y + 14.6, { align: 'right' });
      });
    } };
  }

  /* Rows: what stands side by side on the page does so here */
  function span(e) {
    if (e.classList.contains('half')) return 6;
    if (e.classList.contains('third')) return 4;
    return 12;
  }
  function rowsOf(grid) {
    if (grid.id === 'rows') return [{ cells: [{ at: 0, block: rounds() }], title: false }];
    const rows = []; let used = 12;
    const cells = [...grid.children].flatMap(e => e.parentElement.tagName === 'DL' && !skipped(e) ? [[e.children[0], 4], [e.children[1], 8]] : [[e, span(e)]]);
    for (const [e, columns] of cells) {
      const reading = e.classList.contains('wide') && columns === 12 ? 9 : columns;
      const made = block(e, reading * COLUMN + (reading - 1) * GUTTER);
      if (!made || !made.height) continue;
      if (used + columns > 12) { rows.push({ cells: [], title: e.tagName === 'H2' || e.tagName === 'H3' }); used = 0; }
      rows.at(-1).cells.push({ at: used, block: made }); used += columns;
    }
    return rows;
  }
  const TITLE_GAP = 9, ROW_GAP = 13;
  const tall = row => Math.max(...row.cells.map(cell => cell.block.height));
  function stitch(draw) {
    doc.setDrawColor(COLOUR.thread); doc.setLineWidth(.8); doc.setLineDashPattern([4.5, 2.5], 0); draw(); doc.setLineDashPattern([], 0);
  }
  function seam(y) { stitch(() => { doc.line(0, y, PAGE.width, y); doc.line(0, y + 3.5, PAGE.width, y + 3.5); }); }

  /* The top of the first page */
  const half = 6 * COLUMN + 5 * GUTTER, right = PAGE.margin + half + GUTTER;
  const figure = (number, name) => stack([text(number, 74, 'heading'), text(name, 74, 'note', { colour: COLOUR.soft })], 0);
  const top = stack([
    text(words.title, half, 'title', { capitals: true }),
    text(document.getElementById('way'), half),
    text(document.getElementById('lead'), half),
    text(words.sizes(sizes.c, sizes.h), half, 'sub'),
  ], 9);
  const figures = [[plan.N, words.figures[0]], [plan.start + ' cm', words.figures[1]], [plan.cuff + ' cm', words.figures[2]]].map(([n, name]) => figure(String(n), name));
  const topHeight = Math.max(top.height + 18 + Math.max(...figures.map(f => f.height)), half * hat.height / hat.width);
  doc.setFillColor(COLOUR.sea); doc.rect(0, 0, PAGE.width, topHeight + 68, 'F');
  await top.draw(PAGE.margin, 36);
  for (const [i, f] of figures.entries()) await f.draw(PAGE.margin + i * (half + GUTTER) / 3, 36 + top.height + 18);
  doc.addImage(hat.url, 'PNG', right, 36, half, half * hat.height / hat.width);
  let y = topHeight + 68; seam(y);

  /* The rest, section by section */
  const floor = PAGE.height - PAGE.foot - 12;
  const sections = [...document.querySelectorAll('main > section')].slice(1);
  for (const section of sections) {
    const rows = [...section.querySelectorAll(':scope > .grid')].flatMap(rowsOf);
    y += 24;
    for (const [i, row] of rows.entries()) {
      // a heading never stands alone at the foot of a page
      let need = tall(row);
      for (let n = i; rows[n].title && rows[n + 1]; n++) need += TITLE_GAP + tall(rows[n + 1]);
      if (y + need > floor) {
        doc.addPage(); y = PAGE.margin;
      } else if (i === 0 && section !== sections[0]) {
        seam(y - 14);
      }
      for (const cell of row.cells) await cell.block.draw(PAGE.margin + cell.at * (COLUMN + GUTTER), y);
      y += tall(row) + (row.title ? TITLE_GAP : ROW_GAP);
    }
  }
  table.remove();

  const pages = doc.getNumberOfPages();
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n); const at = PAGE.height - PAGE.foot + 6;
    text([words.title, words.sizes(sizes.c, sizes.h), ADDRESS].join('  ·  '), WIDTH - 60, 'note', { colour: COLOUR.soft }).draw(PAGE.margin, at);
    text(`${n} / ${pages}`, 50, 'note', { colour: COLOUR.soft, align: 'right' }).draw(PAGE.margin + WIDTH - 50, at);
  }
  await doc.save(`${words.file}-${sizes.c}x${sizes.h}.pdf`, { returnPromise: true });
}
