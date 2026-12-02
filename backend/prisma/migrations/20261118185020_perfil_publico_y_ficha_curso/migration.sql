-- CreateEnum
CREATE TYPE "TipoOrganizador" AS ENUM ('PERSONA', 'INSTITUCION');

-- AlterTable
ALTER TABLE "capacitaciones" ADD COLUMN     "incluye" TEXT,
ADD COLUMN     "invitados" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "preguntasFrecuentes" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "requisitos" TEXT,
ADD COLUMN     "resumen" TEXT;

-- AlterTable
ALTER TABLE "sesiones" ADD COLUMN     "titulo" TEXT;

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "biografia" TEXT,
ADD COLUMN     "foto" TEXT,
ADD COLUMN     "nombreOrganizacion" TEXT,
ADD COLUMN     "tipoOrganizador" "TipoOrganizador" NOT NULL DEFAULT 'PERSONA';
