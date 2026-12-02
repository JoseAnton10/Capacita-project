-- CreateEnum
CREATE TYPE "Nivel" AS ENUM ('BASICO', 'INTERMEDIO', 'AVANZADO');

-- AlterTable
ALTER TABLE "capacitaciones" ADD COLUMN     "nivel" "Nivel" NOT NULL DEFAULT 'BASICO',
ADD COLUMN     "tema" TEXT;
