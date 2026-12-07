// input.js — keyboard + mouse state, and the aim point on the pitch.
// The game listens on the window; the canvas converts screen pixels to
// world coordinates through the view transform the renderer owns.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    shootPressed: false,
    passPressed: false,
    restartPressed: false,
    // Mouse position in canvas CSS pixels.
    mouseX: 0,
    mouseY: 0,
    mouseInside: false,
    // World-space aim, refreshed by the main loop after the view is known.
    aimX: 0,
    aimY: 0,
  };

  const keyMap = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
  };

  function onKeyDown(e) {
    const field = keyMap[e.code];
    if (field) {
      input[field] = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') {
      input.shootPressed = true;
      e.preventDefault();
    } else if (e.code === 'KeyR') {
      input.restartPressed = true;
    }
  }

  function onKeyUp(e) {
    const field = keyMap[e.code];
    if (field) input[field] = false;
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.mouseInside = true;
  }

  function onMouseDown(e) {
    if (e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
    input.passPressed = true;
  }

  function onBlur() {
    input.up = input.down = input.left = input.right = input.sprint = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mouseleave', () => {
    input.mouseInside = false;
  });

  // Edge-triggered flags are consumed once per simulation step.
  input.consumeShoot = function consumeShoot() {
    const v = input.shootPressed;
    input.shootPressed = false;
    return v;
  };
  input.consumePass = function consumePass() {
    const v = input.passPressed;
    input.passPressed = false;
    return v;
  };
  input.consumeRestart = function consumeRestart() {
    const v = input.restartPressed;
    input.restartPressed = false;
    return v;
  };

  return input;
}
