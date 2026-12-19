// Keyboard and mouse, folded into one control sample per frame.
import { clamp } from './random.js';

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    mouseX: 0.5, mouseY: 0.5, mouseSeen: false,
    wheelThrottle: 0, clicked: false, clickX: 0, clickY: 0,
    pressed: new Set(),
  };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX / innerWidth;
    input.mouseY = e.clientY / innerHeight;
    input.mouseSeen = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    input.clicked = true;
    input.clickX = e.clientX; input.clickY = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelThrottle += e.deltaY < 0 ? 0.09 : -0.09;
  }, { passive: false });

  input.sample = function sample() {
    let bank = 0, pitch = 0, rudder = 0, throttleDelta = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) bank -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) bank += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch -= 1;    // stick forward
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch += 1;  // stick back
    if (keys.has('KeyQ')) rudder -= 1;
    if (keys.has('KeyE')) rudder += 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight')) throttleDelta += 0.55;
    if (keys.has('ControlLeft') || keys.has('ControlRight')) throttleDelta -= 0.55;
    if (bank === 0 && pitch === 0 && input.mouseSeen) {
      bank = clamp((input.mouseX - 0.5) * 2.6, -1, 1);
      pitch = clamp((input.mouseY - 0.46) * 2.2, -1, 1);
      if (Math.abs(bank) < 0.06) bank = 0;
      if (Math.abs(pitch) < 0.06) pitch = 0;
    }
    return { bank, pitch, rudder, throttleDelta };
  };

  input.consumePressed = function consumePressed(code) {
    const had = input.pressed.has(code);
    input.pressed.delete(code);
    return had;
  };
  input.endFrame = function endFrame() {
    input.clicked = false;
    input.pressed.clear();
  };
  return input;
}
