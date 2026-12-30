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



  // Colour palette and particle size controls
  document.querySelectorAll('[data-palette]').forEach((button) => {
    button.addEventListener('click', () => {
      const palette = button.dataset.palette;
      if (!window.ParticleApp?.setPalette?.(palette)) return;
      document.querySelectorAll('[data-palette]').forEach((option) => {
        const selected = option === button;
        option.classList.toggle('is-selected', selected);
        option.setAttribute('aria-pressed', String(selected));
      });
      toast(palette.charAt(0).toUpperCase() + palette.slice(1) + ' atmosphere selected');
    });
  });

  const sizeSlider = byId('particleSize');
  const sizeOutput = byId('particleSizeValue');
  if (sizeSlider) {
    const applySize = () => {
      const size = Number(sizeSlider.value);
      const applied = window.ParticleApp?.setParticleSize?.(size);
      if (applied !== false && sizeOutput) sizeOutput.textContent = size.toFixed(1);
    };
    sizeSlider.addEventListener('input', applySize);
    applySize();
  }

  // Collapse only the preview; camera processing continues in the background.
  const cameraCard = byId('cameraCard');
  const cameraToggle = byId('cameraToggleButton');
  if (cameraCard && cameraToggle) {
    cameraToggle.addEventListener('click', () => {
      const collapsed = cameraCard.classList.toggle('is-collapsed');
      cameraToggle.textContent = collapsed ? '＋' : '↗';
      cameraToggle.setAttribute('aria-label', collapsed ? 'Show camera preview' : 'Hide camera preview');
      cameraToggle.title = collapsed ? 'Show camera preview' : 'Hide camera preview';
      toast(collapsed ? 'Camera preview hidden · tracking remains active' : 'Camera preview shown');
    });
  }

  // Simulation transport controls
  const pauseButton = byId('pauseButton');
  if (pauseButton) {
    pauseButton.addEventListener('click', () => {
      const paused = window.ParticleApp?.togglePause?.();
      if (typeof paused !== 'boolean') return;
      pauseButton.setAttribute('aria-pressed', String(paused));
      const label = byId('pauseButtonText');
      const icon = pauseButton.querySelector('.button-icon');
      if (label) label.textContent = paused ? 'Resume' : 'Pause';
      if (icon) icon.textContent = paused ? '▶' : 'Ⅱ';
      setStatus(paused ? 'paused' : 'active', paused ? 'FIELD PAUSED' : 'SYSTEM READY');
      toast(paused ? 'Particle field paused' : 'Particle field resumed');
    });
  }

  const resetButton = byId('resetButton');
  if (resetButton) {
    resetButton.addEventListener('click', () => {
      const reset = window.ParticleApp?.reset?.();
      if (reset) toast('Particle field restored to its original shape');
    });
  }

  // Keyboard shortcuts: Space pauses, R resets, and H hides/shows the camera preview.
  window.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
    if (target && target.isContentEditable) return;

    if (event.code === 'Space') {
      event.preventDefault();
      pauseButton?.click();
    } else if (event.code === 'KeyR') {
      resetButton?.click();
    } else if (event.code === 'KeyH') {
      cameraToggle?.click();
    }
  });

  window.ParticleUI = { setStatus, setCameraStatus, setLoadingMessage, hideLoading, updateMetrics, toast };
  setStatus('loading', 'INITIALIZING');
  setCameraStatus('standby', 'Allow camera access to begin');
})();
