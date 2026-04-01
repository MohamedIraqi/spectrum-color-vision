// ─── Plate Data ────────────────────────────────────────────────────────────

const plateNumbers = [
  12, 8, 6, 5, 74, 2, 97, 45, 16, 73,
  29, 42, 35, 96, 52, 14, 27, 83, 61, 9,
   3, 58, 41, 19, 7, 88, 91, 55, 33, 48,
  64, 76, 21, 54, 38
];

const palettes = {
  baseline: { fg: [230, 80,  50], bg: [120, 150,  60] },
  deutan:   { fg: [120, 180,  80], bg: [220,  80,  50] },
  protan:   { fg: [220,  50,  80], bg: [ 80, 180, 120] },
  tritan:   { fg: [220, 180,  50], bg: [ 80, 120, 180] }
};

// Monitor-setup grayscale tests (run before colour test)
const setupTests = [
  {
    title: 'Black Level Test',
    subtitle: 'Checking your brightness setting',
    desc: 'Look carefully at the dark circle. Can you clearly see the number hidden inside?',
    hint: 'Increase your monitor\'s Brightness until the number becomes clearly visible against the dark background.',
    // Dark fg on near-black bg — visible with correct brightness
    plate: { number: 5, fg: [72, 72, 72], bg: [14, 14, 14], lowJitter: true }
  },
  {
    title: 'White Clip Test',
    subtitle: 'Checking your contrast setting',
    desc: 'Look at the bright circle. Can you see the number clearly? (It is a medium-grey number on a light-grey background.)',
    hint: 'Reduce your monitor\'s Contrast setting. On most monitors find the Contrast slider and bring it down 10–20 steps until the grey number separates from the bright background.',
    // Medium-grey fg on near-white bg — clearly distinguishable with normal contrast
    plate: { number: 8, fg: [155, 155, 155], bg: [220, 220, 220], lowJitter: true }
  },
  {
    title: 'Mid-Range Contrast Test',
    subtitle: 'Checking your overall contrast range',
    desc: 'Can you see the number in this mid-grey pattern? Both the number and background should look clearly distinct.',
    hint: 'Adjust your Contrast so that mid-grey shades are clearly distinguishable. The number uses darker dots; the background uses lighter dots.',
    // Light fg on dark bg — should be very clear with correct gamma/contrast
    plate: { number: 6, fg: [195, 195, 195], bg: [75, 75, 75], lowJitter: true }
  }
];

function regeneratePlates() {
  return plateNumbers.map((num, i) => {
    let type = 'baseline';
    if (i > 0) {
      const mod = i % 3;
      if (mod === 1) type = 'deutan';
      if (mod === 2) type = 'protan';
      if (mod === 0) type = 'tritan';
    }
    const base = palettes[type];
    return {
      number: num, type,
      fg: base.fg.map(c => Math.min(255, Math.max(0, c + (Math.random() * 30 - 15)))),
      bg: base.bg.map(c => Math.min(255, Math.max(0, c + (Math.random() * 30 - 15))))
    };
  });
}

// ─── State ─────────────────────────────────────────────────────────────────

let isInfiniteMode = false;

const state = {
  currentPhase: 'welcome',
  setupStep: 0,
  currentTestPlate: 0,
  skipsRemaining: 3,
  testScores: [],
  diagnosis: null,
  plates: regeneratePlates(),
  calibPlates: [],
  currentCalibIndex: 0
};

// ─── DOM ───────────────────────────────────────────────────────────────────

const screens = {
  welcome:     document.getElementById('welcome-screen'),
  setup:       document.getElementById('setup-screen'),
  test:        document.getElementById('test-screen'),
  result:      document.getElementById('result-screen'),
  calibration: document.getElementById('calibration-screen'),
  success:     document.getElementById('success-screen')
};

// Ring constants
const RING_R = 150;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_R; // ≈ 942

// ─── Helpers ───────────────────────────────────────────────────────────────

function switchScreen(id) {
  Object.values(screens).forEach(s => {
    s.classList.remove('active');
    s.classList.add('hidden');
  });
  screens[id].classList.remove('hidden');
  screens[id].classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ─── Plate Generation Engine ───────────────────────────────────────────────

function generatePlate(canvasId, plateData, size = 300) {
  const lowJitter = plateData.lowJitter === true;

  return new Promise(resolve => {
    requestAnimationFrame(() => {
      const canvas = document.getElementById(canvasId);
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, size, size);

      // Build text mask on offscreen canvas
      const off = document.createElement('canvas');
      off.width = size; off.height = size;
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.fillStyle = 'black';
      octx.fillRect(0, 0, size, size);
      octx.fillStyle = 'white';
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = `bold ${size * 0.55}px Arial`;
      octx.fillText(plateData.number.toString(), size / 2, size / 2 + size * 0.05);
      const imgData = octx.getImageData(0, 0, size, size).data;

      const spacing = size * 0.035;
      const minR = size * 0.012;
      const maxR = size * 0.025;

      // Colour-plate jitter: ±40% lum, ±10 noise — for vibrant separation
      // Low-jitter (grayscale setup plates): ±5% lum, ±3 noise — preserves subtle differences
      const lumRange  = lowJitter ? 0.10 : 0.60;
      const noiseAmp  = lowJitter ? 3    : 10;
      const lumBase   = lowJitter ? 0.95 : 0.70;

      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
      ctx.clip();

      for (let x = 0; x < size; x += spacing) {
        for (let y = 0; y < size; y += spacing) {
          const staggerX = ((Math.floor(y / spacing) % 2) === 0) ? spacing / 2 : 0;
          const jX = x + staggerX + (Math.random() - 0.5) * spacing * 0.4;
          const jY = y              + (Math.random() - 0.5) * spacing * 0.4;

          if (Math.hypot(jX - size / 2, jY - size / 2) + maxR > size / 2 - 2) continue;

          const px  = Math.floor(Math.max(0, Math.min(size - 1, jX)));
          const py  = Math.floor(Math.max(0, Math.min(size - 1, jY)));
          const idx = (py * size + px) * 4;
          const isFg = imgData[idx] > 128;

          const base = isFg ? plateData.fg : plateData.bg;
          const lum  = lumBase + Math.random() * lumRange;
          const nr = (n) => Math.floor(Math.min(255, Math.max(0, n * lum + (Math.random() * noiseAmp * 2 - noiseAmp))));

          const r = minR + Math.random() * (maxR - minR);
          ctx.beginPath();
          ctx.arc(jX, jY, r, 0, Math.PI * 2);
          ctx.fillStyle = `rgb(${nr(base[0])},${nr(base[1])},${nr(base[2])})`;
          ctx.fill();
        }
      }

      ctx.restore();
      resolve();
    });
  });
}

// ─── Monitor Setup Phase ───────────────────────────────────────────────────

async function loadSetupPlate() {
  switchScreen('setup');
  const test = setupTests[state.setupStep];

  document.getElementById('setup-step-num').textContent = state.setupStep + 1;
  document.getElementById('setup-title').textContent    = test.title;
  document.getElementById('setup-subtitle').textContent = test.subtitle;
  document.getElementById('setup-desc').textContent     = test.desc;
  document.getElementById('setup-hint-box').classList.add('hidden');

  document.getElementById('setup-loader').classList.remove('hidden');
  await generatePlate('setup-canvas', test.plate, 300);
  document.getElementById('setup-loader').classList.add('hidden');
}

document.getElementById('btn-setup-yes').addEventListener('click', () => {
  state.setupStep++;
  if (state.setupStep >= setupTests.length) {
    // All setup done → start colour test
    startColourTest();
  } else {
    loadSetupPlate();
  }
});

document.getElementById('btn-setup-no').addEventListener('click', () => {
  const hintBox  = document.getElementById('setup-hint-box');
  const hintText = document.getElementById('setup-hint-text');
  hintText.textContent = setupTests[state.setupStep].hint;
  hintBox.classList.remove('hidden');
});

// ─── Colour Test Phase ─────────────────────────────────────────────────────

function startColourTest() {
  state.currentTestPlate = 0;
  state.skipsRemaining   = 3;
  state.testScores       = [];
  state.plates           = regeneratePlates();
  document.getElementById('skip-count').textContent = state.skipsRemaining;
  loadTestPlate();
}

async function loadTestPlate() {
  switchScreen('test');
  document.getElementById('test-input').value = '';
  document.getElementById('test-input').focus();

  const total   = state.plates.length;
  const current = state.currentTestPlate + 1;
  const pct     = (state.currentTestPlate / total) * 100;

  // Flat progress bar
  document.getElementById('test-progress').style.width = `${pct}%`;
  // SVG ring
  const ring = document.getElementById('progress-ring');
  ring.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - pct / 100)}`;
  // Counter
  document.getElementById('plate-counter').textContent = `Plate ${current} of ${total}`;
  // Skip button state
  const skipBtn = document.getElementById('btn-skip');
  skipBtn.disabled = state.skipsRemaining <= 0;
  skipBtn.classList.toggle('skip-btn--exhausted', state.skipsRemaining <= 0);

  document.getElementById('test-loader').classList.remove('hidden');
  await generatePlate('test-canvas', state.plates[state.currentTestPlate], 300);
  document.getElementById('test-loader').classList.add('hidden');
}

document.getElementById('test-form').addEventListener('submit', e => {
  e.preventDefault();
  const raw = document.getElementById('test-input').value.trim();
  if (raw === '') return;

  const val = parseInt(raw, 10);
  state.testScores.push(val === state.plates[state.currentTestPlate].number);

  state.currentTestPlate++;
  state.currentTestPlate >= state.plates.length ? calculateResults() : loadTestPlate();
});

document.getElementById('btn-skip').addEventListener('click', () => {
  if (state.skipsRemaining <= 0) return;
  state.skipsRemaining--;
  state.testScores.push(false); // skipped = failed
  document.getElementById('skip-count').textContent = state.skipsRemaining;

  state.currentTestPlate++;
  state.currentTestPlate >= state.plates.length ? calculateResults() : loadTestPlate();
});

// ─── Diagnosis & Severity ──────────────────────────────────────────────────

function severityLabel(missed, total) {
  if (missed === 0)             return { label: 'Normal',   emoji: '🟢', cls: 'sev-ok'  };
  if (missed / total < 0.3)    return { label: 'Mild',     emoji: '🟡', cls: 'sev-mild'};
  if (missed / total < 0.65)   return { label: 'Moderate', emoji: '🟠', cls: 'sev-mod' };
  return                               { label: 'Severe',   emoji: '🔴', cls: 'sev-bad' };
}

function buildSeverityTable() {
  const totals = { deutan: 0, protan: 0, tritan: 0, baseline: 0 };
  const missed = { deutan: 0, protan: 0, tritan: 0, baseline: 0 };

  state.plates.forEach((p, i) => {
    totals[p.type]++;
    if (!state.testScores[i]) missed[p.type]++;
  });

  const rows = [
    ['Red (Protan)',    missed.protan,  totals.protan],
    ['Green (Deutan)',  missed.deutan,  totals.deutan],
    ['Blue (Tritan)',   missed.tritan,  totals.tritan],
    ['Baseline',        missed.baseline, totals.baseline]
  ];

  const rowHTML = rows.map(([name, m, t]) => {
    const sev = severityLabel(m, t);
    return `<tr>
      <td>${name}</td>
      <td>${m} / ${t}</td>
      <td class="sev-cell ${sev.cls}">${sev.emoji} ${sev.label}</td>
    </tr>`;
  }).join('');

  document.getElementById('severity-table').innerHTML = `
    <table>
      <thead><tr><th>Category</th><th>Missed</th><th>Severity</th></tr></thead>
      <tbody>${rowHTML}</tbody>
    </table>`;
}

function calculateResults() {
  let deutanScore = 0, protanScore = 0, tritanScore = 0;
  const baselineFailed = !state.testScores[0];

  state.plates.forEach((p, i) => {
    if (!state.testScores[i]) {
      if (p.type === 'deutan') deutanScore++;
      if (p.type === 'protan') protanScore++;
      if (p.type === 'tritan') tritanScore++;
    }
  });

  const total = deutanScore + protanScore + tritanScore;

  if (total === 0 && !baselineFailed) {
    state.diagnosis = {
      title: 'Normal Color Vision',
      desc: 'You identified every plate perfectly. You have full-spectrum color perception.',
      needsCalibration: false
    };
  } else if (tritanScore > 0 && tritanScore >= deutanScore && tritanScore >= protanScore) {
    state.diagnosis = {
      title: 'Tritanopia (Blue-Yellow Deficiency)',
      desc: 'Your results indicate difficulty distinguishing blue and yellow tones — a rarer form of color blindness.',
      needsCalibration: true,
      calibPlate: state.plates.find(p => p.type === 'tritan'),
      errorHint: 'Not quite. Increase your monitor\'s Blue channel further until the number appears.',
      instructions: [
        'Open your monitor\'s OSD menu.',
        'Navigate to Color settings and increase the Blue channel gain.',
        'On Windows: Settings → Accessibility → Color filters → Blue-yellow (tritanopia).'
      ]
    };
  } else if (deutanScore > 0 && deutanScore >= protanScore) {
    state.diagnosis = {
      title: 'Deuteranomaly / Deuteranopia',
      desc: 'Your results strongly indicate a green-channel weakness — the most common form of color blindness.',
      needsCalibration: true,
      calibPlate: state.plates.find(p => p.type === 'deutan'),
      errorHint: 'Not quite. Increase your monitor\'s Green channel or Red-Green balance further.',
      instructions: [
        'Open your monitor\'s OSD (On-Screen Display) menu.',
        'Navigate to Color / RGB settings.',
        'Increase the Green channel slightly to compensate.',
        'On Windows: Settings → Accessibility → Color filters → Red-green (Deuteranopia).'
      ]
    };
  } else if (protanScore > 0) {
    state.diagnosis = {
      title: 'Protanomaly / Protanopia',
      desc: 'Your results indicate a red-channel weakness. Reds may appear darker or brownish.',
      needsCalibration: true,
      calibPlate: state.plates.find(p => p.type === 'protan'),
      errorHint: 'Not quite. Increase your monitor\'s Red channel or overall Saturation.',
      instructions: [
        'Open your monitor\'s OSD (On-Screen Display) menu.',
        'Navigate to Color / RGB settings.',
        'Increase the Red channel or Overall Saturation.',
        'On Windows: Settings → Accessibility → Color filters → Red-green (Protanopia).'
      ]
    };
  } else {
    state.diagnosis = {
      title: 'Atypical Vision Difficulty',
      desc: 'You missed the baseline pattern — let\'s increase overall contrast first.',
      needsCalibration: true,
      calibPlate: state.plates[0],
      errorHint: 'Not quite. Try boosting your monitor\'s Contrast and Brightness significantly.',
      instructions: [
        'Significantly increase your monitor Brightness and Contrast.',
        'Ensure Night Light / Blue-light filters are not heavily active.'
      ]
    };
  }

  // Render
  document.getElementById('diagnosis-title').textContent = state.diagnosis.title;
  document.getElementById('diagnosis-desc').textContent  = state.diagnosis.desc;
  buildSeverityTable();

  const calBtn = document.getElementById('btn-calibrate');
  const infBtn = document.getElementById('btn-infinite');

  if (state.diagnosis.needsCalibration) {
    calBtn.textContent = 'Begin Calibration';
    calBtn.onclick = () => { isInfiniteMode = false; startCalibration(); };
    infBtn.classList.remove('hidden');
    infBtn.onclick = () => { isInfiniteMode = true; startCalibration(); };
  } else {
    calBtn.textContent = 'Take Test Again';
    calBtn.onclick = () => document.getElementById('btn-start').click();
    infBtn.classList.add('hidden');
  }

  switchScreen('result');
}

// ─── Calibration Phase ─────────────────────────────────────────────────────

function generateRandomPlate() {
  const num  = Math.floor(Math.random() * 89) + 10;
  const type = ['deutan', 'protan', 'tritan', 'baseline'][Math.floor(Math.random() * 4)];
  const base = palettes[type];
  return {
    number: num, type,
    fg: base.fg.map(c => Math.min(255, Math.max(0, c + (Math.random() * 40 - 20)))),
    bg: base.bg.map(c => Math.min(255, Math.max(0, c + (Math.random() * 40 - 20))))
  };
}

async function startCalibration() {
  switchScreen('calibration');
  document.getElementById('calib-error').classList.add('hidden');
  document.getElementById('btn-stop-infinite').classList.toggle('hidden', !isInfiniteMode);

  document.getElementById('calib-steps').innerHTML =
    state.diagnosis.instructions.map(s => `<li>${s}</li>`).join('');

  if (isInfiniteMode) {
    state.calibPlates = [generateRandomPlate()];
  } else {
    const primary = state.diagnosis.calibPlate.type;
    const others  = state.plates.filter(p => p !== state.diagnosis.calibPlate);
    others.sort((a, b) => (a.type === primary ? -1 : b.type === primary ? 1 : 0));
    state.calibPlates = [state.diagnosis.calibPlate, ...others];
  }

  state.currentCalibIndex = 0;
  await loadCalibrationPlate();
}

async function loadCalibrationPlate() {
  document.getElementById('calib-input').value = '';
  document.getElementById('calib-input').focus();
  document.getElementById('calib-error').classList.add('hidden');

  const plate = state.calibPlates[state.currentCalibIndex];
  const total = isInfiniteMode ? '∞' : state.calibPlates.length;
  document.getElementById('calib-instruction').textContent =
    `Step ${state.currentCalibIndex + 1} of ${total}: Adjust your settings until this pattern is clear. Confirm nothing else breaks!`;

  document.getElementById('calib-loader').classList.remove('hidden');
  await generatePlate('calibration-canvas',
    { number: plate.number, fg: plate.fg.map(c => Math.round(c * 0.9)), bg: plate.bg, type: plate.type },
    400);
  document.getElementById('calib-loader').classList.add('hidden');
}

document.getElementById('calib-form').addEventListener('submit', e => {
  e.preventDefault();
  const raw = document.getElementById('calib-input').value.trim();
  if (raw === '') return;

  const val          = parseInt(raw, 10);
  const currentPlate = state.calibPlates[state.currentCalibIndex];

  if (val === currentPlate.number) {
    state.currentCalibIndex++;
    if (isInfiniteMode) {
      state.calibPlates.push(generateRandomPlate());
      loadCalibrationPlate();
    } else if (state.currentCalibIndex >= state.calibPlates.length) {
      switchScreen('success');
    } else {
      loadCalibrationPlate();
    }
  } else {
    const errEl = document.getElementById('calib-error');
    const hints = {
      deutan:   'Not quite. Try increasing the Green channel further.',
      protan:   'Not quite. Try increasing the Red channel or Saturation.',
      tritan:   'Not quite. Try increasing the Blue channel further.',
      baseline: 'Not quite. Check your overall Brightness and Contrast.'
    };
    errEl.textContent = hints[currentPlate.type] || state.diagnosis.errorHint;
    errEl.classList.remove('hidden');
  }
});

document.getElementById('btn-stop-infinite').addEventListener('click', () => {
  isInfiniteMode = false;
  switchScreen('success');
});

// ─── Export Report ─────────────────────────────────────────────────────────

function exportReport() {
  if (!state.diagnosis) return;

  const totals = { deutan: 0, protan: 0, tritan: 0, baseline: 0 };
  const missed = { deutan: 0, protan: 0, tritan: 0, baseline: 0 };
  state.plates.forEach((p, i) => {
    totals[p.type]++;
    if (!state.testScores[i]) missed[p.type]++;
  });

  const sev = (m, t) => {
    if (m === 0) return 'Normal';
    if (m / t < 0.3) return 'Mild';
    if (m / t < 0.65) return 'Moderate';
    return 'Severe';
  };

  const lines = [
    '╔══════════════════════════════════════════╗',
    '║   SPECTRUM — COLOR VISION REPORT         ║',
    '╚══════════════════════════════════════════╝',
    '',
    `Generated : ${new Date().toLocaleString()}`,
    `Diagnosis : ${state.diagnosis.title}`,
    '',
    state.diagnosis.desc,
    '',
    '── SEVERITY BREAKDOWN ───────────────────────',
    `Red (Protan)   : ${missed.protan}/${totals.protan}   → ${sev(missed.protan, totals.protan)}`,
    `Green (Deutan) : ${missed.deutan}/${totals.deutan}   → ${sev(missed.deutan, totals.deutan)}`,
    `Blue (Tritan)  : ${missed.tritan}/${totals.tritan}   → ${sev(missed.tritan, totals.tritan)}`,
    `Baseline       : ${missed.baseline}/${totals.baseline} → ${sev(missed.baseline, totals.baseline)}`,
    '',
    '── PLATE-BY-PLATE RESULTS ───────────────────',
    ...state.plates.map((p, i) =>
      `Plate ${String(i + 1).padStart(2, '0')} [${p.type.padEnd(8)}] : ${state.testScores[i] ? 'PASS ✓' : 'FAIL ✗'}`
    ),
    '',
    '─────────────────────────────────────────────',
    'Generated by Spectrum Color Vision Calibrator'
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), { href: url, download: 'spectrum-report.txt' });
  a.click();
  URL.revokeObjectURL(url);
}

document.getElementById('btn-export').addEventListener('click', exportReport);
document.getElementById('btn-export-success').addEventListener('click', exportReport);

// ─── Welcome / Restart ─────────────────────────────────────────────────────

document.getElementById('btn-start').addEventListener('click', () => {
  state.setupStep = 0;
  loadSetupPlate();
});

document.getElementById('btn-restart').addEventListener('click', () => {
  document.getElementById('btn-start').click();
});

// ─── Keyboard Shortcuts ────────────────────────────────────────────────────

document.addEventListener('keydown', e => {
  const testActive  = screens.test.classList.contains('active');
  const calibActive = screens.calibration.classList.contains('active');

  if (!testActive && !calibActive) return;

  const input = document.getElementById(testActive ? 'test-input' : 'calib-input');

  // S key = skip (test phase only)
  if (testActive && e.key.toLowerCase() === 's' && document.activeElement !== input) {
    document.getElementById('btn-skip').click();
    return;
  }

  // Digit keys and backspace auto-focus the input
  if ((e.key >= '0' && e.key <= '9') && document.activeElement !== input) {
    input.focus();
  }
});
