import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '12mb' }));

// Runtime directories for Admin Password Hash (.data) & Uploaded Boutique Photos (public/uploads)
const DATA_DIR = path.resolve(__dirname, '.data');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const UPLOADS_DIR = path.resolve(__dirname, 'public', 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const ADMIN_TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const ALLOWED_UPLOAD_FOLDERS = new Set(['products', 'categories', 'offers', 'banners', 'general']);

interface StoredAdminCredential {
  salt: string;
  hash: string;
  updatedAt: string;
}

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PANEL_PASSWORD || '').trim();
}

function readStoredAdminCredential(): StoredAdminCredential | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredAdminCredential(password: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const record: StoredAdminCredential = {
    salt,
    hash: derived,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record, null, 2), { mode: 0o600 });
}

function verifyPasswordAgainstActiveCredential(candidate: string): boolean {
  const envPass = getEnvAdminPassword();
  if (envPass) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPass).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const stored = readStoredAdminCredential();
  if (!stored) return false;
  const derived = crypto.scryptSync(candidate, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signAdminSessionToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const payloadObj = {
    role: 'boutique_admin',
    exp: expiresAt,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function verifyAdminSessionToken(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return false;
    const [payloadB64, sig] = parts;
    if (!payloadB64 || !sig) return false;
    const expectedSig = crypto
      .createHmac('sha256', ADMIN_SESSION_SECRET)
      .update(payloadB64)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    if (decoded.role !== 'boutique_admin') return false;
    if (typeof decoded.exp !== 'number' || decoded.exp < Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

function requireAdminSession(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Admin authentication required.' });
  }
  const token = authHeader.slice(7).trim();
  if (!verifyAdminSessionToken(token)) {
    return res.status(401).json({ error: 'Admin session expired or invalid. Please log in again.' });
  }
  return next();
}

function detectImageExtension(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, brand: 'NAHID FASHION DESIGNER' });
});

// Admin Auth Status (never returns secrets)
app.get('/api/admin/auth/status', (_req, res) => {
  const envSet = Boolean(getEnvAdminPassword());
  const claimed = Boolean(readStoredAdminCredential());
  return res.json({
    configured: envSet || claimed,
    managedByEnv: envSet,
  });
});

// One-time Admin Password Setup (locks itself atomically once claimed or when env secret is set)
app.post('/api/admin/auth/setup', (req, res) => {
  if (getEnvAdminPassword() || readStoredAdminCredential()) {
    return res.status(409).json({
      error: 'Admin password is already configured. Please enter your password to unlock.',
    });
  }
  const body = req.body as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({
      error: 'Password must be between 8 and 128 characters long.',
    });
  }
  writeStoredAdminCredential(password);
  const session = signAdminSessionToken();
  return res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
  });
});

// Verify Admin Panel Password & Issue Bearer Session Token
app.post('/api/admin/auth/verify', (req, res) => {
  const envSet = Boolean(getEnvAdminPassword());
  const claimed = Boolean(readStoredAdminCredential());
  if (!envSet && !claimed) {
    return res.status(400).json({ error: 'Admin password is not configured yet.' });
  }

  const clientKey = req.ip || 'unknown';
  const now = Date.now();
  const attempt = loginAttempts.get(clientKey);
  if (attempt && attempt.resetAt > now && attempt.count >= 12) {
    return res.status(429).json({
      error: 'Too many failed password attempts. Please wait a few minutes and try again.',
    });
  }

  const body = req.body as { password?: unknown };
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password || !verifyPasswordAgainstActiveCredential(password)) {
    const nextCount = attempt && attempt.resetAt > now ? attempt.count + 1 : 1;
    loginAttempts.set(clientKey, { count: nextCount, resetAt: now + 15 * 60 * 1000 });
    return res.status(401).json({ error: 'Incorrect admin password. Please try again.' });
  }

  loginAttempts.delete(clientKey);
  const session = signAdminSessionToken();
  return res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
  });
});

// Change Admin Panel Password (requires active Admin Bearer token)
app.post('/api/admin/auth/change-password', requireAdminSession, (req, res) => {
  if (getEnvAdminPassword()) {
    return res.status(400).json({
      error:
        'Admin password is managed by the ADMIN_PANEL_PASSWORD environment secret. Update it in Settings -> Secrets.',
    });
  }
  const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (!currentPassword || !verifyPasswordAgainstActiveCredential(currentPassword)) {
    return res.status(401).json({ error: 'Current admin password is incorrect.' });
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    return res.status(400).json({
      error: 'New password must be between 8 and 128 characters long.',
    });
  }

  writeStoredAdminCredential(newPassword);
  const session = signAdminSessionToken();
  return res.json({
    ok: true,
    token: session.token,
    expiresAt: session.expiresAt,
  });
});

// Verify active Bearer session on demand
app.get('/api/admin/auth/session', requireAdminSession, (_req, res) => {
  res.json({ ok: true });
});

// Admin Photo Upload (PNG / JPEG / WEBP -> stored safely in /public/uploads and served at /uploads/...)
app.post('/api/admin/upload', requireAdminSession, (req, res) => {
  try {
    const body = req.body as {
      filename?: unknown;
      dataBase64?: unknown;
      folder?: unknown;
    };

    const rawBase64 = typeof body.dataBase64 === 'string' ? body.dataBase64 : '';
    const base64Data = rawBase64.includes(',') ? rawBase64.split(',').pop() || '' : rawBase64;
    if (!base64Data) {
      return res.status(400).json({ error: 'No image data received.' });
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image size must be under 8 MB.' });
    }

    const ext = detectImageExtension(buffer);
    if (!ext) {
      return res.status(400).json({
        error: 'Unsupported image format. Please upload a PNG, JPG, or WEBP photo.',
      });
    }

    const rawFolder = typeof body.folder === 'string' ? body.folder.trim().toLowerCase() : 'general';
    const folder = ALLOWED_UPLOAD_FOLDERS.has(rawFolder) ? rawFolder : 'general';
    const rawName = typeof body.filename === 'string' ? body.filename : 'boutique';
    const baseName = path
      .basename(rawName, path.extname(rawName))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'photo';

    const finalName = `${folder}-${baseName}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
    const destPath = path.resolve(UPLOADS_DIR, finalName);
    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination.' });
    }

    fs.writeFileSync(destPath, buffer);
    return res.json({
      ok: true,
      url: `/uploads/${finalName}`,
      filename: finalName,
      size: buffer.length,
    });
  } catch {
    return res.status(500).json({ error: 'Unable to save uploaded photo.' });
  }
});

// List Uploaded Admin Media Photos
app.get('/api/admin/media', requireAdminSession, (_req, res) => {
  try {
    const entries = fs.readdirSync(UPLOADS_DIR, { withFileTypes: true });
    const files = entries
      .filter((entry) => entry.isFile() && /\.(png|jpg|jpeg|webp)$/i.test(entry.name))
      .map((entry) => {
        const full = path.join(UPLOADS_DIR, entry.name);
        const stat = fs.statSync(full);
        return {
          filename: entry.name,
          url: `/uploads/${entry.name}`,
          size: stat.size,
          uploadedAt: stat.mtime.toISOString(),
        };
      })
      .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    return res.json({ files });
  } catch {
    return res.json({ files: [] });
  }
});

// Delete an Uploaded Admin Photo
app.delete('/api/admin/media/:filename', requireAdminSession, (req, res) => {
  const rawFilename = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9._-]+$/.test(rawFilename)) {
    return res.status(400).json({ error: 'Invalid filename.' });
  }
  const targetPath = path.resolve(UPLOADS_DIR, rawFilename);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    return res.status(400).json({ error: 'Invalid path.' });
  }
  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
  return res.json({ ok: true });
});

// SEO: robots.txt
app.get('/robots.txt', (req, res) => {
  const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${baseUrl}/sitemap.xml\n`
  );
});

// SEO: sitemap.xml
app.get('/sitemap.xml', (req, res) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const routes = [
    '/',
    '/collections',
    '/collections/bridal-lehengas',
    '/collections/designer-sarees',
    '/collections/banarasi-sarees',
    '/collections/raw-silk-sherwanis',
    '/collections/party-wear',
    '/collections/traditional-wear',
    '/collections/womens-designer-wear',
    '/collections/mens-designer-wear',
    '/collections/custom-tailoring',
    '/collections/new-arrivals',
    '/offers',
    '/track-order',
    '/about',
    '/contact',
    '/privacy-policy',
    '/terms',
    '/shipping-policy',
    '/return-policy',
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <changefreq>${route === '/' || route === '/offers' ? 'daily' : 'weekly'}</changefreq>
    <priority>${route === '/' ? '1.0' : route === '/offers' || route === '/collections' ? '0.9' : '0.7'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
  res.type('application/xml');
  res.send(xml);
});

// Payment Gateway Config (never exposes secrets)
app.get('/api/payments/config', (_req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  res.json({
    codEnabled: true,
    razorpayEnabled: Boolean(keyId && keySecret),
    razorpayKeyId: keyId && keySecret ? keyId : null,
  });
});

// Server-side Order Validation & Pricing Verification
interface OrderLineInput {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  size: string;
  color: string;
}

app.post('/api/orders/validate', (req, res) => {
  try {
    const body = req.body as {
      items?: OrderLineInput[];
      deliveryFee?: number;
      freeDeliveryThreshold?: number;
      coupon?: {
        code?: string;
        discountType?: 'percentage' | 'fixed';
        discountValue?: number;
        minOrderAmount?: number;
        isActive?: boolean;
        endDate?: string;
      } | null;
      customer?: {
        customerName?: string;
        mobile?: string;
        whatsapp?: string;
        addressLine?: string;
        townOrVillage?: string;
        district?: string;
        state?: string;
        pinCode?: string;
      };
    };

    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0 || items.length > 50) {
      return res.status(400).json({ error: 'Cart must contain between 1 and 50 items.' });
    }

    let subtotal = 0;
    for (const item of items) {
      if (
        !item ||
        typeof item.productId !== 'string' ||
        typeof item.unitPrice !== 'number' ||
        typeof item.quantity !== 'number' ||
        item.unitPrice < 0 ||
        item.quantity < 1 ||
        item.quantity > 50
      ) {
        return res.status(400).json({ error: 'Invalid cart item payload.' });
      }
      subtotal += Math.round(item.unitPrice) * Math.round(item.quantity);
    }

    const customer = body.customer || {};
    const mobileDigits = String(customer.mobile || '').replace(/\D/g, '');
    const whatsappDigits = String(customer.whatsapp || '').replace(/\D/g, '');
    const pinDigits = String(customer.pinCode || '').replace(/\D/g, '');

    if (!customer.customerName || String(customer.customerName).trim().length < 2) {
      return res.status(400).json({ error: 'Please provide your full name.' });
    }
    if (mobileDigits.length < 10 || mobileDigits.length > 15) {
      return res.status(400).json({ error: 'Please provide a valid 10-digit mobile number.' });
    }
    if (whatsappDigits.length < 10 || whatsappDigits.length > 15) {
      return res.status(400).json({ error: 'Please provide a valid WhatsApp number.' });
    }
    if (!customer.addressLine || String(customer.addressLine).trim().length < 3) {
      return res.status(400).json({ error: 'Please provide your house number and street address.' });
    }
    if (!customer.townOrVillage || !customer.district || !customer.state) {
      return res.status(400).json({ error: 'Please complete village/town, district, and state.' });
    }
    if (pinDigits.length !== 6) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit PIN code.' });
    }

    let discountAmount = 0;
    let appliedCoupon = '';
    if (body.coupon && body.coupon.code && body.coupon.isActive) {
      const endMs = body.coupon.endDate ? Date.parse(body.coupon.endDate) : Number.POSITIVE_INFINITY;
      const minAmount = Number(body.coupon.minOrderAmount || 0);
      if (endMs >= Date.now() && subtotal >= minAmount) {
        appliedCoupon = String(body.coupon.code).trim().toUpperCase();
        if (body.coupon.discountType === 'percentage') {
          discountAmount = Math.round((subtotal * Number(body.coupon.discountValue || 0)) / 100);
        } else {
          discountAmount = Math.round(Number(body.coupon.discountValue || 0));
        }
        discountAmount = Math.min(discountAmount, subtotal);
      }
    }

    const baseFee = Math.max(0, Number(body.deliveryFee ?? 150));
    const freeThreshold = Math.max(0, Number(body.freeDeliveryThreshold ?? 4999));
    const netAfterDiscount = Math.max(0, subtotal - discountAmount);
    const deliveryFee = netAfterDiscount >= freeThreshold ? 0 : baseFee;
    const totalAmount = netAfterDiscount + deliveryFee;

    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const orderNumber = `NFD-${ymd}-${suffix}`;
    const last10Mobile = mobileDigits.slice(-10);
    const trackingKey = `${orderNumber}-${last10Mobile}`;

    return res.json({
      orderNumber,
      trackingKey,
      subtotal,
      discountAmount,
      deliveryFee,
      totalAmount,
      appliedCoupon,
    });
  } catch {
    return res.status(500).json({ error: 'Unable to validate order at this time.' });
  }
});

// Create Real Razorpay Order (requires RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET)
app.post('/api/payments/razorpay/order', async (req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';

  if (!keyId || !keySecret) {
    return res.status(503).json({
      error:
        'Online payment gateway is not configured yet. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment secrets, or use Cash on Delivery.',
    });
  }

  try {
    const { amountInr, receipt } = req.body as { amountInr?: number; receipt?: string };
    const amountPaise = Math.round(Number(amountInr) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise < 100) {
      return res.status(400).json({ error: 'Invalid payment amount.' });
    }

    const credentials = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: String(receipt || `nfd_${Date.now()}`).slice(0, 40),
      }),
    });

    const data = (await response.json()) as { id?: string; error?: { description?: string } };
    if (!response.ok || !data.id) {
      return res.status(502).json({
        error: data.error?.description || 'Failed to initiate payment order with Razorpay.',
      });
    }

    return res.json(data);
  } catch {
    return res.status(500).json({ error: 'Payment gateway communication error.' });
  }
});

// Verify Real Razorpay Payment Signature (cryptographic HMAC-SHA256)
app.post('/api/payments/razorpay/verify', (req, res) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keySecret) {
    return res.status(503).json({ error: 'Payment gateway secret is not configured.' });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
  };

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ error: 'Missing payment verification parameters.' });
  }

  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');

  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
  }

  return res.json({
    verified: true,
    paymentReference: razorpay_payment_id,
  });
});

// Contact form handler
app.post('/api/contact', (req, res) => {
  const { name, phone, email, subject, message } = req.body as {
    name?: string;
    phone?: string;
    email?: string;
    subject?: string;
    message?: string;
  };

  if (!name || name.trim().length < 2) {
    return res.status(400).json({ error: 'Please enter your name.' });
  }
  const phoneDigits = String(phone || '').replace(/\D/g, '');
  if (phoneDigits.length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile or WhatsApp number.' });
  }
  if (!message || message.trim().length < 5) {
    return res.status(400).json({ error: 'Please enter your inquiry message.' });
  }

  const inquiryId = `INQ-${Date.now().toString(36).toUpperCase()}`;
  return res.json({
    ok: true,
    inquiryId,
    message: 'Your inquiry has been received by Nahid Fashion Designer. For urgent bridal or tailoring inquiries, you may also connect via WhatsApp.',
    whatsappFallback: `https://wa.me/917500491429?text=${encodeURIComponent(
      `Hello Nahid Fashion Designer, Inquiry Ref: ${inquiryId}\nName: ${name.trim()}\nPhone: ${phone?.trim()}\nSubject: ${subject?.trim() || 'Boutique Inquiry'}\nMessage: ${message.trim()}${email ? `\nEmail: ${email.trim()}` : ''}`
    )}`,
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NAHID FASHION DESIGNER server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
