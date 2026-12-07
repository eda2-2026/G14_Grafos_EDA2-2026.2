/** Zoom ancorado no cursor, arraste e gestos de toque sobre o canvas. */
const VisaoMapa = (() => {
  function criar(tela, area) {
    const diminuir = document.getElementById('zoom-menos');
    const aumentar = document.getElementById('zoom-mais');
    const nivel = document.getElementById('zoom-nivel');
    const dedos = new Map();
    let zoom = 1, x = 0, y = 0, mover = false, arraste = null, toque = null;

    function aplicar() {
      const limiteX = Math.max(0, (tela.offsetWidth * zoom - area.clientWidth) / 2);
      const limiteY = Math.max(0, (tela.offsetHeight * zoom - area.clientHeight) / 2);
      x = Math.max(-limiteX, Math.min(limiteX, x));
      y = Math.max(-limiteY, Math.min(limiteY, y));
      tela.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
      nivel.value = `${Math.round(zoom * 100)}%`;
      diminuir.disabled = zoom <= 1;
      aumentar.disabled = zoom >= 6;
    }

    function aproximar(valor, clientX, clientY) {
      const r = area.getBoundingClientRect();
      const px = (clientX ?? r.left + r.width / 2) - r.left - r.width / 2;
      const py = (clientY ?? r.top + r.height / 2) - r.top - r.height / 2;
      const novo = Math.max(1, Math.min(6, valor));
      x = px - (px - x) * novo / zoom;
      y = py - (py - y) * novo / zoom;
      zoom = novo;
      aplicar();
    }

    function redefinir() { zoom = 1; x = y = 0; aplicar(); }
    function gesto() {
      const pontos = [...dedos.values()];
      if (pontos.length < 2) return null;
      return { x: (pontos[0].x + pontos[1].x) / 2, y: (pontos[0].y + pontos[1].y) / 2,
        distancia: Math.hypot(pontos[1].x - pontos[0].x, pontos[1].y - pontos[0].y) };
    }

    area.addEventListener('wheel', (e) => {
      if (e.target.closest('.controles-mapa')) return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? area.clientHeight : 1);
      aproximar(zoom * Math.exp(-Math.max(-300, Math.min(300, delta)) * 0.002), e.clientX, e.clientY);
    }, { passive: false });

    tela.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' && e.button !== 1 && e.button !== 2 && !mover) return;
      e.preventDefault(); e.stopImmediatePropagation();
      tela.setPointerCapture(e.pointerId);
      tela.focus({ preventScroll: true });
      if (e.pointerType === 'touch') {
        dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
        toque = dedos.size === 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
      } else arraste = { id: e.pointerId, x: e.clientX, y: e.clientY };
      tela.classList.add('arrastando-mapa');
    }, true);

    tela.addEventListener('pointermove', (e) => {
      if (dedos.has(e.pointerId)) {
        e.preventDefault(); e.stopImmediatePropagation();
        const antes = gesto(), anterior = dedos.get(e.pointerId);
        dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const depois = gesto();
        if (antes && depois) {
          // Primeiro move o centro do gesto, depois aproxima ao redor desse centro.
          x += depois.x - antes.x; y += depois.y - antes.y;
          aproximar(zoom * depois.distancia / Math.max(1, antes.distancia), depois.x, depois.y);
        } else {
          x += e.clientX - anterior.x; y += e.clientY - anterior.y; aplicar();
          if (toque && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 6) toque = null;
        }
      } else if (arraste?.id === e.pointerId) {
        e.preventDefault(); e.stopImmediatePropagation();
        x += e.clientX - arraste.x; y += e.clientY - arraste.y;
        arraste = { id: e.pointerId, x: e.clientX, y: e.clientY }; aplicar();
      }
    }, true);

    function soltar(e) {
      if (!dedos.has(e.pointerId) && arraste?.id !== e.pointerId) return;
      e.stopImmediatePropagation();
      if (e.type === 'pointerup' && toque?.id === e.pointerId && !mover) {
        tela.dispatchEvent(new CustomEvent('toque-mapa', { detail: { clientX: e.clientX, clientY: e.clientY } }));
      }
      dedos.delete(e.pointerId); toque = null;
      if (arraste?.id === e.pointerId) arraste = null;
      if (!dedos.size && !arraste) tela.classList.remove('arrastando-mapa');
    }
    for (const evento of ['pointerup', 'pointercancel', 'lostpointercapture']) tela.addEventListener(evento, soltar, true);
    tela.addEventListener('contextmenu', (e) => e.preventDefault());
    diminuir.addEventListener('click', () => aproximar(zoom / 1.3));
    aumentar.addEventListener('click', () => aproximar(zoom * 1.3));
    document.getElementById('zoom-ajustar').addEventListener('click', redefinir);
    tela.addEventListener('keydown', (e) => {
      if (e.key === '+' || e.key === '=') aproximar(zoom * 1.3);
      else if (e.key === '-') aproximar(zoom / 1.3);
      else if (e.key === '0') redefinir();
      else if (e.key.startsWith('Arrow')) {
        x += e.key === 'ArrowLeft' ? 40 : e.key === 'ArrowRight' ? -40 : 0;
        y += e.key === 'ArrowUp' ? 40 : e.key === 'ArrowDown' ? -40 : 0; aplicar();
      } else return;
      e.preventDefault();
    });
    aplicar();
    return Object.freeze({ ajustar: aplicar, redefinir, ativarMovimento(ativo) {
      mover = ativo; tela.classList.toggle('mover-mapa', ativo);
    } });
  }
  return Object.freeze({ criar });
})();
