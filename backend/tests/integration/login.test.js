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
import jwt from 'jsonwebtoken';

// Simular Prisma: no utiliza la base de datos real.
vi.mock('../../src/db.js', () => ({
    prisma: {
        usuario: {
            findUnique: vi.fn()
        }
    }
}));

// Configuración exclusiva para pruebas.
vi.mock('../../src/config.js', () => ({
    config: {
        jwtSecret: 'clave-exclusiva-de-testing',
        jwtExpiresIn: '1h'
    }
}));

import { prisma } from '../../src/db.js';
import authRouter from '../../src/routes/auth.js';

// Crear una aplicación Express para las pruebas.
const app = express();

app.use(express.json());
app.use('/api/auth', authRouter);

// Usuario ficticio.
const usuarioPrueba = {
    id: 1,
    email: 'usuario@test.local',
    nombres: 'Usuario',
    apellidos: 'Prueba',
    rol: 'PARTICIPANTE',
    passwordHash: bcrypt.hashSync('Clave123!', 4)
};

const credenciales = {
    email: usuarioPrueba.email,
    password: 'Clave123!',
    rol: 'PARTICIPANTE'
};

describe('Pruebas de login - CAPACITA', () => {

    beforeEach(() => {
        vi.resetAllMocks();
    });

    it('CP06: Debe iniciar sesión correctamente', async () => {

        prisma.usuario.findUnique
            .mockResolvedValue(usuarioPrueba);

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send(credenciales);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.token).toBeDefined();
        expect(respuesta.body.usuario.email)
            .toBe(usuarioPrueba.email);

        const payload = jwt.verify(
            respuesta.body.token,
            'clave-exclusiva-de-testing'
        );

        expect(payload.sub).toBe('1');
        expect(payload.rol).toBe('PARTICIPANTE');
    });

    it('CP07: Debe rechazar una contraseña incorrecta', async () => {

        prisma.usuario.findUnique
            .mockResolvedValue(usuarioPrueba);

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send({
                ...credenciales,
                password: 'Incorrecta123!'
            });

        expect(respuesta.status).toBe(401);
        expect(respuesta.body.error).toBeDefined();
        expect(respuesta.body.token).toBeUndefined();
    });

    it('CP08: Debe rechazar un usuario inexistente', async () => {

        prisma.usuario.findUnique
            .mockResolvedValue(null);

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send(credenciales);

        expect(respuesta.status).toBe(401);
        expect(respuesta.body.error).toBeDefined();
    });

    it('CP09: Debe rechazar un correo inválido', async () => {

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send({
                ...credenciales,
                email: 'correo-invalido'
            });

        expect(respuesta.status).toBe(400);
        expect(prisma.usuario.findUnique)
            .not.toHaveBeenCalled();
    });

    it('CP10: Debe rechazar una contraseña vacía', async () => {

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send({
                ...credenciales,
                password: ''
            });

        expect(respuesta.status).toBe(400);
        expect(prisma.usuario.findUnique)
            .not.toHaveBeenCalled();
    });

    it('CP11: Debe rechazar un rol incorrecto', async () => {

        prisma.usuario.findUnique
            .mockResolvedValue(usuarioPrueba);

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send({
                ...credenciales,
                rol: 'ADMINISTRADOR'
            });

        expect(respuesta.status).toBe(403);
        expect(respuesta.body.token).toBeUndefined();
    });

    it('CP12: Debe rechazar campos vacíos', async () => {

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send({});

        expect(respuesta.status).toBe(400);
        expect(prisma.usuario.findUnique)
            .not.toHaveBeenCalled();
    });

    it('CP13: No debe exponer el hash de la contraseña', async () => {

        prisma.usuario.findUnique
            .mockResolvedValue(usuarioPrueba);

        const respuesta = await request(app)
            .post('/api/auth/login')
            .send(credenciales);

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.usuario.passwordHash)
            .toBeUndefined();
        expect(respuesta.body.usuario.password)
            .toBeUndefined();
    });

});