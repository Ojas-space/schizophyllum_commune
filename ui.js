/* UI bridge: keeps presentation concerns separate from the particle engine. */
(() => {
  const byId = (id) => document.getElementById(id);
  const statusText = byId('overallStatusText');
  const statusDot = byId('overallStatusDot');
  let toastTimer;

  function setStatus(state, label) {
    if (statusText) statusText.textContent = label || state.toUpperCase();
    if (statusDot) {
      statusDot.classList.remove('is-warning', 'is-error');
      if (state === 'warning') statusDot.classList.add('is-warning');
      if (state === 'error') statusDot.classList.add('is-error');
    }
    document.body.classList.toggle('is-paused', state === 'paused');
  }

  function setCameraStatus(state, message) {
    const label = byId('cameraStateText');
    const note = byId('cameraNote');
    const placeholder = byId('cameraPlaceholder');
    const indicator = document.querySelector('.camera-view-tag i');
    if (label) label.textContent = state.toUpperCase();
    if (note) note.textContent = message;
    if (placeholder) {
      placeholder.classList.toggle('is-hidden', state === 'connected');
      const detail = placeholder.querySelector('span:last-child');
      if (detail && state !== 'connected') detail.textContent = message;
    }
    if (indicator) indicator.classList.toggle('is-warning', state !== 'connected');
  }

  function setLoadingMessage(message) {
    const element = byId('loadingMessage');
    if (element) element.textContent = message;
  }

  function hideLoading() {
    const screen = byId('loadingScreen');
    if (screen) screen.classList.add('hidden');
  }

  function updateMetrics({ fps, hands, scale } = {}) {
    if (fps !== undefined && byId('fpsValue')) byId('fpsValue').textContent = String(fps);
    if (hands !== undefined && byId('handsValue')) {
      byId('handsValue').innerHTML = String(hands) + '<small> / 2</small>';
    }
    if (scale !== undefined && byId('scaleValue')) byId('scaleValue').innerHTML = Number(scale).toFixed(1) + '<small>×</small>';
  }

  function toast(message) {
    const element = byId('toast');
    if (!element) return;
    element.textContent = message;
    element.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => element.classList.remove('is-visible'), 2600);
  }

  window.ParticleUI = { setStatus, setCameraStatus, setLoadingMessage, hideLoading, updateMetrics, toast };
  setStatus('loading', 'INITIALIZING');
  setCameraStatus('standby', 'Allow camera access to begin');
})();
