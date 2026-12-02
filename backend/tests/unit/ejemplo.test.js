import { describe, it, expect } from 'vitest';

describe('Mis primeras pruebas unitarias', () => {

    it('Debe sumar dos números correctamente', () => {
        expect(2 + 3).toBe(5);
    });

    it('Debe comprobar que una condición es verdadera', () => {
        expect(10 > 5).toBe(true);
    });

    it('Debe comprobar una cadena de texto', () => {
        expect('CAPACITA').toBe('CAPACITA');
    });

});