import { afterEach, describe, expect, it } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import {
  ASSOCIATION_DOCUMENT_MAX_BYTES,
  AssociationDocumentStorageService,
} from './association-document-storage.service.js';

const VALID_ASSOC_ID = '11111111-2222-3333-4444-555555555555';
const PDF_BUFFER = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

describe('AssociationDocumentStorageService', () => {
  const storage = new AssociationDocumentStorageService();
  const createdKeys: string[] = [];

  afterEach(async () => {
    for (const key of createdKeys.splice(0, createdKeys.length)) {
      await storage.remove(key);
    }
  });

  it('stores, reads and removes a valid PDF document', async () => {
    const stored = await storage.store(VALID_ASSOC_ID, {
      originalname: 'statuts-officiels.pdf',
      mimetype: 'application/pdf',
      size: PDF_BUFFER.length,
      buffer: PDF_BUFFER,
    });
    createdKeys.push(stored.storageKey);

    expect(stored.storageKey).toMatch(
      new RegExp(`^${VALID_ASSOC_ID}/[0-9a-f-]+\\.pdf$`),
    );
    expect(stored.mimeType).toBe('application/pdf');
    expect(stored.fileSize).toBe(PDF_BUFFER.length);

    const content = await storage.read(stored.storageKey);
    expect(content.equals(PDF_BUFFER)).toBe(true);

    await storage.remove(stored.storageKey);
    await expect(storage.read(stored.storageKey)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('accepts valid PNG and JPEG images', async () => {
    const pngStored = await storage.store(VALID_ASSOC_ID, {
      originalname: 'recepisse.png',
      mimetype: 'image/png',
      size: PNG_BUFFER.length,
      buffer: PNG_BUFFER,
    });
    createdKeys.push(pngStored.storageKey);
    expect(pngStored.mimeType).toBe('image/png');

    const jpgStored = await storage.store(VALID_ASSOC_ID, {
      originalname: 'scan.jpg',
      mimetype: 'image/jpeg',
      size: JPEG_BUFFER.length,
      buffer: JPEG_BUFFER,
    });
    createdKeys.push(jpgStored.storageKey);
    expect(jpgStored.mimeType).toBe('image/jpeg');
  });

  it('rejects a spoofed PDF (text content with .pdf extension)', async () => {
    const fakePdf = Buffer.from('<html><script>alert(1)</script></html>');
    await expect(
      storage.store(VALID_ASSOC_ID, {
        originalname: 'malicious.pdf',
        mimetype: 'application/pdf',
        size: fakePdf.length,
        buffer: fakePdf,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects mismatched extension vs binary magic bytes (PNG renamed to .pdf)', async () => {
    await expect(
      storage.store(VALID_ASSOC_ID, {
        originalname: 'renamed.pdf',
        mimetype: 'application/pdf',
        size: PNG_BUFFER.length,
        buffer: PNG_BUFFER,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects files exceeding 5 MiB', async () => {
    const oversized = Buffer.alloc(ASSOCIATION_DOCUMENT_MAX_BYTES + 1, 0x20);
    PDF_BUFFER.copy(oversized, 0);

    await expect(
      storage.store(VALID_ASSOC_ID, {
        originalname: 'huge.pdf',
        mimetype: 'application/pdf',
        size: oversized.length,
        buffer: oversized,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects path traversal on read and invalid association UUID on store', async () => {
    await expect(storage.read('../census/secret.pdf')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      storage.store('not-a-uuid', {
        originalname: 'statuts.pdf',
        mimetype: 'application/pdf',
        size: PDF_BUFFER.length,
        buffer: PDF_BUFFER,
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
