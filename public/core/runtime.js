// Minimal runtime for the design's template: {{holes}}, <sc-for>, <sc-if>, ref callbacks.
// The page script (class Component extends DCLogic) is the same one the design canvas runs.
(function () {
  'use strict';
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;

  function lookup(scope, path) {
    let o = scope;
    for (const part of path.split('.')) {
      if (o == null) return undefined;
      o = o[part];
    }
    return o;
  }
  function interp(str, scope) {
    return str.replace(HOLE, (_, p) => {
      const v = lookup(scope, p);
      return v == null ? '' : String(v);
    });
  }
  function bare(expr) {
    const m = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/.exec(expr || '');
    return m ? m[1] : null;
  }

  // Each instance sits between two comment markers so nested blocks can add siblings safely.
  // Pieces are built in an inert document, so the browser never parses an unfilled {{hole}} as a real value.
  const INERT = document.implementation.createHTMLDocument('');
  function instantiate(tplNodes) {
    const frag = INERT.createDocumentFragment();
    const start = INERT.createComment('');
    const end = INERT.createComment('');
    frag.appendChild(start);
    for (const n of tplNodes) frag.appendChild(INERT.importNode(n, true));
    frag.appendChild(end);
    const ups = [];
    walk(frag, ups);
    return {
      frag, start, end,
      update(scope) { for (const u of ups) u(scope); },
      remove() {
        while (start.nextSibling && start.nextSibling !== end) start.nextSibling.remove();
        start.remove(); end.remove();
      }
    };
  }

  function walk(parent, ups) {
    let n = parent.firstChild;
    while (n) {
      const next = n.nextSibling;
      if (n.nodeType === 1) {
        const tag = n.localName;
        if (tag === 'sc-for' || tag === 'sc-if') { ups.push(block(n)); n = next; continue; }
        for (const a of Array.from(n.attributes)) {
          if (a.name.startsWith('hint-')) { n.removeAttribute(a.name); continue; }
          if (!a.value.includes('{{')) continue;
          const el = n, name = a.name, src = a.value;
          el.removeAttribute(name);
          if (name === 'ref') {
            const p = bare(src);
            let done = false;
            ups.push((scope) => { const f = lookup(scope, p); if (!done && typeof f === 'function') { f(el); done = true; } });
            continue;
          }
          let last = null;
          ups.push((scope) => { const v = interp(src, scope); if (v !== last) { el.setAttribute(name, v); last = v; } });
        }
        walk(n, ups);
      } else if (n.nodeType === 3 && n.nodeValue.includes('{{')) {
        const node = n, src = n.nodeValue;
        let last = null;
        node.nodeValue = '';
        ups.push((scope) => { const v = interp(src, scope); if (v !== last) { node.nodeValue = v; last = v; } });
      }
      n = next;
    }
  }

  function block(el) {
    const isFor = el.localName === 'sc-for';
    const expr = bare(el.getAttribute(isFor ? 'list' : 'value'));
    const as = el.getAttribute('as') || 'item';
    const tplNodes = Array.from(el.childNodes);
    const anchor = INERT.createComment(isFor ? 'for' : 'if');
    el.replaceWith(anchor);
    const insts = [];
    return (scope) => {
      const v = lookup(scope, expr);
      const list = isFor ? (Array.isArray(v) ? v : []) : (v ? [true] : []);
      while (insts.length > list.length) insts.pop().remove();
      for (let i = 0; i < list.length; i++) {
        const sc = isFor ? Object.assign(Object.create(scope), { [as]: list[i], $index: i }) : scope;
        if (!insts[i]) {
          const inst = instantiate(tplNodes);
          inst.update(sc);
          const after = i === 0 ? anchor : insts[i - 1].end;
          after.parentNode.insertBefore(inst.frag, after.nextSibling);
          insts[i] = inst;
        } else {
          insts[i].update(sc);
        }
      }
    };
  }

  let comp = null, root = null, queued = false;
  function render() {
    queued = false;
    if (comp && root) root.update(comp.renderVals());
  }
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(render);
  }

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = null; }
    setState(patch) { this.state = Object.assign({}, this.state || {}, patch); schedule(); }
  }

  function propsFromQuery(defaults) {
    const q = new URLSearchParams(location.search);
    const p = Object.assign({}, defaults);
    const num = (k, name) => { if (q.has(k) && !isNaN(+q.get(k))) p[name] = +q.get(k); };
    num('tour', 'tourSeconds'); num('set', 'setSeconds'); num('intro', 'introSeconds');
    if (q.get('still') === '1') p.animate = false;
    return p;
  }

  function fit() {
    const stage = document.getElementById('stage');
    const box = document.getElementById('viewport') || document.documentElement;
    const sizer = document.getElementById('sizer');
    const portrait = box.clientHeight > box.clientWidth;
    const was = document.body.classList.contains('portrait');
    document.body.classList.toggle('portrait', portrait);
    const w = box.clientWidth, h = box.clientHeight;
    if (portrait) {
      const s = w / 744;
      stage.style.transform = `scale(${s})`;
      if (sizer) sizer.style.height = stage.offsetHeight * s + 'px';
    } else {
      const s = Math.min(w / 1920, h / 1080);
      stage.style.transform = `translate(${(w - 1920 * s) / 2}px, ${(h - 1080 * s) / 2}px) scale(${s})`;
      if (sizer) sizer.style.height = '';
    }
    if (was !== portrait) dispatchEvent(new Event('dc-layout'));
  }

  function boot() {
    const tpl = document.getElementById('tpl');
    const stage = document.getElementById('stage');
    // eslint-disable-next-line no-undef
    comp = new Component(propsFromQuery(window.DC_DEFAULTS || {}));
    root = instantiate(Array.from(tpl.content.childNodes));
    root.update(comp.renderVals());
    stage.appendChild(root.frag);
    if (comp.componentDidMount) comp.componentDidMount();
    fit();
    addEventListener('resize', fit);
    addEventListener('orientationchange', () => setTimeout(fit, 150));
    if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(document.getElementById('stage'));
    requestAnimationFrame(() => dispatchEvent(new Event('dc-layout')));
  }

  window.DCLogic = DCLogic;
  window.DC = { boot, render: schedule, get component() { return comp; } };
})();
