import { describe, it, expect } from 'vitest';
import { validarHorario } from '../../src/lib/validarHorario.js';

describe('Validación de horarios de capacitación', () => {

    it('CP01: Debe aceptar un horario válido', () => {
        expect(validarHorario(
            '2026-12-10T08:00:00',
            '2026-12-10T10:00:00'
        )).toBe(true);
    });

    it('CP02: Debe rechazar un horario invertido', () => {
        expect(validarHorario(
            '2026-12-10T10:00:00',
            '2026-12-10T08:00:00'
        )).toBe(false);
    });

    it('CP03: Debe rechazar horarios iguales', () => {
        expect(validarHorario(
            '2026-12-10T08:00:00',
            '2026-12-10T08:00:00'
        )).toBe(false);
    });

    it('CP04: Debe rechazar fechas inválidas', () => {
        expect(validarHorario(
            'fecha-invalida',
            '2026-12-10T10:00:00'
        )).toBe(false);
    });

    it('CP05: Debe rechazar horarios vacíos', () => {
        expect(validarHorario('', '')).toBe(false);
    });

});