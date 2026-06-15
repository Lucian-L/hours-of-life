// ═══════════════════════════════════════════════════════════════
// CONFIG — single source of truth for all defaults and presets.
// Every key is user-overridable via the popup and persisted to
// chrome.storage.sync. Edit here to change built-in behaviour.
// ═══════════════════════════════════════════════════════════════
const CONFIG = {
  region: 'AU',             // 'AU' | 'CN'
  hourlyWageAfterTax: 25,   // AUD/hr default; CN default is 30 CNY/hr
  displayUnit: 'hours_of_life',
  enabled: true,

  // TODO (v2): per-site enable/disable map { 'amazon.com': false, ... }

  UNIT_PRESETS: {
    hours_of_life: {
      label: 'hours of life',
      emoji: '⏱️',
      price: null,    // computed dynamically from hourlyWageAfterTax
      currency: null
    },
    flat_white: {
      label: 'flat white',
      emoji: '☕',
      price: 5,
      currency: 'AUD'
    },
    schooner: {
      label: 'schooner',
      emoji: '🍺',
      price: 9,
      currency: 'AUD'
    },
    boba: {
      label: '奶茶',
      emoji: '🧋',
      price: 18,
      currency: 'CNY'
    },
    takeout: {
      label: '一顿外卖',
      emoji: '🥡',
      price: 25,
      currency: 'CNY'
    },
    custom: {
      label: 'custom item',
      emoji: '🛍️',
      price: 10,
      currency: 'AUD'
    }
  }
};

// ═══════════════════════════════════════════════════════════════
// PRICE DETECTION
// Covers: A$1,299 · AU$18 · AUD 25.00 · ¥18 · ￥1,299 · RMB 25
//         CNY 10 · $1,299.00 · 25元 · 18块
// ═══════════════════════════════════════════════════════════════
const PRICE_RE = /(?:(A\$|AU\$|AUD|¥|￥|RMB\s*|CNY\s*|\$)\s*([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)\s*(元|块))/g;

// Elements whose subtrees we never scan
const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'INPUT', 'TEXTAREA', 'SELECT', 'BUTTON',
  'CODE', 'PRE', 'NOSCRIPT', 'HEAD', 'META', 'LINK', 'CANVAS', 'SVG'
]);

const BADGE_CLASS = 'hol-badge';

// ═══════════════════════════════════════════════════════════════
// RUNTIME CONFIG  (merged from storage + hardcoded presets)
// ═══════════════════════════════════════════════════════════════
let cfg = buildConfig({});

function buildConfig(stored) {
  return {
    region:              stored.region              ?? CONFIG.region,
    hourlyWageAfterTax:  stored.hourlyWageAfterTax  ?? CONFIG.hourlyWageAfterTax,
    displayUnit:         stored.displayUnit         ?? CONFIG.displayUnit,
    enabled:             stored.enabled             ?? CONFIG.enabled,
    UNIT_PRESETS: {
      ...CONFIG.UNIT_PRESETS,
      custom: stored.customUnit ?? CONFIG.UNIT_PRESETS.custom
    }
  };
}

// ═══════════════════════════════════════════════════════════════
// CALCULATION HELPERS
// ═══════════════════════════════════════════════════════════════
function smartRound(n) {
  return n < 10 ? Math.round(n * 10) / 10 : Math.round(n);
}

function currencySymbol(region) {
  return region === 'CN' ? '¥' : 'A$';
}

function fmtAmount(amount, region) {
  // TODO (v2): FX conversion hook — convert detected currency to user's region
  // currency before dividing. For now assume page matches region.
  const sym = currencySymbol(region);
  return `${sym}${amount.toLocaleString()}`;
}

function computeValue(amount, config) {
  const unit = config.displayUnit;
  const sym  = currencySymbol(config.region);
  const wage = config.hourlyWageAfterTax;

  if (unit === 'hours_of_life') {
    const hours = amount / wage;

    if (hours < 1) {
      const mins = Math.max(1, Math.round(hours * 60));
      return {
        display:  `≈ ${mins}min`,
        tooltip:  `${fmtAmount(amount, config.region)} ≈ ${mins} min at ${sym}${wage}/hr after tax`
      };
    }
    if (hours < 8) {
      const h = smartRound(hours);
      return {
        display:  `≈ ${h}h of life`,
        tooltip:  `${fmtAmount(amount, config.region)} ≈ ${h} hours at ${sym}${wage}/hr after tax`
      };
    }
    if (hours < 40) {
      const h = smartRound(hours);
      const d = smartRound(hours / 8);
      return {
        display:  `≈ ${d}d of life`,
        tooltip:  `${fmtAmount(amount, config.region)} ≈ ${h} hours ≈ ${d} working days at ${sym}${wage}/hr after tax`
      };
    }
    const h = smartRound(hours);
    const w = smartRound(hours / 40);
    return {
      display:  `≈ ${w}w of life`,
      tooltip:  `${fmtAmount(amount, config.region)} ≈ ${h} hours ≈ ${w} working weeks at ${sym}${wage}/hr after tax`
    };
  }

  const preset = config.UNIT_PRESETS[unit];
  if (!preset || preset.price == null) return null;

  const count     = amount / preset.price;
  const unitSym   = preset.currency === 'CNY' ? '¥' : 'A$';
  return {
    display:  `≈ ${smartRound(count)} ${preset.emoji} ${preset.label}`,
    tooltip:  `${fmtAmount(amount, config.region)} ≈ ${smartRound(count)} × ${preset.emoji} ${preset.label} (${unitSym}${preset.price} each)`
  };
}

// ═══════════════════════════════════════════════════════════════
// DOM HELPERS
// ═══════════════════════════════════════════════════════════════
function isSkippedElement(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return false;
  if (SKIP_TAGS.has(node.tagName)) return true;
  if (node.isContentEditable) return true;
  if (node.classList.contains(BADGE_CLASS)) return true;
  return false;
}

function createBadge(result) {
  const badge = document.createElement('span');
  badge.className = BADGE_CLASS;
  badge.setAttribute('aria-label', result.tooltip);

  const text = document.createTextNode(result.display);
  badge.appendChild(text);

  const tip = document.createElement('span');
  tip.className = 'hol-tooltip';
  tip.textContent = result.tooltip;
  badge.appendChild(tip);

  return badge;
}

// WeakSet of text nodes we created as the "raw price" fragment after splitting.
// Prevents the MutationObserver from re-processing our own injected text.
const processedTextNodes = new WeakSet();

function processTextNode(textNode) {
  const text = textNode.nodeValue;
  if (!text || !text.trim()) return;

  const parent = textNode.parentNode;
  if (!parent) return;

  PRICE_RE.lastIndex = 0;
  const matches = [...text.matchAll(PRICE_RE)];
  if (matches.length === 0) return;

  const fragment  = document.createDocumentFragment();
  let   lastIndex = 0;
  let   inserted  = 0;

  for (const match of matches) {
    const rawAmt = (match[2] || match[3] || '').replace(/,/g, '');
    const amount  = parseFloat(rawAmt);
    if (isNaN(amount) || amount <= 0) continue;

    // Text before this match
    if (match.index > lastIndex) {
      fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }

    // The raw price text (kept verbatim so the page reads naturally)
    const priceNode = document.createTextNode(match[0]);
    processedTextNodes.add(priceNode);
    fragment.appendChild(priceNode);

    // Badge
    const result = computeValue(amount, cfg);
    if (result) {
      fragment.appendChild(createBadge(result));
      inserted++;
    }

    lastIndex = match.index + match[0].length;
  }

  if (inserted === 0) return; // Nothing worth injecting

  // Remaining text after last match
  if (lastIndex < text.length) {
    fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
  }

  parent.replaceChild(fragment, textNode);
}

function walkAndBadge(root) {
  if (!cfg.enabled) return;
  if (isSkippedElement(root)) return;

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          if (isSkippedElement(node)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_SKIP; // descend but don't return element
        }
        // Text node
        if (processedTextNodes.has(node)) return NodeFilter.FILTER_REJECT;
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  // Collect first, then mutate — avoids walker corruption mid-walk
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  for (const tn of textNodes) {
    // Double-check the node is still in the DOM and hasn't been processed
    if (!processedTextNodes.has(tn) && tn.parentNode) {
      processTextNode(tn);
    }
  }
}

// ═══════════════════════════════════════════════════════════════
// LIVE UPDATE — recompute existing badge text without re-scanning
// Called when settings change, so we don't need to re-walk the DOM
// ═══════════════════════════════════════════════════════════════
function refreshBadges() {
  document.querySelectorAll(`.${BADGE_CLASS}`).forEach(badge => {
    const prev = badge.previousSibling;
    if (!prev || prev.nodeType !== Node.TEXT_NODE) return;

    PRICE_RE.lastIndex = 0;
    const matches = [...prev.nodeValue.matchAll(PRICE_RE)];
    if (!matches.length) return;

    const rawAmt = (matches[0][2] || matches[0][3] || '').replace(/,/g, '');
    const amount  = parseFloat(rawAmt);
    if (isNaN(amount) || amount <= 0) return;

    const result = computeValue(amount, cfg);
    if (!result) return;

    // First child is the display text node; second child is the tooltip span
    const firstChild = badge.firstChild;
    if (firstChild && firstChild.nodeType === Node.TEXT_NODE) {
      firstChild.nodeValue = result.display;
    }
    const tip = badge.querySelector('.hol-tooltip');
    if (tip) tip.textContent = result.tooltip;
    badge.setAttribute('aria-label', result.tooltip);
  });
}

function setBadgesVisible(visible) {
  document.querySelectorAll(`.${BADGE_CLASS}`).forEach(el => {
    el.style.display = visible ? '' : 'none';
  });
}

// ═══════════════════════════════════════════════════════════════
// MUTATION OBSERVER — handle dynamic content (SPAs, lazy loads)
// ═══════════════════════════════════════════════════════════════
let debounceTimer = null;
const pendingRoots = [];

function scheduleWalk(root) {
  pendingRoots.push(root);
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const roots = pendingRoots.splice(0);
    for (const r of roots) {
      if (document.contains(r)) walkAndBadge(r);
    }
  }, 250);
}

function isOurNode(node) {
  if (node.nodeType === Node.ELEMENT_NODE) {
    if (node.classList.contains(BADGE_CLASS)) return true;
    if (node.closest && node.closest(`.${BADGE_CLASS}`)) return true;
  }
  if (node.nodeType === Node.TEXT_NODE) {
    if (processedTextNodes.has(node)) return true;
    if (node.parentElement && node.parentElement.classList.contains(BADGE_CLASS)) return true;
  }
  return false;
}

const observer = new MutationObserver(mutations => {
  if (!cfg.enabled) return;
  for (const m of mutations) {
    for (const node of m.addedNodes) {
      if (isOurNode(node)) continue;
      if (node.nodeType === Node.ELEMENT_NODE) {
        scheduleWalk(node);
      } else if (node.nodeType === Node.TEXT_NODE && node.parentElement) {
        scheduleWalk(node.parentElement);
      }
    }
  }
});

// ═══════════════════════════════════════════════════════════════
// STORAGE — load settings then wire up live updates
// ═══════════════════════════════════════════════════════════════
chrome.storage.sync.get(
  {
    region:             CONFIG.region,
    hourlyWageAfterTax: CONFIG.hourlyWageAfterTax,
    displayUnit:        CONFIG.displayUnit,
    enabled:            CONFIG.enabled,
    customUnit:         CONFIG.UNIT_PRESETS.custom
  },
  stored => {
    cfg = buildConfig(stored);
    walkAndBadge(document.body);
    observer.observe(document.body, { childList: true, subtree: true });
  }
);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;

  let enabledChanged = false;

  if ('region'             in changes) cfg.region             = changes.region.newValue;
  if ('hourlyWageAfterTax' in changes) cfg.hourlyWageAfterTax = changes.hourlyWageAfterTax.newValue;
  if ('displayUnit'        in changes) cfg.displayUnit        = changes.displayUnit.newValue;
  if ('customUnit'         in changes) cfg.UNIT_PRESETS.custom = changes.customUnit.newValue;

  if ('enabled' in changes) {
    cfg.enabled    = changes.enabled.newValue;
    enabledChanged = true;
  }

  if (enabledChanged) {
    setBadgesVisible(cfg.enabled);
    if (cfg.enabled) {
      // Scan for any content added while we were disabled
      scheduleWalk(document.body);
    }
  } else {
    refreshBadges();
  }
});
