import {
    describe,
    it,
    expect,
    vi,
    beforeEach
} from 'vitest';

import express from 'express';
import request from 'supertest';
import bcrypt from 'bcryptjs';

// Simular la base de datos.
vi.mock('../../src/db.js', () => ({
    prisma: {
        usuario: {
            findUnique: vi.fn(),
            create: vi.fn()
        }
    }
}));

// Configuración exclusiva de testing.
vi.mock('../../src/config.js', () => ({
    config: {
        jwtSecret: 'clave-exclusiva-de-testing',
        jwtExpiresIn: '1h'
    }
}));

import { prisma } from '../../src/db.js';
import authRouter from '../../src/routes/auth.js';

// Aplicación Express de pruebas.
const app = express();

app.use(express.json());
app.use('/api/auth', authRouter);

// Datos ficticios para el registro.
const datosRegistro = {
    email: 'nuevo@test.local',
    nombres: 'Usuario',
    apellidos: 'Prueba',
    password: 'Clave123!',
    rol: 'PARTICIPANTE'
};

describe('Pruebas de registro - CAPACITA', () => {

    beforeEach(() => {
        vi.resetAllMocks();

        // Por defecto, el correo no existe.
        prisma.usuario.findUnique
            .mockResolvedValue(null);

        // Simular la creación del usuario.
        prisma.usuario.create
            .mockImplementation(async ({ data }) => ({
                id: 1,
                ...data
            }));
    });

    it('CP14: Debe registrar un participante', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send(datosRegistro);

        expect(respuesta.status).toBe(201);

        expect(respuesta.body.usuario.email)
            .toBe(datosRegistro.email);

        expect(respuesta.body.usuario.rol)
            .toBe('PARTICIPANTE');

        expect(respuesta.body.usuario.passwordHash)
            .toBeUndefined();

        expect(respuesta.body.usuario.password)
            .toBeUndefined();

        expect(respuesta.body.token)
            .toBeUndefined();

        // Verificar que se almacena un hash.
        expect(prisma.usuario.create)
            .toHaveBeenCalledTimes(1);

        const datosGuardados =
            prisma.usuario.create.mock.calls[0][0].data;

        expect(datosGuardados.passwordHash)
            .not.toBe(datosRegistro.password);

        expect(
            await bcrypt.compare(
                datosRegistro.password,
                datosGuardados.passwordHash
            )
        ).toBe(true);
    });

    it('CP15: Debe registrar un capacitador', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                rol: 'CAPACITADOR'
            });

        expect(respuesta.status).toBe(201);

        expect(respuesta.body.usuario.rol)
            .toBe('CAPACITADOR');
    });

    it('CP16: Debe rechazar un correo duplicado', async () => {

        prisma.usuario.findUnique
            .mockResolvedValue({
                id: 1,
                email: datosRegistro.email
            });

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send(datosRegistro);

        expect(respuesta.status).toBe(409);

        expect(respuesta.body.error)
            .toBeDefined();

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP17: Debe rechazar un correo inválido', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                email: 'correo-invalido'
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP18: Debe rechazar nombres vacíos', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                nombres: ''
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP19: Debe rechazar apellidos vacíos', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                apellidos: ''
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP20: Debe rechazar contraseñas cortas', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                password: 'Ab1!'
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP21: Debe exigir una mayúscula', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                password: 'clave123!'
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP22: Debe exigir un número', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                password: 'ClaveSegura!'
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP23: Debe exigir un símbolo', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                password: 'Clave1234'
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP24: No debe permitir registrar administradores', async () => {

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send({
                ...datosRegistro,
                rol: 'ADMINISTRADOR'
            });

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.findUnique)
            .not.toHaveBeenCalled();

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

    it('CP25: Debe exigir la selección de un rol', async () => {

        const { rol, ...datosSinRol } = datosRegistro;

        const respuesta = await request(app)
            .post('/api/auth/registro')
            .send(datosSinRol);

        expect(respuesta.status).toBe(400);

        expect(prisma.usuario.create)
            .not.toHaveBeenCalled();
    });

});