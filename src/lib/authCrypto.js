import crypto from 'node:crypto';
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getSigningSecret() {
    const configured = process.env.SESSION_SECRET?.trim();
    if (configured && configured.length >= 16)
        return configured;
    // Consistent across Vercel serverless instances when GAS_API_SECRET is configured
    const gasSecret = process.env.GAS_API_SECRET?.trim();
    if (gasSecret && gasSecret.length >= 8) {
        return crypto.createHmac('sha256', gasSecret).update('gardenind-session-signing-v1').digest('hex');
    }
    // Consistent across concurrent Vercel serverless instances for the same deployment
    // even before SESSION_SECRET or GAS_API_SECRET has been configured.
    if (process.env.VERCEL) {
        const runtimeSeed = [
            process.env.VERCEL_PROJECT_ID || '',
            process.env.VERCEL_DEPLOYMENT_ID || '',
            process.env.VERCEL_URL || '',
            process.env.ADMIN_DEFAULT_PASSWORD || '',
            process.env.ADMIN_PORTAL_PASSCODE || '',
        ].join(':');
        if (runtimeSeed.replace(/:/g, '').length > 0) {
            return crypto.createHmac('sha256', runtimeSeed).update('gardenind-vercel-signing-v2').digest('hex');
        }
    }
    return EPHEMERAL_SECRET;
}
export function timingSafeEqualStrings(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string')
        return false;
    const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
    const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
    return crypto.timingSafeEqual(hashA, hashB);
}
export function hashPassword(password, existingSalt) {
    const salt = existingSalt || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return { hash: derived, salt };
}
export function verifyPassword(password, expectedHash, salt) {
    if (!password || !expectedHash || !salt)
        return false;
    try {
        const derived = crypto.scryptSync(password, salt, 64);
        const expectedBuffer = Buffer.from(expectedHash, 'hex');
        if (derived.length !== expectedBuffer.length)
            return false;
        return crypto.timingSafeEqual(derived, expectedBuffer);
    }
    catch {
        return false;
    }
}
export function signSessionToken(payload) {
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
}
export function verifySessionToken(token) {
    if (!token || typeof token !== 'string')
        return null;
    const parts = token.split('.');
    if (parts.length !== 2)
        return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig)
        return null;
    const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length)
        return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf))
        return null;
    try {
        const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number')
            return null;
        if (Date.now() > parsed.exp)
            return null;
        return parsed;
    }
    catch {
        return null;
    }
}
export function signMfaToken(ttlMs = 15 * 60 * 1000) {
    const exp = Date.now() + ttlMs;
    const payload = {
        purpose: 'ADMIN_MFA',
        nonce: crypto.randomBytes(12).toString('hex'),
        exp,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', getSigningSecret()).update(`mfa:${encoded}`).digest('base64url');
    return {
        token: `${encoded}.${sig}`,
        expiresAt: new Date(exp).toISOString(),
    };
}
export function verifyMfaToken(token) {
    if (!token || typeof token !== 'string')
        return false;
    const parts = token.split('.');
    if (parts.length !== 2)
        return false;
    const [encoded, sig] = parts;
    if (!encoded || !sig)
        return false;
    const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(`mfa:${encoded}`).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expectedBuf.length)
        return false;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf))
        return false;
    try {
        const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!parsed || parsed.purpose !== 'ADMIN_MFA' || typeof parsed.exp !== 'number')
            return false;
        if (Date.now() > parsed.exp)
            return false;
        return true;
    }
    catch {
        return false;
    }
}
