/**
 * The Knowsoft Engineer – lightweight Express server
 * - Guest progress (no password)
 * - Paystack credit purchases
 * - Static hosting of the game
 * Compatible with Railway + the same env vars used by 7K Kids
 */

require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// ---------- Config from Railway / env ----------
const config = {
  appPublicUrl: process.env.APP_PUBLIC_URL || process.env.APP_BASE_URL || `http://localhost:${PORT}`,
  paystackSecret: process.env.PAYSTACK_SECRET_KEY || '',
  paystackPublic: process.env.PAYSTACK_PUBLIC_KEY || '',
  paystackWebhookSecret: process.env.PAYSTACK_WEBHOOK_SECRET || '',
  paystackCurrency: process.env.PAYSTACK_CURRENCY || 'NGN',
  premiumAmountSubunit: parseInt(process.env.PREMIUM_AMOUNT_SUBUNIT || '50000', 10), // ₦500 default pack
  corsOrigin: process.env.CORS_ORIGIN || '*',
  nodeEnv: process.env.NODE_ENV || 'development'
};

// Simple file-based guest store (replace with Postgres later if desired)
const DATA_DIR = path.join(__dirname, '..', 'data');
const PROGRESS_FILE = path.join(DATA_DIR, 'progress.json');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadStore() {
  try {
    if (fs.existsSync(PROGRESS_FILE)) {
      return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8'));
    }
  } catch (e) {}
  return { guests: {} };
}
function saveStore(store) {
  fs.writeFileSync(PROGRESS_FILE, JSON.stringify(store, null, 2));
}

let store = loadStore();

// ---------- Middleware ----------
app.use(helmet({
  contentSecurityPolicy: false // Three.js + CDNs need flexibility
}));
app.use(cors({ origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',') }));
app.use(express.json({ limit: '1mb' }));

// Static game files
app.use(express.static(path.join(__dirname, '..', 'public')));

// ---------- Helpers ----------
function getOrCreateGuest(guestId) {
  if (!guestId || !store.guests[guestId]) {
    guestId = guestId || uuidv4();
    store.guests[guestId] = {
      id: guestId,
      cash: 0,
      credits: 0,
      stars: { 1: 0, 2: 0, 3: 0 },
      unlocked: { 1: true, 2: false, 3: false },
      lastLevel: 1,
      totalSold: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    saveStore(store);
  }
  return store.guests[guestId];
}

// ---------- API Routes ----------

// Health
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'knowsoft-engineer', env: config.nodeEnv });
});

// Public config (safe keys only)
app.get('/api/config', (_req, res) => {
  res.json({
    paystackPublicKey: config.paystackPublic,
    currency: config.paystackCurrency,
    creditPackAmount: config.premiumAmountSubunit,
    appPublicUrl: config.appPublicUrl
  });
});

// Load / create guest progress
app.post('/api/progress/load', (req, res) => {
  const { guestId } = req.body || {};
  const guest = getOrCreateGuest(guestId);
  res.json({ guestId: guest.id, progress: guest });
});

// Save progress (no password)
app.post('/api/progress/save', (req, res) => {
  const { guestId, progress } = req.body || {};
  if (!guestId || !store.guests[guestId]) {
    return res.status(400).json({ error: 'Invalid guest' });
  }
  const g = store.guests[guestId];
  if (progress) {
    if (typeof progress.cash === 'number') g.cash = progress.cash;
    if (typeof progress.credits === 'number') g.credits = progress.credits;
    if (progress.stars) g.stars = { ...g.stars, ...progress.stars };
    if (progress.unlocked) g.unlocked = { ...g.unlocked, ...progress.unlocked };
    if (progress.lastLevel) g.lastLevel = progress.lastLevel;
    if (typeof progress.totalSold === 'number') g.totalSold = progress.totalSold;
  }
  g.updatedAt = new Date().toISOString();
  saveStore(store);
  res.json({ ok: true, progress: g });
});

// ---------- Paystack: Initialize payment for credits ----------
app.post('/api/paystack/initialize', async (req, res) => {
  try {
    const { guestId, email, amount } = req.body || {};
    if (!guestId || !store.guests[guestId]) {
      return res.status(400).json({ error: 'Guest required' });
    }
    if (!config.paystackSecret) {
      return res.status(503).json({ error: 'Paystack not configured on server' });
    }

    const payAmount = amount || config.premiumAmountSubunit; // in kobo/subunit
    const reference = `KE-${guestId.slice(0, 8)}-${Date.now()}`;

    const body = {
      email: email || `guest-${guestId.slice(0, 8)}@knowsoft.org.uk`,
      amount: payAmount,
      currency: config.paystackCurrency,
      reference,
      callback_url: `${config.appPublicUrl}/?payment=success&ref=${reference}`,
      metadata: {
        guestId,
        purpose: 'credits',
        custom_fields: [
          { display_name: 'Game', variable_name: 'game', value: 'Knowsoft Engineer' }
        ]
      }
    };

    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.paystackSecret}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (!data.status) {
      return res.status(400).json({ error: data.message || 'Paystack init failed' });
    }

    // Remember pending reference
    store.guests[guestId].pendingRef = reference;
    saveStore(store);

    res.json({
      authorization_url: data.data.authorization_url,
      access_code: data.data.access_code,
      reference
    });
  } catch (err) {
    console.error('Paystack init error', err);
    res.status(500).json({ error: 'Payment initialization failed' });
  }
});

// Verify payment (client can call after redirect)
app.get('/api/paystack/verify/:reference', async (req, res) => {
  try {
    const { reference } = req.params;
    if (!config.paystackSecret) {
      return res.status(503).json({ error: 'Paystack not configured' });
    }

    const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
      headers: { Authorization: `Bearer ${config.paystackSecret}` }
    });
    const data = await response.json();

    if (data.status && data.data.status === 'success') {
      const guestId = data.data.metadata?.guestId;
      if (guestId && store.guests[guestId]) {
        // Credit pack: give generous in-game credits + some cash
        const creditsToAdd = 500;
        const cashBonus = 2000;
        store.guests[guestId].credits = (store.guests[guestId].credits || 0) + creditsToAdd;
        store.guests[guestId].cash = (store.guests[guestId].cash || 0) + cashBonus;
        store.guests[guestId].pendingRef = null;
        store.guests[guestId].updatedAt = new Date().toISOString();
        saveStore(store);

        return res.json({
          ok: true,
          creditsAdded: creditsToAdd,
          cashBonus,
          progress: store.guests[guestId]
        });
      }
    }
    res.status(400).json({ error: 'Verification failed or not successful' });
  } catch (err) {
    console.error('Verify error', err);
    res.status(500).json({ error: 'Verification error' });
  }
});

// Webhook (Paystack will POST here)
app.post('/api/paystack/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  // In production verify signature with PAYSTACK_WEBHOOK_SECRET
  // For now we acknowledge and rely on client verify + metadata
  res.sendStatus(200);
});

// Fallback – serve index
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Knowsoft Engineer running on port ${PORT}`);
  console.log(`Public URL: ${config.appPublicUrl}`);
  console.log(`Paystack configured: ${!!config.paystackSecret}`);
});
