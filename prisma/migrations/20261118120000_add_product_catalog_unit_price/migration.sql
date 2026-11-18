-- Prix officiel du produit, en MGA par kg. Les produits déjà repris dans le catalogue
-- démarrent à 0 : l'administrateur doit renseigner leur prix.
ALTER TABLE "ProductCatalog"
  ADD COLUMN "unitPrice" DECIMAL(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'MGA';
