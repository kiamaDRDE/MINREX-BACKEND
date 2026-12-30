import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, isAbsolute, join, resolve as pathResolve, sep } from 'node:path';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function detectMimeTypeFromMagicBytes(buffer: Buffer): string | null {
  if (!buffer || buffer.length < 4) {
    return null;
  }

  // PDF: %PDF-
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

function extensionMatchesMime(extension: string, mimeType: string): boolean {
  switch (mimeType) {
    case 'application/pdf':
      return extension === '.pdf';
    case 'image/jpeg':
      return extension === '.jpg' || extension === '.jpeg';
    case 'image/png':
      return extension === '.png';
    case 'image/webp':
      return extension === '.webp';
    default:
      return false;
  }
}

interface StoredFile {
  storageKey: string;
}

@Injectable()
export class CensusDocumentStorageService {
  private readonly baseDirectory = pathResolve(
    process.cwd(),
    'storage',
    'census',
  );

  async store(
    censusRecordId: string,
    file: {
      originalname: string;
      buffer: Buffer;
    },
  ): Promise<StoredFile> {
    if (!UUID_PATTERN.test(censusRecordId)) {
      throw new BadRequestException('Invalid census record identifier.');
    }

    const extension = extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new BadRequestException(
        `Unsupported document file extension "${extension || 'none'}". Allowed: PDF, JPG, JPEG, PNG, WEBP.`,
      );
    }

    const detectedMimeType = detectMimeTypeFromMagicBytes(file.buffer);
    if (!detectedMimeType || !ALLOWED_MIME_TYPES.has(detectedMimeType)) {
      throw new BadRequestException(
        'Le contenu binaire du fichier ne correspond pas à un document PDF ou image autorisé.',
      );
    }

    if (!extensionMatchesMime(extension, detectedMimeType)) {
      throw new BadRequestException(
        'Le contenu du fichier ne correspond pas à son extension.',
      );
    }

    const recordDirectory = this.ensureWithinBase(
      join(this.baseDirectory, censusRecordId),
    );

    await mkdir(recordDirectory, { recursive: true });

    const filename = `${randomUUID()}${extension}`;
    const absolutePath = this.ensureWithinBase(join(recordDirectory, filename));

    await writeFile(absolutePath, file.buffer);

    return {
      storageKey: `${censusRecordId}/${filename}`,
    };
  }

  async read(storageKey: string) {
    const absolutePath = this.resolve(storageKey);

    try {
      await access(absolutePath);
    } catch {
      throw new NotFoundException('Stored document file not found.');
    }

    return readFile(absolutePath);
  }

  async remove(storageKey: string) {
    const absolutePath = this.resolve(storageKey);

    try {
      await unlink(absolutePath);
    } catch {
      // File may already be absent.
    }
  }

  private resolve(storageKey: string): string {
    if (
      !storageKey ||
      storageKey.includes('\0') ||
      storageKey.includes('..') ||
      isAbsolute(storageKey)
    ) {
      throw new NotFoundException('Invalid storage key.');
    }

    return this.ensureWithinBase(pathResolve(this.baseDirectory, storageKey));
  }

  private ensureWithinBase(candidatePath: string): string {
    const normalizedCandidate = pathResolve(candidatePath);
    const basePrefix = this.baseDirectory.endsWith(sep)
      ? this.baseDirectory
      : `${this.baseDirectory}${sep}`;

    if (
      normalizedCandidate !== this.baseDirectory &&
      !normalizedCandidate.startsWith(basePrefix)
    ) {
      throw new NotFoundException('Invalid storage path.');
    }

    return normalizedCandidate;
  }
}