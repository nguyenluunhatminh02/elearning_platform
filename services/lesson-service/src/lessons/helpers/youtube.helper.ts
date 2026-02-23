import * as crypto from 'crypto';

const AES_ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;
const TOKEN_EXPIRY_DEFAULT = 30 * 60 * 1000; // 30 minutes

/**
 * Extract YouTube video ID from various URL formats:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/v/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID
 * - Plain video ID (11 chars)
 */
export function extractYoutubeVideoId(url: string): string | null {
  if (!url) return null;

  const trimmed = url.trim();

  // Check if it's already just a video ID (typically 11 chars, alphanumeric + dash + underscore)
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  const patterns: RegExp[] = [
    // Standard and mobile URLs: youtube.com/watch?v=VIDEO_ID
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/,
    // Short URLs: youtu.be/VIDEO_ID
    /(?:https?:\/\/)?youtu\.be\/([a-zA-Z0-9_-]{11})/,
    // Embed URLs: youtube.com/embed/VIDEO_ID
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    // Old embed URLs: youtube.com/v/VIDEO_ID
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/v\/([a-zA-Z0-9_-]{11})/,
    // Shorts URLs: youtube.com/shorts/VIDEO_ID
    /(?:https?:\/\/)?(?:www\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    // Nocookie domain: youtube-nocookie.com/embed/VIDEO_ID
    /(?:https?:\/\/)?(?:www\.)?youtube-nocookie\.com\/embed\/([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      return match[1];
    }
  }

  return null;
}

/**
 * Generate a YouTube embed URL using the privacy-enhanced mode (youtube-nocookie.com).
 */
export function generateEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&autoplay=0`;
}

/**
 * Derive a 32-byte key from the provided string key.
 */
function deriveKey(key: string): Buffer {
  return crypto.createHash('sha256').update(key).digest();
}

/**
 * Encrypt a YouTube video ID using AES-256-CBC.
 * Returns a hex-encoded string: iv:encrypted
 */
export function encryptVideoId(videoId: string, key: string): string {
  const derivedKey = deriveKey(key);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(AES_ALGORITHM, derivedKey, iv);
  let encrypted = cipher.update(videoId, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

/**
 * Decrypt an encrypted YouTube video ID.
 */
export function decryptVideoId(encrypted: string, key: string): string {
  const derivedKey = deriveKey(key);
  const parts = encrypted.split(':');
  if (parts.length !== 2) {
    throw new Error('Invalid encrypted format');
  }
  const iv = Buffer.from(parts[0], 'hex');
  const encryptedText = parts[1];
  const decipher = crypto.createDecipheriv(AES_ALGORITHM, derivedKey, iv);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

export interface VideoTokenPayload {
  videoId: string;
  userId: string;
  courseId: string;
  lessonId: string;
}

interface VideoTokenData extends VideoTokenPayload {
  exp: number;
  iat: number;
}

/**
 * Generate a signed, time-limited token containing the video access data.
 * The token is AES-encrypted and contains: videoId, userId, courseId, lessonId, expiry timestamp.
 * @param data - The payload data
 * @param key - Encryption key
 * @param expiryMs - Expiry time in milliseconds (default: 30 minutes)
 * @returns Base64url-encoded encrypted token
 */
export function generateVideoToken(
  data: VideoTokenPayload,
  key: string,
  expiryMs: number = TOKEN_EXPIRY_DEFAULT,
): string {
  const now = Date.now();
  const tokenData: VideoTokenData = {
    ...data,
    iat: now,
    exp: now + expiryMs,
  };

  const jsonPayload = JSON.stringify(tokenData);
  const derivedKey = deriveKey(key);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(AES_ALGORITHM, derivedKey, iv);
  let encrypted = cipher.update(jsonPayload, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  // Create HMAC signature for integrity
  const hmac = crypto.createHmac('sha256', derivedKey);
  hmac.update(`${iv.toString('hex')}:${encrypted}`);
  const signature = hmac.digest('hex');

  // Format: iv:encrypted:signature, then base64url encode the whole thing
  const rawToken = `${iv.toString('hex')}:${encrypted}:${signature}`;
  return Buffer.from(rawToken, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Verify and decode a video access token.
 * Returns the payload if valid and not expired, otherwise null.
 */
export function verifyVideoToken(
  token: string,
  key: string,
): VideoTokenPayload | null {
  try {
    // Decode base64url
    const padded = token.replace(/-/g, '+').replace(/_/g, '/');
    const rawToken = Buffer.from(padded, 'base64').toString('utf8');

    const parts = rawToken.split(':');
    if (parts.length !== 3) {
      return null;
    }

    const [ivHex, encrypted, signature] = parts;
    const derivedKey = deriveKey(key);

    // Verify HMAC signature
    const hmac = crypto.createHmac('sha256', derivedKey);
    hmac.update(`${ivHex}:${encrypted}`);
    const expectedSignature = hmac.digest('hex');

    if (!crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex'),
    )) {
      return null;
    }

    // Decrypt
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv(AES_ALGORITHM, derivedKey, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    const tokenData: VideoTokenData = JSON.parse(decrypted);

    // Check expiration
    if (Date.now() > tokenData.exp) {
      return null;
    }

    return {
      videoId: tokenData.videoId,
      userId: tokenData.userId,
      courseId: tokenData.courseId,
      lessonId: tokenData.lessonId,
    };
  } catch {
    return null;
  }
}
