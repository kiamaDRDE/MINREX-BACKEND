-- CreateTable
CREATE TABLE "translation_cache" (
    "id" UUID NOT NULL,
    "source_hash" VARCHAR(64) NOT NULL,
    "source_lang" VARCHAR(10) NOT NULL,
    "target_lang" VARCHAR(10) NOT NULL,
    "source_text" TEXT NOT NULL,
    "translated_text" TEXT NOT NULL,
    "provider" VARCHAR(40) NOT NULL DEFAULT 'libretranslate',
    "hit_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "translation_cache_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "translation_cache_target_lang_source_hash_idx" ON "translation_cache"("target_lang", "source_hash");

-- CreateIndex
CREATE UNIQUE INDEX "translation_cache_source_hash_source_lang_target_lang_key" ON "translation_cache"("source_hash", "source_lang", "target_lang");
