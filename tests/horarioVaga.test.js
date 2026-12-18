// RN-015: a vaga começa entre 07:00 e 22:00 (inclusive), no horário de Brasília, também pela API.
jest.mock('../src/services/notificacaoService');
jest.mock('../src/config/bancoDeDados', () => ({
    disciplina: { findUnique: async () => ({ id: 1, status: 'aprovada', id_criador: null }) },
    monitoria: {
        create: jest.fn(),
        createMany: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn()
    },
    agendamento: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        groupBy: jest.fn().mockResolvedValue([])
    },
    $transaction: jest.fn(),
    $queryRaw: jest.fn()
}));

const request = require('supertest');
const prisma = require('../src/config/bancoDeDados');
const app = require('../src/app');
const { gerarToken } = require('./helpers/token');
const { emDias } = require('./helpers/horario');
const { dentroDoHorarioDasVagas } = require('../src/utils/horarioVaga');

const MENSAGEM = 'A vaga deve começar entre 07:00 e 22:00.';
const tokenMonitor = gerarToken({ id: 10, tipo: 'monitor' });

beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((fn) => fn(prisma));
    prisma.monitoria.findFirst.mockResolvedValue(null);
    prisma.monitoria.create.mockImplementation(async ({ data }) => ({ id: 1, ...data }));
});

describe('dentroDoHorarioDasVagas', () => {
    it.each([
        ['2026-12-20T10:00:00.000Z', true], // 07:00 em Brasília
        ['2026-12-20T09:59:00.000Z', false], // 06:59
        ['2026-12-21T01:00:00.000Z', true], // 22:00
        ['2026-12-21T01:01:00.000Z', false], // 22:01
        ['2026-12-21T01:00:30.000Z', false], // 22:00:30
        ['2026-12-20T17:43:00.000Z', true], // 14:43
        ['2026-12-21T05:00:00.000Z', false], // 02:00
        ['não é data', false]
    ])('%s → %s', (iso, esperado) => {
        expect(dentroDoHorarioDasVagas(iso)).toBe(esperado);
    });
});

describe('POST /monitorias com a faixa de horário', () => {
    const criar = (horario, extra = {}) =>
        request(app)
            .post('/monitorias')
            .set('Cookie', `monipro_sessao=${tokenMonitor}`)
            .send({ id_disciplina: 1, horario: horario.toISOString(), local: 'Sala 1', ...extra });

    it.each([
        [7, 0],
        [22, 0]
    ])('aceita %i:%i (limites inclusive)', async (hora, minuto) => {
        expect((await criar(emDias(3, hora, minuto))).status).toBe(201);
    });

    it.each([
        [6, 59],
        [22, 1],
        [2, 0]
    ])('recusa %i:%i com 400 no campo horario, sem gravar', async (hora, minuto) => {
        const resposta = await criar(emDias(3, hora, minuto));

        expect(resposta.status).toBe(400);
        expect(resposta.body.campos.horario).toBe(MENSAGEM);
        expect(prisma.monitoria.create).not.toHaveBeenCalled();
    });

    it('recusa a vaga semanal fora da faixa antes de gerar as datas', async () => {
        const ate = emDias(30).toISOString().slice(0, 10);
        const resposta = await criar(emDias(3, 23), {
            repeticao: { frequencia: 'semanal', ate }
        });

        expect(resposta.status).toBe(400);
        expect(resposta.body.campos.horario).toBe(MENSAGEM);
        expect(prisma.monitoria.createMany).not.toHaveBeenCalled();
    });
});

describe('PATCH /monitorias/:id com a faixa de horário', () => {
    const vagaNoBanco = (extra = {}) => ({
        id: 7,
        id_monitor: 10,
        horario: emDias(3),
        local: 'Sala 12',
        status: 'ativa',
        capacidade: 3,
        modalidade: 'presencial',
        link: null,
        ...extra
    });
    const editar = (corpo) =>
        request(app)
            .patch('/monitorias/7')
            .set('Cookie', `monipro_sessao=${tokenMonitor}`)
            .send(corpo);

    it('recusa mudar para um horário fora da faixa', async () => {
        prisma.$queryRaw.mockResolvedValue([vagaNoBanco()]);

        const resposta = await editar({ horario: emDias(5, 23).toISOString() });

        expect(resposta.status).toBe(400);
        expect(resposta.body.campos.horario).toBe(MENSAGEM);
        expect(prisma.monitoria.update).not.toHaveBeenCalled();
    });

    it('vaga antiga fora da faixa continua editável nos outros campos', async () => {
        const vaga = vagaNoBanco({ horario: emDias(3, 23) });
        prisma.$queryRaw.mockResolvedValue([vaga]);
        prisma.monitoria.update.mockImplementation(({ data }) => ({ id: 7, ...data }));

        const resposta = await editar({ horario: vaga.horario.toISOString(), local: 'Sala 30' });

        expect(resposta.status).toBe(200);
        expect(prisma.monitoria.update.mock.calls[0][0].data).toEqual({ local: 'Sala 30' });
    });
});
