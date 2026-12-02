-- AlterTable
ALTER TABLE "capacitaciones" ADD COLUMN     "ciudad" TEXT;

-- Rellena la ciudad de las capacitaciones existentes con el último tramo de la dirección
-- ("Av. El Sol 450, Cusco" -> "Cusco"). Solo si ese tramo parece un nombre de lugar (sin números, corto);
-- en otro caso queda vacía y el docente puede completarla al editar.
UPDATE "capacitaciones" AS c
SET "ciudad" = s."ultimo"
FROM (
    SELECT "id", trim(split_part("direccion", ',', array_length(string_to_array("direccion", ','), 1))) AS "ultimo"
    FROM "capacitaciones"
    WHERE "direccion" LIKE '%,%'
) AS s
WHERE c."id" = s."id" AND s."ultimo" <> '' AND s."ultimo" !~ '[0-9]' AND length(s."ultimo") <= 30;

-- CreateTable
CREATE TABLE "favoritos" (
    "usuarioId" INTEGER NOT NULL,
    "capacitacionId" INTEGER NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favoritos_pkey" PRIMARY KEY ("usuarioId","capacitacionId")
);

-- CreateIndex
CREATE INDEX "favoritos_capacitacionId_idx" ON "favoritos"("capacitacionId");

-- AddForeignKey
ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favoritos" ADD CONSTRAINT "favoritos_capacitacionId_fkey" FOREIGN KEY ("capacitacionId") REFERENCES "capacitaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;
