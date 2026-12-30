import {
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';

import type { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { KnowledgeRetrieverService } from '../src/modules/chatbot/rag/knowledge-retriever.service.js';

describe('Phase 2 — Chatbot RAG Stopwords & Exact Matching (e2e-lite)', () => {
  it('T11.1/T20.2: French stopword "est" never matches protocol "ARRESTATION"', async () => {
    const prisma = {
      assistanceCategory: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'cat-arrestation',
            code: 'ARRESTATION_DETENTION',
            name: 'Arrestation et détention à l’étranger',
            shortName: 'Arrestation',
            categoryGroup: 'URGENCE',
            description: 'Assistance consulaire en cas d’arrestation ou garde à vue.',
            defaultUrgency: 'CRITICAL',
            defaultSlaHours: 2,
            icon: '⚖️',
            legalNotice: null,
            updatedAt: new Date('2026-12-01T00:00:00.000Z'),
            steps: [],
          },
        ]),
      },
    };

    const retriever = new KnowledgeRetrieverService(prisma as unknown as PrismaService);

    const results = await retriever.retrieveRelevantDocs(
      'Quelle est mon Ambassade de rattachement ?',
      3,
    );

    const arrestationHit = results.find(
      (r) => r.protocolMeta?.code === 'ARRESTATION_DETENTION',
    );
    expect(arrestationHit).toBeUndefined();
  });
});
