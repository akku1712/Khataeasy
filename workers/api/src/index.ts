import { WorkerEnv, SessionClaims } from './types';
import {
  buildCorsHeaders,
  constantTimeEqual,
  enforceRateLimit,
  hashPassword,
  issueSessionToken,
  randomToken,
  sha256Hex,
  verifyPassword,
  verifySessionToken,
} from './security';

const DAY_MS = 24 * 60 * 60 * 1000;

function json(data: unknown, status: number, corsHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function getClientIp(request: Request): string {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
}

function validateStrongPassword(pwd: string): string | null {
  if (!pwd || pwd.length < 8) return 'Password must be at least 8 characters long.';
  return null;
}

function validateOwnerPassword(pwd: string): string | null {
  if (!pwd || pwd.length < 12) return 'Owner password must be at least 12 characters long.';
  if (!/[A-Z]/.test(pwd)) return 'Include at least 1 uppercase letter.';
  if (!/[a-z]/.test(pwd)) return 'Include at least 1 lowercase letter.';
  if (!/[0-9]/.test(pwd)) return 'Include at least 1 digit.';
  if (!/[^A-Za-z0-9]/.test(pwd)) return 'Include at least 1 special character.';
  return null;
}

async function sendTransactionalEmail(
  env: WorkerEnv,
  to: string,
  subject: string,
  html: string
): Promise<boolean> {
  if (!env.RESEND_API_KEY) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM || 'KhataEasy <no-reply@bsmofficial.in>',
        to: [to],
        subject,
        html,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function authenticateSession(
  request: Request,
  env: WorkerEnv,
  expectedType: 'user' | 'owner'
): Promise<SessionClaims | null> {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const rawToken = authHeader.slice(7).trim();
  const claims = await verifySessionToken(rawToken, env);
  if (!claims || claims.type !== expectedType) return null;

  const tokenHash = await sha256Hex(rawToken);
  const sess = await env.DB.prepare(
    'SELECT id, revoked_at, expires_at FROM sessions WHERE id = ? AND token_hash = ? AND subject_type = ?'
  )
    .bind(claims.sid, tokenHash, expectedType)
    .first<{ id: string; revoked_at: string | null; expires_at: string }>();

  if (!sess || sess.revoked_at || new Date(sess.expires_at).getTime() < Date.now()) {
    return null;
  }
  return claims;
}

async function recordAdminAudit(
  env: WorkerEnv,
  action: string,
  actorEmail: string,
  targetType: string,
  targetId: string | null,
  details: string
): Promise<void> {
  const id = `aa_${Date.now()}_${randomToken(4)}`;
  await env.DB.prepare(
    'INSERT INTO admin_audit_logs (id, action, actor_email, target_type, target_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  )
    .bind(id, action, actorEmail, targetType, targetId, details.slice(0, 300), new Date().toISOString())
    .run();
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const cors = buildCorsHeaders(request, env);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const ip = getClientIp(request);

    try {
      // 1. Health Check
      if (path === '/api/health' && request.method === 'GET') {
        await env.DB.prepare('SELECT 1 AS ok').first();
        return json({ status: 'ok', service: 'khataeasy-api', database: 'cloudflare-d1', timestamp: new Date().toISOString() }, 200, cors);
      }

      // 2. Public Bootstrap Config (Pricing, Feature Toggles, Maintenance, Active Announcement)
      if (path === '/api/bootstrap/public' && request.method === 'GET') {
        const settingsRows = await env.DB.prepare('SELECT key, value_json FROM app_settings').all<{ key: string; value_json: string }>();
        const settings: Record<string, unknown> = {};
        for (const r of settingsRows.results || []) {
          try {
            settings[r.key] = JSON.parse(r.value_json);
          } catch {
            settings[r.key] = r.value_json;
          }
        }
        const announcement = await env.DB.prepare(
          'SELECT id, title, message, severity, is_active, updated_at FROM announcements WHERE is_active = 1 ORDER BY updated_at DESC LIMIT 1'
        ).first();
        return json({ settings, announcement: announcement || null }, 200, cors);
      }

      // 3. Catalogue Packages Endpoint
      if (path === '/api/catalogue' && request.method === 'GET') {
        const categories = await env.DB.prepare('SELECT * FROM catalogue_categories ORDER BY name ASC').all();
        const items = await env.DB.prepare('SELECT * FROM catalogue_items ORDER BY name ASC').all();
        const brands = await env.DB.prepare('SELECT * FROM brands WHERE is_active = 1 ORDER BY name ASC').all();
        return json({ categories: categories.results, items: items.results, brands: brands.results }, 200, cors);
      }

      // 4. Consumer Authentication Routes
      if (path === '/api/auth/register' && request.method === 'POST') {
        if (!(await enforceRateLimit(env, `reg:${ip}`, 10, 15 * 60 * 1000))) {
          return json({ error: 'Too many registration attempts. Please try again later.' }, 429, cors);
        }
        const body = (await request.json()) as any;
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const fullName = String(body.fullName || '').trim();
        const phoneNumber = String(body.mobileNumber || '').replace(/\D/g, '').slice(0, 15);
        if (!email.includes('@') || !fullName) {
          return json({ error: 'Valid full name and email address are required.' }, 400, cors);
        }
        const pwdErr = validateStrongPassword(password);
        if (pwdErr) return json({ error: pwdErr }, 400, cors);

        const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
        if (existing) {
          return json({ error: 'An account with this email already exists. Please Sign In.' }, 409, cors);
        }

        const now = new Date().toISOString();
        const userId = `usr_${crypto.randomUUID()}`;
        const sid = `sess_${crypto.randomUUID()}`;
        const passwordHash = await hashPassword(password);
        const shopId = body.shopName ? `shop_${userId.slice(4, 12)}_${Date.now()}` : null;

        await env.DB.prepare(
          `INSERT INTO users (id, name, email, phone_number, password_hash, email_verified, language, preferred_mode, usage_scope, plan, active_shop_id, active_session_id, accepted_terms_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 'free', ?, ?, ?, ?, ?)`
        )
          .bind(
            userId,
            fullName.slice(0, 80),
            email,
            phoneNumber,
            passwordHash,
            String(body.language || 'en'),
            body.usageScope === 'personal' ? 'personal' : 'shop',
            String(body.usageScope || 'shop'),
            shopId,
            sid,
            now,
            now,
            now
          )
          .run();

        if (shopId && body.shopName) {
          await env.DB.prepare(
            `INSERT INTO shops (id, owner_id, name, category, phone_number, address, state, city, pin_code, gst_number, is_gst_enabled, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(
              shopId,
              userId,
              String(body.shopName).trim().slice(0, 100),
              String(body.primaryCategory || 'Kirana / General Store'),
              phoneNumber,
              String(body.address || '').slice(0, 200),
              String(body.state || ''),
              String(body.city || ''),
              String(body.pinCode || ''),
              String(body.gstNumber || '').toUpperCase(),
              body.gstNumber ? 1 : 0,
              now,
              now
            )
            .run();
        }

        const claims: SessionClaims = { sid, sub: userId, type: 'user', email, exp: Date.now() + 30 * DAY_MS };
        const token = await issueSessionToken(claims, env);
        await env.DB.prepare(
          'INSERT INTO sessions (id, subject_id, subject_type, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
          .bind(sid, userId, 'user', await sha256Hex(token), new Date(claims.exp).toISOString(), now)
          .run();

        const rawVerify = randomToken(24);
        await env.DB.prepare(
          'INSERT INTO auth_tokens (id, subject_id, subject_type, purpose, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(`tok_${crypto.randomUUID()}`, userId, 'user', 'verify_email', await sha256Hex(rawVerify), new Date(Date.now() + DAY_MS).toISOString(), now)
          .run();

        const verifyUrl = `${env.APP_PUBLIC_URL || 'https://bsmofficial.in'}?verifyToken=${encodeURIComponent(rawVerify)}`;
        const verificationEmailSent = await sendTransactionalEmail(
          env,
          email,
          'Verify your KhataEasy Email',
          `<p>Hello ${fullName},</p><p>Verify your email by opening <a href="${verifyUrl}">Verify Email</a>.</p>`
        );

        const userRow = await env.DB.prepare('SELECT id, name, email, phone_number, email_verified, language, preferred_mode, usage_scope, plan, active_shop_id, active_session_id, created_at FROM users WHERE id = ?')
          .bind(userId)
          .first();

        return json({ user: userRow, token, verificationEmailSent }, 201, cors);
      }

      if (path === '/api/auth/login' && request.method === 'POST') {
        if (!(await enforceRateLimit(env, `login:${ip}`, 15, 15 * 60 * 1000))) {
          return json({ error: 'Too many login attempts. Wait 15 minutes before retrying.' }, 429, cors);
        }
        const body = (await request.json()) as any;
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const userRow = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<any>();
        if (!userRow || !(await verifyPassword(password, userRow.password_hash))) {
          return json({ error: 'Invalid email or password.' }, 401, cors);
        }
        if (userRow.is_blocked) {
          return json({ error: userRow.block_reason || 'Account suspended by platform owner.' }, 403, cors);
        }

        const now = new Date().toISOString();
        const sid = `sess_${crypto.randomUUID()}`;
        const claims: SessionClaims = { sid, sub: userRow.id, type: 'user', email, exp: Date.now() + 30 * DAY_MS };
        const token = await issueSessionToken(claims, env);

        await env.DB.prepare('UPDATE users SET active_session_id = ?, updated_at = ? WHERE id = ?').bind(sid, now, userRow.id).run();
        await env.DB.prepare(
          'INSERT INTO sessions (id, subject_id, subject_type, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
          .bind(sid, userRow.id, 'user', await sha256Hex(token), new Date(claims.exp).toISOString(), now)
          .run();

        const { password_hash: _ph, ...safeUser } = userRow;
        return json({ user: { ...safeUser, active_session_id: sid }, token }, 200, cors);
      }

      if (path === '/api/auth/logout' && request.method === 'POST') {
        const claims = await authenticateSession(request, env, 'user');
        if (claims) {
          await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').bind(new Date().toISOString(), claims.sid).run();
        }
        return json({ ok: true }, 200, cors);
      }

      if (path === '/api/auth/me' && request.method === 'GET') {
        const claims = await authenticateSession(request, env, 'user');
        if (!claims) return json({ error: 'Unauthorized' }, 401, cors);
        const userRow = await env.DB.prepare(
          'SELECT id, name, email, phone_number, email_verified, is_blocked, language, preferred_mode, usage_scope, plan, subscription_status, active_shop_id, active_session_id, created_at FROM users WHERE id = ?'
        )
          .bind(claims.sub)
          .first<any>();
        if (!userRow || userRow.is_blocked) return json({ error: 'Account unavailable' }, 403, cors);
        return json({ user: userRow, sessionValid: userRow.active_session_id === claims.sid }, 200, cors);
      }

      if (path === '/api/auth/reclaim-session' && request.method === 'POST') {
        const claims = await authenticateSession(request, env, 'user');
        if (!claims) return json({ error: 'Unauthorized' }, 401, cors);
        await env.DB.prepare('UPDATE users SET active_session_id = ?, updated_at = ? WHERE id = ?')
          .bind(claims.sid, new Date().toISOString(), claims.sub)
          .run();
        return json({ ok: true, activeSessionId: claims.sid }, 200, cors);
      }

      if (path === '/api/auth/verify-email' && request.method === 'POST') {
        const body = (await request.json()) as any;
        const tokenHash = await sha256Hex(String(body.token || ''));
        const row = await env.DB.prepare(
          'SELECT * FROM auth_tokens WHERE token_hash = ? AND purpose = ? AND consumed_at IS NULL'
        )
          .bind(tokenHash, 'verify_email')
          .first<any>();
        if (!row || new Date(row.expires_at).getTime() < Date.now()) {
          return json({ error: 'Verification token is invalid or expired.' }, 400, cors);
        }
        const now = new Date().toISOString();
        await env.DB.batch([
          env.DB.prepare('UPDATE auth_tokens SET consumed_at = ? WHERE id = ?').bind(now, row.id),
          env.DB.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').bind(now, row.subject_id),
        ]);
        return json({ ok: true }, 200, cors);
      }

      if (path === '/api/auth/forgot-password' && request.method === 'POST') {
        if (!(await enforceRateLimit(env, `reset:${ip}`, 5, 60 * 60 * 1000))) {
          return json({ error: 'Too many password reset requests. Please try again later.' }, 429, cors);
        }
        const body = (await request.json()) as any;
        const email = String(body.email || '').trim().toLowerCase();
        const userRow = await env.DB.prepare('SELECT id, name FROM users WHERE email = ?').bind(email).first<any>();
        if (userRow) {
          const rawToken = randomToken(24);
          const now = new Date().toISOString();
          await env.DB.prepare(
            'INSERT INTO auth_tokens (id, subject_id, subject_type, purpose, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(`tok_${crypto.randomUUID()}`, userRow.id, 'user', 'password_reset', await sha256Hex(rawToken), new Date(Date.now() + 60 * 60 * 1000).toISOString(), now)
            .run();
          const resetUrl = `${env.APP_PUBLIC_URL || 'https://bsmofficial.in'}?resetToken=${encodeURIComponent(rawToken)}`;
          await sendTransactionalEmail(
            env,
            email,
            'Reset Your KhataEasy Password',
            `<p>Hello ${userRow.name},</p><p>Reset your password via <a href="${resetUrl}">Reset Password</a> (valid for 1 hour).</p>`
          );
        }
        return json({ ok: true, message: 'If an account matches this email, reset instructions were sent.' }, 200, cors);
      }

      if (path === '/api/auth/reset-password' && request.method === 'POST') {
        const body = (await request.json()) as any;
        const newPassword = String(body.newPassword || '');
        const pwdErr = validateStrongPassword(newPassword);
        if (pwdErr) return json({ error: pwdErr }, 400, cors);

        const tokenHash = await sha256Hex(String(body.token || ''));
        const row = await env.DB.prepare(
          'SELECT * FROM auth_tokens WHERE token_hash = ? AND purpose = ? AND consumed_at IS NULL'
        )
          .bind(tokenHash, 'password_reset')
          .first<any>();
        if (!row || new Date(row.expires_at).getTime() < Date.now()) {
          return json({ error: 'Password reset token is invalid or expired.' }, 400, cors);
        }
        const now = new Date().toISOString();
        const newHash = await hashPassword(newPassword);
        await env.DB.batch([
          env.DB.prepare('UPDATE auth_tokens SET consumed_at = ? WHERE id = ?').bind(now, row.id),
          env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(newHash, now, row.subject_id),
          env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE subject_id = ? AND subject_type = ?').bind(now, row.subject_id, 'user'),
        ]);
        return json({ ok: true }, 200, cors);
      }

      // 5. Idempotent Financial Cloud Sync Endpoint (Paid Users Only)
      if (path === '/api/sync/push' && request.method === 'POST') {
        const claims = await authenticateSession(request, env, 'user');
        if (!claims) return json({ error: 'Unauthorized' }, 401, cors);
        const userRow = await env.DB.prepare('SELECT id, plan, is_blocked, active_session_id FROM users WHERE id = ?')
          .bind(claims.sub)
          .first<any>();
        if (!userRow || userRow.is_blocked) return json({ error: 'Account restricted.' }, 403, cors);
        if (userRow.plan === 'free') {
          return json({ error: 'Free plan uses 100% local offline storage.' }, 403, cors);
        }
        if (userRow.active_session_id !== claims.sid) {
          return json({ error: 'Session superseded by another active device.' }, 409, cors);
        }

        const body = (await request.json()) as any;
        const ops: any[] = Array.isArray(body.operations) ? body.operations.slice(0, 100) : [];
        const appliedIds: string[] = [];
        const skippedDuplicates: string[] = [];

        for (const op of ops) {
          const opId = String(op?.id || '');
          const entity = String(op?.entity || '');
          const action = String(op?.action || 'create');
          const d = op?.data || {};
          if (!opId || !d?.id || String(d.id).startsWith('demo_')) continue;

          const already = await env.DB.prepare('SELECT op_id FROM sync_idempotency_keys WHERE op_id = ?').bind(opId).first();
          if (already) {
            skippedDuplicates.push(opId);
            continue;
          }

          const now = new Date().toISOString();
          const statements = [];

          if (entity === 'customer' && action !== 'delete') {
            statements.push(
              env.DB.prepare(
                `INSERT INTO customers (id, shop_id, owner_id, name, phone_number, address, opening_balance_paise, current_balance_paise, due_date, is_overdue, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(id) DO UPDATE SET name = excluded.name, phone_number = excluded.phone_number, current_balance_paise = excluded.current_balance_paise, due_date = excluded.due_date, updated_at = excluded.updated_at`
              ).bind(
                String(d.id),
                String(d.shopId || ''),
                userRow.id,
                String(d.name || 'Customer'),
                String(d.phoneNumber || ''),
                String(d.address || ''),
                Number(d.openingBalancePaise || 0),
                Number(d.currentBalancePaise || 0),
                d.dueDate || null,
                d.isOverdue ? 1 : 0,
                String(d.createdAt || now),
                String(d.updatedAt || now)
              )
            );
          } else if (entity === 'customerTransaction' && action !== 'delete') {
            statements.push(
              env.DB.prepare(
                `INSERT OR IGNORE INTO customer_transactions (id, customer_id, shop_id, owner_id, type, amount_paise, date, description, payment_mode, balance_after_paise, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              ).bind(
                String(d.id),
                String(d.customerId || ''),
                String(d.shopId || ''),
                userRow.id,
                d.type === 'JAMA' ? 'JAMA' : 'UDHAAR',
                Math.max(0, Math.round(Number(d.amountPaise || 0))),
                String(d.date || now.slice(0, 10)),
                String(d.description || ''),
                String(d.paymentMode || 'CASH'),
                Math.round(Number(d.balanceAfterPaise || 0)),
                String(d.createdAt || now)
              )
            );
          } else if (entity === 'supplier' && action !== 'delete') {
            statements.push(
              env.DB.prepare(
                `INSERT INTO suppliers (id, shop_id, owner_id, name, phone_number, address, category, opening_balance_paise, current_balance_paise, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(id) DO UPDATE SET name = excluded.name, current_balance_paise = excluded.current_balance_paise, updated_at = excluded.updated_at`
              ).bind(
                String(d.id),
                String(d.shopId || ''),
                userRow.id,
                String(d.name || 'Supplier'),
                String(d.phoneNumber || ''),
                String(d.address || ''),
                String(d.category || ''),
                Number(d.openingBalancePaise || 0),
                Number(d.currentBalancePaise || 0),
                String(d.createdAt || now),
                String(d.updatedAt || now)
              )
            );
          } else if (entity === 'supplierTransaction' && action !== 'delete') {
            statements.push(
              env.DB.prepare(
                `INSERT OR IGNORE INTO supplier_transactions (id, supplier_id, shop_id, owner_id, type, amount_paise, date, bill_number, description, payment_mode, balance_after_paise, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              ).bind(
                String(d.id),
                String(d.supplierId || ''),
                String(d.shopId || ''),
                userRow.id,
                d.type === 'PAYMENT' ? 'PAYMENT' : 'PURCHASE',
                Math.max(0, Math.round(Number(d.amountPaise || 0))),
                String(d.date || now.slice(0, 10)),
                String(d.billNumber || ''),
                String(d.description || ''),
                String(d.paymentMode || 'CASH'),
                Math.round(Number(d.balanceAfterPaise || 0)),
                String(d.createdAt || now)
              )
            );
          } else if (entity === 'product') {
            if (action === 'delete') {
              statements.push(env.DB.prepare('DELETE FROM products WHERE id = ? AND owner_id = ?').bind(String(d.id), userRow.id));
            } else {
              statements.push(
                env.DB.prepare(
                  `INSERT INTO products (id, shop_id, owner_id, name, sku, category, item_type, unit, purchase_price_paise, selling_price_paise, available_quantity, is_stock_tracked, low_stock_threshold, brand, is_active, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(id) DO UPDATE SET name = excluded.name, selling_price_paise = excluded.selling_price_paise, available_quantity = excluded.available_quantity, updated_at = excluded.updated_at`
                ).bind(
                  String(d.id),
                  String(d.shopId || ''),
                  userRow.id,
                  String(d.name || 'Item'),
                  String(d.sku || 'SKU'),
                  String(d.category || ''),
                  d.itemType === 'SERVICE' ? 'SERVICE' : 'PRODUCT',
                  String(d.unit || 'pcs'),
                  Math.round(Number(d.purchasePricePaise || 0)),
                  Math.round(Number(d.sellingPricePaise || 0)),
                  Number(d.availableQuantity || 0),
                  d.isStockTracked === false ? 0 : 1,
                  Number(d.lowStockThreshold || 5),
                  String(d.brand || ''),
                  d.isActive === false ? 0 : 1,
                  String(d.updatedAt || now)
                )
              );
            }
          } else if (entity === 'bill' && action !== 'delete') {
            statements.push(
              env.DB.prepare(
                `INSERT INTO bills (id, bill_number, shop_id, owner_id, customer_id, customer_name, date, items_json, subtotal_paise, discount_paise, tax_paise, final_amount_paise, payment_method, split_details_json, is_gst_bill, status, cancellation_reason, cancelled_at, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON CONFLICT(id) DO UPDATE SET status = excluded.status, cancellation_reason = excluded.cancellation_reason, cancelled_at = excluded.cancelled_at`
              ).bind(
                String(d.id),
                String(d.billNumber || ''),
                String(d.shopId || ''),
                userRow.id,
                d.customerId || null,
                d.customerName || null,
                String(d.date || now.slice(0, 10)),
                JSON.stringify(d.items || []),
                Math.round(Number(d.subtotalPaise || 0)),
                Math.round(Number(d.discountPaise || 0)),
                Math.round(Number(d.taxPaise || 0)),
                Math.round(Number(d.finalAmountPaise || 0)),
                String(d.paymentMethod || 'CASH'),
                d.splitDetails ? JSON.stringify(d.splitDetails) : null,
                d.isGstBill ? 1 : 0,
                d.status === 'CANCELLED' ? 'CANCELLED' : 'COMPLETED',
                d.cancellationReason || null,
                d.cancelledAt || null,
                String(d.createdAt || now)
              )
            );
          } else if (entity === 'cashbook' && action !== 'delete') {
            statements.push(
              env.DB.prepare(
                `INSERT OR IGNORE INTO cashbook_entries (id, shop_id, owner_id, date, type, category, amount_paise, description, reference_id, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              ).bind(
                String(d.id),
                String(d.shopId || ''),
                userRow.id,
                String(d.date || now.slice(0, 10)),
                d.type === 'CASH_OUT' ? 'CASH_OUT' : 'CASH_IN',
                String(d.category || 'OTHER_IN'),
                Math.round(Number(d.amountPaise || 0)),
                String(d.description || ''),
                d.referenceId || null,
                String(d.createdAt || now)
              )
            );
          } else if (entity === 'shopExpense' && action !== 'delete') {
            statements.push(
              env.DB.prepare(
                `INSERT OR IGNORE INTO shop_expenses (id, shop_id, owner_id, date, category, amount_paise, description, payment_method, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
              ).bind(
                String(d.id),
                String(d.shopId || ''),
                userRow.id,
                String(d.date || now.slice(0, 10)),
                String(d.category || 'Other'),
                Math.round(Number(d.amountPaise || 0)),
                String(d.description || ''),
                String(d.paymentMethod || 'CASH'),
                String(d.createdAt || now)
              )
            );
          } else {
            statements.push(
              env.DB.prepare(
                `INSERT INTO personal_records (id, user_id, entity_type, payload_json, updated_at)
                 VALUES (?, ?, ?, ?, ?)
                 ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
              ).bind(String(d.id), userRow.id, entity, JSON.stringify(d), now)
            );
          }

          statements.push(
            env.DB.prepare(
              'INSERT INTO sync_idempotency_keys (op_id, user_id, entity, action, status, processed_at) VALUES (?, ?, ?, ?, ?, ?)'
            ).bind(opId, userRow.id, entity, action, 'applied', now)
          );

          await env.DB.batch(statements);
          appliedIds.push(opId);
        }

        return json({ ok: true, appliedIds, skippedDuplicates }, 200, cors);
      }

      // 6. Consumer Support Ticket Submission
      if (path === '/api/support/tickets' && request.method === 'POST') {
        const claims = await authenticateSession(request, env, 'user');
        const body = (await request.json()) as any;
        const subject = String(body.subject || '').trim();
        const message = String(body.message || '').trim();
        if (!subject || !message) return json({ error: 'Subject and message are required.' }, 400, cors);
        const now = new Date().toISOString();
        const id = `tkt_${crypto.randomUUID().slice(0, 8)}`;
        await env.DB.prepare(
          'INSERT INTO support_tickets (id, user_id, user_email, subject, message, category, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
          .bind(
            id,
            claims?.sub || null,
            claims?.email || String(body.email || '').trim().toLowerCase() || null,
            subject.slice(0, 120),
            message.slice(0, 1500),
            String(body.category || 'general'),
            'open',
            now,
            now
          )
          .run();
        return json({ ok: true, id }, 201, cors);
      }

      // =========================================================================
      // 7. SINGLE-OWNER ADMIN CONSOLE ROUTES (NO STAFF / MULTI-ADMIN ROLES)
      // =========================================================================
      const canonicalOwnerEmail = (env.OWNER_EMAIL || 'akashraj8434@gmail.com').trim().toLowerCase();

      // 7a. Controlled One-Time Owner Bootstrap
      if (path === '/api/admin/bootstrap' && request.method === 'POST') {
        if (!(await enforceRateLimit(env, `admin_boot:${ip}`, 5, 60 * 60 * 1000))) {
          return json({ error: 'Too many bootstrap attempts.' }, 429, cors);
        }
        const existingOwner = await env.DB.prepare('SELECT id FROM owner_account WHERE id = ?').bind('owner').first();
        if (existingOwner) {
          return json({ error: 'Owner account is already bootstrapped. Duplicate bootstrap is blocked.' }, 409, cors);
        }

        const body = (await request.json()) as any;
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const bootstrapToken = String(body.bootstrapToken || request.headers.get('X-Owner-Bootstrap-Secret') || '');

        if (!env.OWNER_BOOTSTRAP_SECRET || !constantTimeEqual(bootstrapToken, env.OWNER_BOOTSTRAP_SECRET)) {
          return json({ error: 'Invalid or missing server-side OWNER_BOOTSTRAP_SECRET token.' }, 403, cors);
        }
        if (email !== canonicalOwnerEmail) {
          return json({ error: `Public admin registration is disabled. Restricted strictly to ${canonicalOwnerEmail}.` }, 403, cors);
        }
        const pwdErr = validateOwnerPassword(password);
        if (pwdErr) return json({ error: pwdErr }, 400, cors);

        const now = new Date().toISOString();
        const hash = await hashPassword(password);
        await env.DB.prepare(
          `INSERT INTO owner_account (id, email, name, password_hash, must_change_password, email_verified, created_at, updated_at)
           VALUES ('owner', ?, 'Platform Owner', ?, 1, 1, ?, ?)`
        )
          .bind(canonicalOwnerEmail, hash, now, now)
          .run();

        await recordAdminAudit(env, 'OWNER_BOOTSTRAPPED', canonicalOwnerEmail, 'owner', 'owner', 'Controlled one-time owner bootstrap completed');
        return json({ ok: true, email: canonicalOwnerEmail, mustChangePassword: true }, 201, cors);
      }

      // 7b. Single-Owner Login
      if (path === '/api/admin/login' && request.method === 'POST') {
        if (!(await enforceRateLimit(env, `admin_login:${ip}`, 10, 15 * 60 * 1000))) {
          return json({ error: 'Too many admin login attempts. Wait 15 minutes.' }, 429, cors);
        }
        const body = (await request.json()) as any;
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');

        if (email !== canonicalOwnerEmail) {
          return json({ error: `Access denied. Only ${canonicalOwnerEmail} is permitted.` }, 403, cors);
        }
        const owner = await env.DB.prepare('SELECT * FROM owner_account WHERE id = ? AND email = ?')
          .bind('owner', canonicalOwnerEmail)
          .first<any>();
        if (!owner || !(await verifyPassword(password, owner.password_hash))) {
          return json({ error: 'Invalid owner credentials.' }, 401, cors);
        }

        const now = new Date().toISOString();
        const sid = `osess_${crypto.randomUUID()}`;
        const claims: SessionClaims = { sid, sub: 'owner', type: 'owner', email: canonicalOwnerEmail, exp: Date.now() + DAY_MS };
        const token = await issueSessionToken(claims, env);

        await env.DB.prepare('UPDATE owner_account SET last_login_at = ?, updated_at = ? WHERE id = ?').bind(now, now, 'owner').run();
        await env.DB.prepare(
          'INSERT INTO sessions (id, subject_id, subject_type, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
          .bind(sid, 'owner', 'owner', await sha256Hex(token), new Date(claims.exp).toISOString(), now)
          .run();
        await recordAdminAudit(env, 'OWNER_LOGIN', canonicalOwnerEmail, 'owner', 'owner', 'Owner signed in to Admin Console');

        return json(
          {
            owner: {
              id: 'owner',
              email: owner.email,
              name: owner.name,
              mustChangePassword: Boolean(owner.must_change_password),
            },
            token,
          },
          200,
          cors
        );
      }

      if (path === '/api/admin/logout' && request.method === 'POST') {
        const claims = await authenticateSession(request, env, 'owner');
        if (claims) {
          await env.DB.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').bind(new Date().toISOString(), claims.sid).run();
          await recordAdminAudit(env, 'OWNER_LOGOUT', claims.email, 'owner', 'owner', 'Owner signed out');
        }
        return json({ ok: true }, 200, cors);
      }

      if (path === '/api/admin/forgot-password' && request.method === 'POST') {
        if (!(await enforceRateLimit(env, `admin_reset:${ip}`, 5, 60 * 60 * 1000))) {
          return json({ error: 'Too many reset attempts.' }, 429, cors);
        }
        const body = (await request.json()) as any;
        const email = String(body.email || '').trim().toLowerCase();
        if (email === canonicalOwnerEmail) {
          const rawToken = randomToken(24);
          const now = new Date().toISOString();
          await env.DB.prepare(
            'INSERT INTO auth_tokens (id, subject_id, subject_type, purpose, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
          )
            .bind(`otok_${crypto.randomUUID()}`, 'owner', 'owner', 'password_reset', await sha256Hex(rawToken), new Date(Date.now() + 30 * 60 * 1000).toISOString(), now)
            .run();
          const resetUrl = `${env.ADMIN_PUBLIC_URL || 'https://khataeasy-admin.pages.dev'}?ownerResetToken=${encodeURIComponent(rawToken)}`;
          await sendTransactionalEmail(
            env,
            canonicalOwnerEmail,
            'KhataEasy Owner Password Reset',
            `<p>Reset your Owner Console password: <a href="${resetUrl}">Reset Owner Password</a> (valid 30 minutes).</p>`
          );
        }
        return json({ ok: true, message: 'If configured, owner reset instructions were emailed.' }, 200, cors);
      }

      // Guarded Owner Endpoints Below
      if (path.startsWith('/api/admin/')) {
        const ownerClaims = await authenticateSession(request, env, 'owner');
        if (!ownerClaims || ownerClaims.email !== canonicalOwnerEmail) {
          return json({ error: 'Unauthorized: Single-Owner authentication required.' }, 401, cors);
        }
        const ownerRow = await env.DB.prepare('SELECT * FROM owner_account WHERE id = ?').bind('owner').first<any>();
        if (!ownerRow) return json({ error: 'Owner account not found.' }, 403, cors);

        if (path === '/api/admin/change-password' && request.method === 'POST') {
          const body = (await request.json()) as any;
          const currentPassword = String(body.currentPassword || '');
          const newPassword = String(body.newPassword || '');
          if (!(await verifyPassword(currentPassword, ownerRow.password_hash))) {
            return json({ error: 'Current password is incorrect.' }, 401, cors);
          }
          const pwdErr = validateOwnerPassword(newPassword);
          if (pwdErr) return json({ error: pwdErr }, 400, cors);
          if (currentPassword === newPassword) {
            return json({ error: 'New password must differ from current password.' }, 400, cors);
          }
          const now = new Date().toISOString();
          await env.DB.prepare(
            'UPDATE owner_account SET password_hash = ?, must_change_password = 0, password_changed_at = ?, updated_at = ? WHERE id = ?'
          )
            .bind(await hashPassword(newPassword), now, now, 'owner')
            .run();
          await recordAdminAudit(env, 'OWNER_PASSWORD_CHANGED', ownerClaims.email, 'owner', 'owner', 'Owner updated password');
          return json({ ok: true, mustChangePassword: false }, 200, cors);
        }

        if (ownerRow.must_change_password) {
          return json({ error: 'Mandatory initial password change required before accessing Admin dashboard.' }, 403, cors);
        }

        if (path === '/api/admin/overview' && request.method === 'GET') {
          const users = await env.DB.prepare(
            'SELECT id, name, email, phone_number, plan, subscription_status, is_blocked, block_reason, preferred_mode, language, created_at FROM users ORDER BY created_at DESC LIMIT 300'
          ).all<any>();
          const shops = await env.DB.prepare('SELECT * FROM shops ORDER BY created_at DESC LIMIT 300').all<any>();
          const settingsRows = await env.DB.prepare('SELECT key, value_json FROM app_settings').all<any>();
          const announcements = await env.DB.prepare('SELECT * FROM announcements ORDER BY updated_at DESC LIMIT 20').all<any>();
          const tickets = await env.DB.prepare('SELECT * FROM support_tickets ORDER BY updated_at DESC LIMIT 100').all<any>();
          const auditLogs = await env.DB.prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 150').all<any>();
          const brands = await env.DB.prepare('SELECT * FROM brands ORDER BY name ASC').all<any>();
          const categories = await env.DB.prepare('SELECT * FROM catalogue_categories ORDER BY name ASC').all<any>();
          const catalogueItems = await env.DB.prepare('SELECT * FROM catalogue_items ORDER BY name ASC LIMIT 500').all<any>();
          const syncStats = await env.DB.prepare('SELECT COUNT(*) as total_ops, MAX(processed_at) as last_sync_at FROM sync_idempotency_keys').first<any>();

          const settings: Record<string, any> = {};
          for (const r of settingsRows.results || []) {
            try {
              settings[r.key] = JSON.parse(r.value_json);
            } catch {
              settings[r.key] = r.value_json;
            }
          }

          return json(
            {
              users: users.results,
              shops: shops.results,
              settings,
              announcements: announcements.results,
              tickets: tickets.results,
              auditLogs: auditLogs.results,
              brands: brands.results,
              categories: categories.results,
              catalogueItems: catalogueItems.results,
              syncMonitor: {
                totalSyncedOperations: syncStats?.total_ops || 0,
                lastSyncAt: syncStats?.last_sync_at || null,
              },
            },
            200,
            cors
          );
        }

        if (path.startsWith('/api/admin/users/') && path.endsWith('/block') && request.method === 'PATCH') {
          const userId = path.split('/')[4];
          const body = (await request.json()) as any;
          const isBlocked = body.isBlocked ? 1 : 0;
          const reason = String(body.reason || '').slice(0, 200) || null;
          await env.DB.prepare('UPDATE users SET is_blocked = ?, block_reason = ?, updated_at = ? WHERE id = ?')
            .bind(isBlocked, reason, new Date().toISOString(), userId)
            .run();
          await recordAdminAudit(env, isBlocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED', ownerClaims.email, 'user', userId, reason || 'Status toggled');
          return json({ ok: true }, 200, cors);
        }

        if (path.startsWith('/api/admin/users/') && path.endsWith('/subscription') && request.method === 'PATCH') {
          const userId = path.split('/')[4];
          const body = (await request.json()) as any;
          const plan = ['free', 'premium_monthly', 'premium_yearly'].includes(body.plan) ? body.plan : 'free';
          const status = ['active', 'past_due', 'cancelled', 'expired'].includes(body.subscriptionStatus) ? body.subscriptionStatus : 'active';
          await env.DB.prepare('UPDATE users SET plan = ?, subscription_status = ?, updated_at = ? WHERE id = ?')
            .bind(plan, status, new Date().toISOString(), userId)
            .run();
          await recordAdminAudit(env, 'USER_SUBSCRIPTION_UPDATED', ownerClaims.email, 'user', userId, `plan=${plan}, status=${status}`);
          return json({ ok: true }, 200, cors);
        }

        if (path === '/api/admin/settings' && request.method === 'PUT') {
          const body = (await request.json()) as any;
          const now = new Date().toISOString();
          for (const key of ['pricing', 'features', 'inventory_config', 'maintenance', 'security']) {
            if (body[key] !== undefined) {
              await env.DB.prepare(
                'INSERT INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at'
              )
                .bind(key, JSON.stringify(body[key]), now)
                .run();
            }
          }
          await recordAdminAudit(env, 'PLATFORM_SETTINGS_UPDATED', ownerClaims.email, 'settings', 'app_settings', `Updated keys: ${Object.keys(body).join(', ')}`);
          return json({ ok: true }, 200, cors);
        }

        if (path === '/api/admin/announcements' && request.method === 'POST') {
          const body = (await request.json()) as any;
          const now = new Date().toISOString();
          const id = body.id || `ann_${Date.now()}`;
          await env.DB.prepare('UPDATE announcements SET is_active = 0').run();
          await env.DB.prepare(
            `INSERT INTO announcements (id, title, message, severity, is_active, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
            .bind(id, String(body.title || 'Announcement').slice(0, 80), String(body.message || '').slice(0, 300), String(body.severity || 'info'), body.isActive ? 1 : 0, now, now)
            .run();
          await recordAdminAudit(env, 'ANNOUNCEMENT_SAVED', ownerClaims.email, 'announcement', id, String(body.message || '').slice(0, 120));
          return json({ ok: true, id }, 200, cors);
        }

        if (path === '/api/admin/brands' && request.method === 'POST') {
          const body = (await request.json()) as any;
          const name = String(body.name || '').trim();
          if (!name) return json({ error: 'Brand name required.' }, 400, cors);
          const id = `brd_${crypto.randomUUID().slice(0, 8)}`;
          await env.DB.prepare('INSERT INTO brands (id, name, category_id, is_active, created_at) VALUES (?, ?, ?, 1, ?)')
            .bind(id, name.slice(0, 80), body.categoryId || null, new Date().toISOString())
            .run();
          await recordAdminAudit(env, 'BRAND_ADDED', ownerClaims.email, 'brand', id, name);
          return json({ ok: true, id }, 201, cors);
        }

        if (path.startsWith('/api/admin/brands/') && request.method === 'DELETE') {
          const id = path.split('/')[4];
          await env.DB.prepare('DELETE FROM brands WHERE id = ?').bind(id).run();
          await recordAdminAudit(env, 'BRAND_REMOVED', ownerClaims.email, 'brand', id, `Removed brand ${id}`);
          return json({ ok: true }, 200, cors);
        }

        if (path === '/api/admin/catalogue/publish' && request.method === 'POST') {
          const body = (await request.json()) as any;
          const categories = Array.isArray(body.categories) ? body.categories : [];
          const items = Array.isArray(body.items) ? body.items : [];
          const now = new Date().toISOString();

          for (const c of categories) {
            await env.DB.prepare(
              `INSERT INTO catalogue_categories (id, name, hindi_name, description, icon_name, package_size_kb, version, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, 1, ?)
               ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, updated_at = excluded.updated_at`
            )
              .bind(String(c.id), String(c.name), String(c.hindiName || ''), String(c.description || ''), String(c.iconName || 'Package'), Number(c.packageSizeKb || 12), now)
              .run();
          }

          for (const item of items) {
            await env.DB.prepare(
              `INSERT INTO catalogue_items (id, category_id, name, item_type, default_unit, reference_price_paise, brand, is_tracked_by_default, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET name = excluded.name, reference_price_paise = excluded.reference_price_paise, brand = excluded.brand, updated_at = excluded.updated_at`
            )
              .bind(
                String(item.id),
                String(item.categoryId),
                String(item.name),
                item.itemType === 'SERVICE' ? 'SERVICE' : 'PRODUCT',
                String(item.defaultUnit || 'pcs'),
                Math.round(Number(item.referencePricePaise || 0)),
                item.brand || null,
                item.isTrackedByDefault === false ? 0 : 1,
                now
              )
              .run();
          }

          await recordAdminAudit(env, 'MASTER_CATALOGUE_PUBLISHED', ownerClaims.email, 'catalogue', 'master', `Synced ${categories.length} categories & ${items.length} items to D1`);
          return json({ ok: true, categories: categories.length, items: items.length }, 200, cors);
        }

        if (path.startsWith('/api/admin/tickets/') && request.method === 'PATCH') {
          const ticketId = path.split('/')[4];
          const body = (await request.json()) as any;
          const status = ['open', 'in_progress', 'resolved', 'closed'].includes(body.status) ? body.status : 'resolved';
          await env.DB.prepare('UPDATE support_tickets SET status = ?, owner_reply = ?, updated_at = ? WHERE id = ?')
            .bind(status, String(body.ownerReply || '').slice(0, 1000) || null, new Date().toISOString(), ticketId)
            .run();
          await recordAdminAudit(env, 'SUPPORT_TICKET_UPDATED', ownerClaims.email, 'ticket', ticketId, `Status=${status}`);
          return json({ ok: true }, 200, cors);
        }
      }

      return json({ error: `Route not found: ${path}` }, 404, cors);
    } catch (err: any) {
      return json({ error: err?.message || 'Internal Cloudflare Worker error' }, 500, cors);
    }
  },
};
