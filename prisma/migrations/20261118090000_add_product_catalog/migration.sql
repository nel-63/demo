CREATE TABLE "ProductCatalog" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "normalizedName" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductCatalog_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductCatalog_normalizedName_key" ON "ProductCatalog"("normalizedName");
CREATE INDEX "ProductCatalog_isActive_idx" ON "ProductCatalog"("isActive");
CREATE INDEX "ProductCatalog_type_idx" ON "ProductCatalog"("type");
CREATE INDEX "ProductCatalog_name_idx" ON "ProductCatalog"("name");

ALTER TABLE "Product" ADD COLUMN "catalogId" TEXT;
CREATE INDEX "Product_catalogId_idx" ON "Product"("catalogId");
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_catalogId_fkey"
  FOREIGN KEY ("catalogId") REFERENCES "ProductCatalog"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- Reprise de l'existant : un produit de catalogue par nom déjà utilisé dans les passages
-- (seulement pour les types encore autorisés), puis rattachement des produits existants.
INSERT INTO "ProductCatalog" ("id", "name", "normalizedName", "type", "isActive", "updatedAt")
SELECT
  'pc_' || md5(norm),
  name,
  norm,
  type,
  true,
  CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT ON (norm) name, type, norm
  FROM (
    SELECT
      btrim(regexp_replace("name", '\s+', ' ', 'g')) AS name,
      "type" AS type,
      lower(btrim(regexp_replace(translate("name",
        'àâäáãçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ',
        'aaaaaceeeeiiiinooooouuuuyyAAAAACEEEEIIIINOOOOOUUUUY'),
        '\s+', ' ', 'g'))) AS norm,
      "createdAt"
    FROM "Product"
    WHERE "deletedAt" IS NULL
      AND "type" IN ('Agricole', 'Halieutiques', 'Locaux', 'Élevage', 'Ferrailles', 'Forestier')
      AND btrim("name") <> ''
  ) src
  ORDER BY norm, "createdAt" DESC
) dedup;

UPDATE "Product" p
SET "catalogId" = c."id"
FROM "ProductCatalog" c
WHERE c."normalizedName" = lower(btrim(regexp_replace(translate(p."name",
        'àâäáãçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ',
        'aaaaaceeeeiiiinooooouuuuyyAAAAACEEEEIIIINOOOOOUUUUY'),
        '\s+', ' ', 'g')))
  AND p."type" = c."type";
