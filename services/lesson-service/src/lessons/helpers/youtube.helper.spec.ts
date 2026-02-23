import {
  extractYoutubeVideoId,
  encryptVideoId,
  decryptVideoId,
  generateVideoToken,
  verifyVideoToken,
  generateEmbedUrl,
  VideoTokenPayload,
} from './youtube.helper';

describe('YouTube Helpers', () => {
  // ─── extractYoutubeVideoId ─────────────────────────────────────────────

  describe('extractYoutubeVideoId', () => {
    const VALID_VIDEO_ID = 'dQw4w9WgXcQ';

    it('should return null for empty string', () => {
      expect(extractYoutubeVideoId('')).toBeNull();
    });

    it('should return null for null/undefined input', () => {
      expect(extractYoutubeVideoId(null as any)).toBeNull();
      expect(extractYoutubeVideoId(undefined as any)).toBeNull();
    });

    it('should extract from standard youtube.com/watch URL', () => {
      expect(
        extractYoutubeVideoId(`https://www.youtube.com/watch?v=${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from youtube.com/watch without www', () => {
      expect(
        extractYoutubeVideoId(`https://youtube.com/watch?v=${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from youtube.com/watch with extra params', () => {
      expect(
        extractYoutubeVideoId(
          `https://www.youtube.com/watch?v=${VALID_VIDEO_ID}&t=42s&list=PLabc`,
        ),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from short youtu.be URL', () => {
      expect(
        extractYoutubeVideoId(`https://youtu.be/${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from embed URL', () => {
      expect(
        extractYoutubeVideoId(`https://www.youtube.com/embed/${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from /v/ URL', () => {
      expect(
        extractYoutubeVideoId(`https://www.youtube.com/v/${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from shorts URL', () => {
      expect(
        extractYoutubeVideoId(`https://www.youtube.com/shorts/${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from mobile URL (m.youtube.com)', () => {
      expect(
        extractYoutubeVideoId(`https://m.youtube.com/watch?v=${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from nocookie domain', () => {
      expect(
        extractYoutubeVideoId(
          `https://www.youtube-nocookie.com/embed/${VALID_VIDEO_ID}`,
        ),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should extract from URL without https (http)', () => {
      expect(
        extractYoutubeVideoId(`http://www.youtube.com/watch?v=${VALID_VIDEO_ID}`),
      ).toBe(VALID_VIDEO_ID);
    });

    it('should return plain 11-char video ID as-is', () => {
      expect(extractYoutubeVideoId(VALID_VIDEO_ID)).toBe(VALID_VIDEO_ID);
    });

    it('should handle video ID with dashes and underscores', () => {
      const specialId = 'a-B_c1234-_';
      expect(extractYoutubeVideoId(specialId)).toBe(specialId);
    });

    it('should return null for invalid URL', () => {
      expect(extractYoutubeVideoId('https://example.com/video')).toBeNull();
    });

    it('should return null for short non-ID strings', () => {
      expect(extractYoutubeVideoId('abc')).toBeNull();
    });

    it('should trim whitespace from input', () => {
      expect(
        extractYoutubeVideoId(`  https://youtu.be/${VALID_VIDEO_ID}  `),
      ).toBe(VALID_VIDEO_ID);
    });
  });

  // ─── generateEmbedUrl ─────────────────────────────────────────────────

  describe('generateEmbedUrl', () => {
    it('should generate a youtube-nocookie embed URL', () => {
      const url = generateEmbedUrl('dQw4w9WgXcQ');
      expect(url).toBe(
        'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&modestbranding=1&autoplay=0',
      );
    });
  });

  // ─── encryptVideoId / decryptVideoId ──────────────────────────────────

  describe('encryptVideoId / decryptVideoId', () => {
    const TEST_KEY = 'my-super-secret-encryption-key-for-tests';
    const VIDEO_ID = 'dQw4w9WgXcQ';

    it('should encrypt and decrypt a video ID roundtrip', () => {
      const encrypted = encryptVideoId(VIDEO_ID, TEST_KEY);
      const decrypted = decryptVideoId(encrypted, TEST_KEY);
      expect(decrypted).toBe(VIDEO_ID);
    });

    it('should produce different ciphertexts for the same input (random IV)', () => {
      const encrypted1 = encryptVideoId(VIDEO_ID, TEST_KEY);
      const encrypted2 = encryptVideoId(VIDEO_ID, TEST_KEY);
      expect(encrypted1).not.toBe(encrypted2);
    });

    it('should produce iv:encrypted format', () => {
      const encrypted = encryptVideoId(VIDEO_ID, TEST_KEY);
      const parts = encrypted.split(':');
      expect(parts).toHaveLength(2);
      // IV should be 32 hex chars (16 bytes)
      expect(parts[0]).toHaveLength(32);
    });

    it('should throw for invalid encrypted format', () => {
      expect(() => decryptVideoId('not-valid-format', TEST_KEY)).toThrow();
    });

    it('should throw when decrypting with wrong key', () => {
      const encrypted = encryptVideoId(VIDEO_ID, TEST_KEY);
      expect(() => decryptVideoId(encrypted, 'wrong-key-value')).toThrow();
    });

    it('should handle empty string video ID', () => {
      const encrypted = encryptVideoId('', TEST_KEY);
      const decrypted = decryptVideoId(encrypted, TEST_KEY);
      expect(decrypted).toBe('');
    });
  });

  // ─── generateVideoToken / verifyVideoToken ────────────────────────────

  describe('generateVideoToken / verifyVideoToken', () => {
    const TEST_KEY = 'test-video-token-secret-key-12345';

    const tokenPayload: VideoTokenPayload = {
      videoId: 'dQw4w9WgXcQ',
      userId: 'user-123',
      courseId: 'course-456',
      lessonId: 'lesson-789',
    };

    it('should generate and verify a valid token', () => {
      const token = generateVideoToken(tokenPayload, TEST_KEY);
      const result = verifyVideoToken(token, TEST_KEY);

      expect(result).not.toBeNull();
      expect(result!.videoId).toBe('dQw4w9WgXcQ');
      expect(result!.userId).toBe('user-123');
      expect(result!.courseId).toBe('course-456');
      expect(result!.lessonId).toBe('lesson-789');
    });

    it('should return a base64url-encoded string', () => {
      const token = generateVideoToken(tokenPayload, TEST_KEY);
      // Base64url should not contain +, /, or = padding
      expect(token).not.toMatch(/[+/=]/);
    });

    it('should return null for expired token', () => {
      // Generate a token that expires in 1ms
      const token = generateVideoToken(tokenPayload, TEST_KEY, 1);

      // Wait for it to expire
      const start = Date.now();
      while (Date.now() - start < 10) {
        // busy-wait
      }

      const result = verifyVideoToken(token, TEST_KEY);
      expect(result).toBeNull();
    });

    it('should return null for tampering with token', () => {
      const token = generateVideoToken(tokenPayload, TEST_KEY);
      // Tamper with the token
      const tampered = token.substring(0, token.length - 3) + 'XYZ';
      const result = verifyVideoToken(tampered, TEST_KEY);
      expect(result).toBeNull();
    });

    it('should return null for wrong key', () => {
      const token = generateVideoToken(tokenPayload, TEST_KEY);
      const result = verifyVideoToken(token, 'wrong-key');
      expect(result).toBeNull();
    });

    it('should return null for empty/invalid token', () => {
      expect(verifyVideoToken('', TEST_KEY)).toBeNull();
      expect(verifyVideoToken('invalid-token', TEST_KEY)).toBeNull();
    });

    it('should generate tokens with custom expiry', () => {
      const ONE_HOUR = 60 * 60 * 1000;
      const token = generateVideoToken(tokenPayload, TEST_KEY, ONE_HOUR);
      const result = verifyVideoToken(token, TEST_KEY);
      expect(result).not.toBeNull();
      expect(result!.videoId).toBe('dQw4w9WgXcQ');
    });

    it('should generate different tokens each time (random IV)', () => {
      const token1 = generateVideoToken(tokenPayload, TEST_KEY);
      const token2 = generateVideoToken(tokenPayload, TEST_KEY);
      expect(token1).not.toBe(token2);
    });
  });
});
