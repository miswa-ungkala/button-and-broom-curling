// Keyboard and mouse: aim with the mouse, fine-aim with arrows, weight
// with W/S or the wheel, deliver with Enter/click, sweep by holding space
// or the mouse while the stone slides. Handlers are callbacks into main.
export function attachInput(canvas, handlers) {
  const pos = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (1280 / rect.width),
      y: (e.clientY - rect.top) * (800 / rect.height),
    };
  };
  canvas.addEventListener('mousemove', (e) => handlers.onAim(pos(e)));
  canvas.addEventListener('mousedown', (e) => handlers.onPress(pos(e)));
  window.addEventListener('mouseup', () => handlers.onRelease());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); handlers.onWheel(Math.sign(e.deltaY)); }, { passive: false });
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (!e.repeat) handlers.onKey(e.code);
    keys.add(e.code);
    handlers.onKeys(keys);
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); handlers.onKeys(keys); });
  return keys;
}
