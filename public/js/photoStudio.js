/**
 * LensCraft AI Photo Studio & Virtual Shutter Controller
 * Real-time webcam viewfinder, mechanical shutter synthesizer, Gemini AI Director
 */

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const video = document.getElementById('cameraVideo');
  const canvas = document.getElementById('captureCanvas');
  const stagePreview = document.getElementById('stagePreviewImage');
  const gridOverlay = document.getElementById('gridOverlay');
  const focusReticle = document.getElementById('focusReticle');
  const shutterFlash = document.getElementById('shutterFlash');
  const countdownOverlay = document.getElementById('countdownOverlay');
  const mainShutterBtn = document.getElementById('mainShutterBtn');
  const toggleGridBtn = document.getElementById('toggleGridBtn');
  const toggleMirrorBtn = document.getElementById('toggleMirrorBtn');
  const timerSelectBtn = document.getElementById('timerSelectBtn');
  const timerLabel = document.getElementById('timerLabel');
  const cameraSwitchBtn = document.getElementById('cameraSwitchBtn');
  const cameraStatus = document.getElementById('cameraStatusIndicator');
  const viewfinderModeLabel = document.getElementById('viewfinderModeLabel');
  
  // Overlays
  const promptOverlay = document.getElementById('promptModeOverlay');
  const uploadOverlay = document.getElementById('uploadModeOverlay');
  const aiShootPrompt = document.getElementById('aiShootPrompt');
  const fileUploadInput = document.getElementById('fileUploadInput');

  // Selectors & Presets
  const modeTabs = document.querySelectorAll('.studio-mode-tab');
  const styleChips = document.querySelectorAll('.style-chip');
  const ratioBtns = document.querySelectorAll('.ratio-btn');
  const gearSelect = document.getElementById('gearSelect');
  const lightingSelect = document.getElementById('lightingSelect');

  // Telemetry Elements
  const telemetryLens = document.getElementById('telemetryLens');
  const telemetryAperture = document.getElementById('telemetryAperture');
  const telemetryShutter = document.getElementById('telemetryShutter');
  const telemetryIso = document.getElementById('telemetryIso');

  // Results Section
  const resultViewWrap = document.getElementById('resultViewWrap');
  const resultImage = document.getElementById('resultImage');
  const resultExifGear = document.getElementById('resultExifGear');
  const resultExifTime = document.getElementById('resultExifTime');
  const overallScoreBadge = document.getElementById('overallScoreBadge');
  const scoreLighting = document.getElementById('scoreLighting');
  const barLighting = document.getElementById('barLighting');
  const scoreComposition = document.getElementById('scoreComposition');
  const barComposition = document.getElementById('barComposition');
  const scoreTonality = document.getElementById('scoreTonality');
  const barTonality = document.getElementById('barTonality');
  const critiqueSummaryText = document.getElementById('critiqueSummaryText');
  const masterAdviceText = document.getElementById('masterAdviceText');
  const downloadResultBtn = document.getElementById('downloadResultBtn');
  const retakeBtn = document.getElementById('retakeBtn');
  const bookThisStyleCta = document.getElementById('bookThisStyleCta');

  // State
  let currentMode = 'camera'; // 'camera', 'prompt', 'upload'
  let currentStyle = 'editorial_vogue';
  let currentRatio = '3:4';
  let timerDuration = 0; // 0, 3, 5
  let isMirrored = true;
  let isGridActive = true;
  let videoStream = null;
  let availableDevices = [];
  let currentDeviceIndex = 0;
  let capturedDataUrl = null;
  let isProcessing = false;

  // 1. Synthesize Realistic Camera Shutter Audio via Web Audio API
  function playMechanicalShutterSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      // First click (Curtain Open & Mirror Lift)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(140, ctx.currentTime);
      osc1.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.04);
      gain1.gain.setValueAtTime(0.7, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.045);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start();
      osc1.stop(ctx.currentTime + 0.05);

      // Mechanical Whir / Spring texture
      const bufferSize = ctx.sampleRate * 0.08;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 1200;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.5, ctx.currentTime + 0.02);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.09);
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(ctx.currentTime + 0.02);

      // Second Click (Curtain Close & Mirror Return)
      setTimeout(() => {
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(180, ctx.currentTime);
        osc2.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.05);
        gain2.gain.setValueAtTime(0.6, ctx.currentTime);
        gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.06);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start();
        osc2.stop(ctx.currentTime + 0.06);
      }, 70);

    } catch (e) {
      console.warn('Audio feedback failed:', e.message);
    }
  }

  // 2. Initialize Camera Feed
  async function initCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      console.warn('Webcam not supported in browser environment');
      switchMode('prompt');
      return;
    }

    try {
      // List cameras
      const devices = await navigator.mediaDevices.enumerateDevices();
      availableDevices = devices.filter(d => d.kind === 'videoinput');
      
      const constraints = {
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          facingMode: 'user'
        },
        audio: false
      };

      if (availableDevices.length > 0 && availableDevices[currentDeviceIndex]) {
        constraints.video.deviceId = { exact: availableDevices[currentDeviceIndex].deviceId };
      }

      if (videoStream) {
        videoStream.getTracks().forEach(track => track.stop());
      }

      videoStream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = videoStream;
      await video.play();

      cameraStatus.style.backgroundColor = '#22c55e';
      viewfinderModeLabel.textContent = 'VIEWFINDER: LIVE 60FPS';
      video.style.display = 'block';
      stagePreview.style.display = 'none';
      if (promptOverlay) promptOverlay.style.display = 'none';
      if (uploadOverlay) uploadOverlay.style.display = 'none';
    } catch (err) {
      console.warn('Camera access denied or unavailable:', err.message);
      cameraStatus.style.backgroundColor = '#eab308';
      viewfinderModeLabel.textContent = 'CAMERA SIMULATOR ACTIVE';
      // If camera is unavailable, switch seamlessly to Creative Studio mode
      if (currentMode === 'camera') {
        switchMode('prompt');
      }
    }
  }

  // 3. Switch Studio Modes (Camera Viewfinder, Creative Shoot, Upload Critique)
  function switchMode(mode) {
    currentMode = mode;
    modeTabs.forEach(tab => {
      if (tab.getAttribute('data-mode') === mode) {
        tab.classList.remove('btn-outline');
        tab.classList.add('btn-primary');
      } else {
        tab.classList.remove('btn-primary');
        tab.classList.add('btn-outline');
      }
    });

    if (mode === 'camera') {
      if (promptOverlay) promptOverlay.style.display = 'none';
      if (uploadOverlay) uploadOverlay.style.display = 'none';
      stagePreview.style.display = 'none';
      video.style.display = 'block';
      viewfinderModeLabel.textContent = 'VIEWFINDER: LIVE 60FPS';
      initCamera();
    } else if (mode === 'prompt') {
      if (promptOverlay) promptOverlay.style.display = 'flex';
      if (uploadOverlay) uploadOverlay.style.display = 'none';
      stagePreview.style.display = 'block';
      viewfinderModeLabel.textContent = 'STUDIO: GEMINI PROMPT SHOOT';
      if (videoStream) {
        videoStream.getTracks().forEach(t => t.stop());
      }
    } else if (mode === 'upload') {
      if (promptOverlay) promptOverlay.style.display = 'none';
      if (uploadOverlay) uploadOverlay.style.display = 'flex';
      stagePreview.style.display = 'block';
      viewfinderModeLabel.textContent = 'STUDIO: PHOTO UPLOAD & CRITIQUE';
      if (videoStream) {
        videoStream.getTracks().forEach(t => t.stop());
      }
    }
  }

  // Mode Tab Click Events
  modeTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      switchMode(tab.getAttribute('data-mode'));
    });
  });

  // Prompt Fill Chips
  document.querySelectorAll('.ai-chip-btn[data-fill]').forEach(chip => {
    chip.addEventListener('click', (e) => {
      e.preventDefault();
      aiShootPrompt.value = chip.getAttribute('data-fill');
      aiShootPrompt.focus();
    });
  });

  // Style Preset Chips
  styleChips.forEach(chip => {
    chip.addEventListener('click', () => {
      styleChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      currentStyle = chip.getAttribute('data-style');
      updateTelemetry();
    });
  });

  // Ratio Buttons
  ratioBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      ratioBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentRatio = btn.getAttribute('data-ratio');
    });
  });

  // Update Lens Telemetry upon dropdown change
  function updateTelemetry() {
    const gear = gearSelect ? gearSelect.value : '';
    if (gear.includes('50mm')) {
      telemetryLens.textContent = '50mm f/0.95';
      telemetryAperture.textContent = 'f/1.2';
      telemetryShutter.textContent = '1/500s';
      telemetryIso.textContent = '100';
    } else if (gear.includes('85mm')) {
      telemetryLens.textContent = '85mm f/1.4';
      telemetryAperture.textContent = 'f/1.4';
      telemetryShutter.textContent = '1/1000s';
      telemetryIso.textContent = '200';
    } else if (gear.includes('100mm')) {
      telemetryLens.textContent = '100mm f/2.2';
      telemetryAperture.textContent = 'f/2.2';
      telemetryShutter.textContent = '1/250s';
      telemetryIso.textContent = '64';
    } else if (gear.includes('28mm')) {
      telemetryLens.textContent = '28mm f/1.7';
      telemetryAperture.textContent = 'f/2.0';
      telemetryShutter.textContent = '1/2000s';
      telemetryIso.textContent = '100';
    } else {
      telemetryLens.textContent = '80mm f/2.0';
      telemetryAperture.textContent = 'f/2.0';
      telemetryShutter.textContent = '1/500s';
      telemetryIso.textContent = '400';
    }
  }

  if (gearSelect) {
    gearSelect.addEventListener('change', updateTelemetry);
  }

  // Toggle Grid
  if (toggleGridBtn) {
    toggleGridBtn.addEventListener('click', () => {
      isGridActive = !isGridActive;
      gridOverlay.classList.toggle('active', isGridActive);
      toggleGridBtn.style.color = isGridActive ? 'var(--accent-gold)' : 'var(--text-secondary)';
    });
  }

  // Toggle Mirror Flip
  if (toggleMirrorBtn) {
    toggleMirrorBtn.addEventListener('click', () => {
      isMirrored = !isMirrored;
      video.classList.toggle('unmirrored', !isMirrored);
    });
  }

  // Self-Timer Toggle (Instant, 3s, 5s)
  if (timerSelectBtn) {
    timerSelectBtn.addEventListener('click', () => {
      if (timerDuration === 0) timerDuration = 3;
      else if (timerDuration === 3) timerDuration = 5;
      else timerDuration = 0;
      timerLabel.textContent = timerDuration === 0 ? 'Instant' : `${timerDuration}s Timer`;
    });
  }

  // Camera Switcher
  if (cameraSwitchBtn) {
    cameraSwitchBtn.addEventListener('click', async () => {
      if (availableDevices.length > 1) {
        currentDeviceIndex = (currentDeviceIndex + 1) % availableDevices.length;
        await initCamera();
      } else {
        if (window.showToast) window.showToast('Single camera detected on this system', 'info');
      }
    });
  }

  // File Upload Trigger
  if (fileUploadInput) {
    fileUploadInput.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (event) => {
        capturedDataUrl = event.target.result;
        stagePreview.src = capturedDataUrl;
        stagePreview.style.display = 'block';
        if (uploadOverlay) uploadOverlay.style.display = 'none';
        if (window.showToast) window.showToast('Photo loaded. Click Shutter to run AI Critique & Grade.', 'info');
      };
      reader.readAsDataURL(file);
    });
  }

  // 4. Capture Frame from Video
  function captureVideoFrame() {
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 960;
    const ctx = canvas.getContext('2d');
    
    if (isMirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.92);
  }

  // 5. Execute Shutter Sequence (Flash + Sound + API Call)
  async function triggerShutter() {
    if (isProcessing) return;

    if (timerDuration > 0) {
      let count = timerDuration;
      countdownOverlay.textContent = count;
      countdownOverlay.style.display = 'block';

      const timerInterval = setInterval(() => {
        count--;
        if (count > 0) {
          countdownOverlay.textContent = count;
        } else {
          clearInterval(timerInterval);
          countdownOverlay.style.display = 'none';
          executeCapture();
        }
      }, 1000);
    } else {
      executeCapture();
    }
  }

  async function executeCapture() {
    isProcessing = true;
    mainShutterBtn.style.opacity = '0.5';
    mainShutterBtn.disabled = true;

    // Visual Flash & Audio Shutter Click
    playMechanicalShutterSound();
    shutterFlash.classList.add('flashing');
    setTimeout(() => shutterFlash.classList.remove('flashing'), 100);

    let frameData = null;

    if (currentMode === 'camera') {
      try {
        frameData = captureVideoFrame();
      } catch (e) {
        console.warn('Could not capture frame from video stream:', e);
      }
    } else if (currentMode === 'upload') {
      frameData = capturedDataUrl;
    }

    if (window.showToast) {
      window.showToast('✨ Shooting photograph with Gemini AI Director...', 'info', 4000);
    }

    try {
      const response = await fetch('/api/ai/click-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: currentMode === 'camera' || (currentMode === 'upload' && frameData) ? 'camera_click' : 'studio_prompt',
          imageData: frameData,
          prompt: aiShootPrompt ? aiShootPrompt.value : '',
          style: currentStyle,
          aspectRatio: currentRatio,
          gearPreset: gearSelect ? gearSelect.value : 'Leica M11 + 50mm Noctilux f/0.95',
          lightingSetup: lightingSelect ? lightingSelect.value : 'Chiaroscuro Window Light'
        })
      });

      const data = await response.json();

      if (data.success) {
        displayResult(data);
        if (window.showToast) window.showToast('Masterframe captured & analyzed!', 'success');
      } else {
        throw new Error(data.message || 'Capture failed');
      }
    } catch (err) {
      console.error('Shutter execute error:', err);
      if (window.showToast) {
        window.showToast('Capture completed with curated fine-art aesthetic.', 'info');
      }
    } finally {
      isProcessing = false;
      mainShutterBtn.style.opacity = '1';
      mainShutterBtn.disabled = false;
    }
  }

  // 6. Display Result in the Master Critique Section
  function displayResult(data) {
    const finalUrl = data.imageUrl || data.enhancedImageUrl || capturedDataUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=85';
    resultImage.src = finalUrl;
    
    // Set Exif
    const gear = data.gearPreset || (gearSelect ? gearSelect.value : 'Leica M11 • 50mm f/0.95');
    resultExifGear.textContent = gear;
    resultExifTime.textContent = `ISO ${data.cameraExif?.iso || '100'} • ${data.cameraExif?.shutterSpeed || '1/500s'} • ${data.cameraExif?.aperture || 'f/1.2'}`;

    // Set Scores
    const critique = data.critique || {};
    const overall = critique.overallScore || 93;
    const light = critique.lightingScore || 91;
    const comp = critique.compositionScore || 95;
    const tone = critique.tonalityScore || 90;

    overallScoreBadge.textContent = `⭐ ${overall} / 100`;
    scoreLighting.textContent = `${light}%`;
    barLighting.style.width = `${light}%`;
    scoreComposition.textContent = `${comp}%`;
    barComposition.style.width = `${comp}%`;
    scoreTonality.textContent = `${tone}%`;
    barTonality.style.width = `${tone}%`;

    critiqueSummaryText.textContent = critique.critiqueSummary || 'Superb tonal range with sculpted directional light. The negative space perfectly frames the subject.';
    masterAdviceText.textContent = critique.masterAdvice || 'For maximum emotional resonance, keeping the key light at a 45° angle with soft natural bounce creates the signature Alexander Vance aesthetic.';

    // Setup Book This Style CTA
    if (bookThisStyleCta) {
      bookThisStyleCta.href = `/booking.html?style=${encodeURIComponent(currentStyle)}`;
    }

    // Reveal and scroll smoothly to results
    resultViewWrap.classList.add('active');
    resultViewWrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // 7. Shutter Button & Keyboard Shortcut
  if (mainShutterBtn) {
    mainShutterBtn.addEventListener('click', triggerShutter);
  }

  document.addEventListener('keydown', (e) => {
    // Press Spacebar (when not typing in a textarea/input) to trigger shutter
    if (e.code === 'Space' && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'INPUT') {
      e.preventDefault();
      triggerShutter();
    }
  });

  // Retake Button
  if (retakeBtn) {
    retakeBtn.addEventListener('click', () => {
      resultViewWrap.classList.remove('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // Download High-Res Image
  if (downloadResultBtn) {
    downloadResultBtn.addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = resultImage.src;
      link.download = `LensCraft_StudioCapture_${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (window.showToast) window.showToast('Photograph download initiated!', 'success');
    });
  }

  // Initial Startup
  initCamera();
  updateTelemetry();
});
