// ─── Mirrors CONFIG from content.js (source of truth is content.js) ──────────
const UNIT_PRESETS = {
  hours_of_life: { label: 'hours of life', emoji: '⏱️',  price: null, currency: null },
  flat_white:    { label: 'flat white',    emoji: '☕',   price: 5,    currency: 'AUD' },
  schooner:      { label: 'schooner',      emoji: '🍺',   price: 9,    currency: 'AUD' },
  boba:          { label: '奶茶',           emoji: '🧋',   price: 18,   currency: 'CNY' },
  takeout:       { label: '一顿外卖',        emoji: '🥡',   price: 25,   currency: 'CNY' },
  custom:        { label: 'custom item',   emoji: '🛍️',  price: 10,   currency: 'AUD' }
};

const REGION_DEFAULTS = {
  AU: { wage: 25, currency: 'AUD', sym: 'A$' },
  CN: { wage: 30, currency: 'CNY', sym: '¥'  }
};

const STORAGE_DEFAULTS = {
  region:             'AU',
  hourlyWageAfterTax: 25,
  displayUnit:        'hours_of_life',
  enabled:            true,
  customUnit: { label: 'custom item', emoji: '🛍️', price: 10, currency: 'AUD' }
};

// ─── State ────────────────────────────────────────────────────────────────────
let state = { ...STORAGE_DEFAULTS };

// ─── DOM refs ─────────────────────────────────────────────────────────────────
const $enabled      = document.getElementById('enabled');
const $regionSeg    = document.getElementById('regionSeg');
const $wage         = document.getElementById('wage');
const $wageSym      = document.getElementById('wageSym');
const $unitGrid     = document.getElementById('unitGrid');
const $customFields = document.getElementById('customFields');
const $customEmoji  = document.getElementById('customEmoji');
const $customLabel  = document.getElementById('customLabel');
const $customPrice  = document.getElementById('customPrice');
const $customSym    = document.getElementById('customSym');
const $sampleBadge  = document.getElementById('sampleBadge');
const $sampleTooltip = document.getElementById('sampleTooltip');
const $saveStatus   = document.getElementById('saveStatus');

// ─── Calculation (mirrors content.js logic) ───────────────────────────────────
function smartRound(n) {
  return n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
}

function computePreview(amount, s) {
  const unit = s.displayUnit;
  const sym  = REGION_DEFAULTS[s.region].sym;
  const wage = s.hourlyWageAfterTax;

  if (unit === 'hours_of_life') {
    const hours = amount / wage;
    if (hours < 1) {
      const mins = Math.max(1, Math.round(hours * 60));
      return {
        display: `≈ ${mins}min`,
        tip:     `${sym}${amount.toLocaleString()} ≈ ${mins} min at ${sym}${wage}/hr after tax`
      };
    }
    if (hours < 8) {
      const h = smartRound(hours);
      return {
        display: `≈ ${h}h of life`,
        tip:     `${sym}${amount.toLocaleString()} ≈ ${h} hours at ${sym}${wage}/hr after tax`
      };
    }
    if (hours < 40) {
      const h = smartRound(hours), d = smartRound(hours / 8);
      return {
        display: `≈ ${d}d of life`,
        tip:     `${sym}${amount.toLocaleString()} ≈ ${h} hours ≈ ${d} working days at ${sym}${wage}/hr after tax`
      };
    }
    const h = smartRound(hours), w = smartRound(hours / 40);
    return {
      display: `≈ ${w}w of life`,
      tip:     `${sym}${amount.toLocaleString()} ≈ ${h} hours ≈ ${w} working weeks at ${sym}${wage}/hr after tax`
    };
  }

  const preset = unit === 'custom'
    ? s.customUnit
    : UNIT_PRESETS[unit];

  if (!preset || !preset.price) return { display: '—', tip: '' };

  const count = amount / preset.price;
  const uSym  = (preset.currency || 'AUD') === 'CNY' ? '¥' : 'A$';
  return {
    display: `≈ ${smartRound(count)} ${preset.emoji} ${preset.label}`,
    tip:     `${sym}${amount.toLocaleString()} ≈ ${smartRound(count)} × ${preset.emoji} ${preset.label} (${uSym}${preset.price} each)`
  };
}

// ─── Render helpers ──────────────────────────────────────────────────────────

function buildUnitGrid() {
  $unitGrid.innerHTML = '';
  const entries = Object.entries(UNIT_PRESETS);
  for (const [key, preset] of entries) {
    const btn = document.createElement('button');
    btn.className = 'unit-btn' + (state.displayUnit === key ? ' active' : '');
    btn.dataset.unit = key;

    const emoji = document.createElement('span');
    emoji.className = 'u-emoji';
    emoji.textContent = (key === 'custom' && state.customUnit)
      ? (state.customUnit.emoji || preset.emoji)
      : preset.emoji;

    const label = document.createElement('span');
    label.className = 'u-label';
    label.textContent = (key === 'custom' && state.customUnit)
      ? (state.customUnit.label || preset.label)
      : preset.label;

    btn.appendChild(emoji);
    btn.appendChild(label);
    btn.addEventListener('click', () => selectUnit(key));
    $unitGrid.appendChild(btn);
  }
}

function selectUnit(key) {
  state.displayUnit = key;
  $unitGrid.querySelectorAll('.unit-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.unit === key);
  });
  $customFields.classList.toggle('visible', key === 'custom');
  updateSample();
  save();
}

function setRegion(region) {
  state.region = region;
  const def = REGION_DEFAULTS[region];

  $regionSeg.querySelectorAll('.seg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.region === region);
  });

  $wageSym.textContent   = def.sym;
  $customSym.textContent = def.sym;

  // Swap to sensible wage default when region switches
  state.hourlyWageAfterTax = def.wage;
  $wage.value = def.wage;

  updateSample();
  save();
}

function updateSample() {
  const preview = computePreview(1299, {
    region:             state.region,
    hourlyWageAfterTax: state.hourlyWageAfterTax,
    displayUnit:        state.displayUnit,
    customUnit:         state.customUnit
  });
  $sampleBadge.textContent  = preview.display;
  $sampleTooltip.textContent = preview.tip;
}

function syncToDOM() {
  const def = REGION_DEFAULTS[state.region] || REGION_DEFAULTS.AU;

  $enabled.checked = state.enabled;

  $regionSeg.querySelectorAll('.seg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.region === state.region);
  });

  $wageSym.textContent   = def.sym;
  $customSym.textContent = def.sym;
  $wage.value = state.hourlyWageAfterTax;

  if (state.customUnit) {
    $customEmoji.value = state.customUnit.emoji  || '';
    $customLabel.value = state.customUnit.label  || '';
    $customPrice.value = state.customUnit.price  || 10;
  }

  buildUnitGrid();
  $customFields.classList.toggle('visible', state.displayUnit === 'custom');
  updateSample();
}

// ─── Persistence ──────────────────────────────────────────────────────────────

let saveTimer = null;

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const payload = {
      region:             state.region,
      hourlyWageAfterTax: state.hourlyWageAfterTax,
      displayUnit:        state.displayUnit,
      enabled:            state.enabled,
      customUnit:         state.customUnit
    };
    chrome.storage.sync.set(payload, () => {
      flashSaved();
    });
  }, 120);
}

function flashSaved() {
  $saveStatus.textContent = '✓ Saved';
  $saveStatus.classList.add('visible');
  clearTimeout(flashSaved._t);
  flashSaved._t = setTimeout(() => $saveStatus.classList.remove('visible'), 1400);
}

// ─── Event wiring ─────────────────────────────────────────────────────────────

$enabled.addEventListener('change', () => {
  state.enabled = $enabled.checked;
  save();
});

$regionSeg.addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (btn) setRegion(btn.dataset.region);
});

$wage.addEventListener('input', () => {
  const v = parseFloat($wage.value);
  if (!isNaN(v) && v > 0) {
    state.hourlyWageAfterTax = v;
    updateSample();
    save();
  }
});

function updateCustomUnit() {
  state.customUnit = {
    label:    $customLabel.value.trim() || 'custom item',
    emoji:    $customEmoji.value.trim() || '🛍️',
    price:    parseFloat($customPrice.value) || 10,
    currency: REGION_DEFAULTS[state.region].currency
  };
  // Update the label in the grid button
  const btn = $unitGrid.querySelector('[data-unit="custom"]');
  if (btn) {
    btn.querySelector('.u-emoji').textContent = state.customUnit.emoji;
    btn.querySelector('.u-label').textContent = state.customUnit.label;
  }
  updateSample();
  save();
}

$customEmoji.addEventListener('input', updateCustomUnit);
$customLabel.addEventListener('input', updateCustomUnit);
$customPrice.addEventListener('input', updateCustomUnit);

// ─── Boot ─────────────────────────────────────────────────────────────────────

chrome.storage.sync.get(STORAGE_DEFAULTS, stored => {
  state = { ...STORAGE_DEFAULTS, ...stored };
  syncToDOM();
});
