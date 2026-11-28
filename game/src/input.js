// Input for Harbour Light: three ways to turn the lamp, all equally slow.
// Drag in a circle around the lamp, arrow keys (or A / D), or click a buoy
// and the lamp eases toward it. Nothing here moves the lamp faster than the
// 15-degree-per-second cap in the lighthouse module.

import { LAMP, clampBearing, screenToBearing } from './lighthouse.js';

export function createInput(canvas, lighthouse, buoys, onFirstGesture, onCanvasClick) {
  const keysHeld = { left: false, right: false };
  let dragging = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function buoyAt(point) {
    for (const buoy of buoys.list) {
      const dx = point.x - buoy.x;
      const dy = point.y - buoy.y;
      if (dx * dx + dy * dy <= (buoy.radius + 14) * (buoy.radius + 14)) return buoy;
    }
    return null;
  }

  function pointTarget(point) {
    const angle = Math.atan2(point.y - LAMP.y, point.x - LAMP.x);
    return clampBearing(screenToBearing(angle));
  }

  function nearLamp(point) {
    const dx = point.x - LAMP.x;
    const dy = point.y - LAMP.y;
    return dx * dx + dy * dy <= 90 * 90;
  }

  canvas.addEventListener('pointerdown', (event) => {
    onFirstGesture();
    const point = canvasPoint(event);
    const buoy = buoyAt(point);
    if (buoy) {
      lighthouse.target = buoy.bearing;
      return;
    }
    if (nearLamp(point)) {
      dragging = true;
      lighthouse.target = pointTarget(point);
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const point = canvasPoint(event);
    lighthouse.target = pointTarget(point);
  });

  function endDrag() {
    dragging = false;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('click', (event) => {
    onCanvasClick(canvasPoint(event));
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      keysHeld.left = true;
      onFirstGesture();
      event.preventDefault();
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      keysHeld.right = true;
      onFirstGesture();
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') keysHeld.left = false;
    if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') keysHeld.right = false;
  });

  return { keysHeld };
}
