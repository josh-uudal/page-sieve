// Sizes for the docked panel: full window height on the right, width set by dragging its left edge.
(function (PS) {
  const MIN = 320;
  const MAX = 720;
  const PAGE_LEFT = 200; // always leave this much of the page visible

  // Width the dock can have in a window viewW wide. Never under MIN, even in a very narrow window.
  const clampDock = (width, viewW) => Math.round(Math.max(MIN, Math.min(width, MAX, viewW - PAGE_LEFT)));

  PS.layout = { clampDock, DEFAULT_DOCK: 400, MIN_DOCK: MIN };
})(window.__PS);
