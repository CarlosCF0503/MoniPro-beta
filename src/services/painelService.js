// src/services/painelService.js
// Plano 7 (RF-022): painel da coordenação. Indicadores do semestre, tabela de monitores e o
// registro de auditoria. Só leitura neste PR; as ações (assinar e revogar certificados, revisar
// disciplinas) entram nos próximos e gravam a auditoria com `registrar`.

const painelRepository = require('../repositories/painelRepository');
const certificadoRepository = require('../repositories/certificadoRepository');
const agendamentoRepository = require('../repositories/agendamentoRepository');
const recursoService = require('./recursoService');
const avaliacaoRepository = require('../repositories/avaliacaoRepository');
const { MINIMO_MEDIA } = require('../utils/avaliacao');
const { enviarSemEsperar } = require('./email');
const { ErroAplicacao, ErroNaoEncontrado } = require('../utils/erros');
const logger = require('../utils/logger');
const { periodoDe, limitesDoPeriodo, nomeDoPeriodo, periodoAnterior } = require('../utils/periodo');
const { resumirSemestre, resumirMonitores } = require('../utils/painelCoordenacao');
const { calcularRestricao, DIAS_CONSULTA } = require('../utils/restricao');
const { maisParecida } = require('../utils/semelhancaDisciplina');

const DIA = 24 * 60 * 60 * 1000;
// Motivo da revogação: aparece para o monitor no e-mail e fica no certificado
const MOTIVO_MIN = 10;
const MOTIVO_MAX = 300;
// Quantos semestres aparecem no seletor (o atual e os anteriores)
const SEMESTRES_NO_SELETOR = 4;

function janela(periodo, agora) {
    const { inicio, fim } = limitesDoPeriodo(periodo);
    return { inicio, fim, ate: fim < agora ? fim : agora };
}

/** Quantos alunos estão bloqueados agora pela regra de faltas. */
function contarBloqueados(ausencias, agora) {
    const porAluno = new Map();
    for (const a of ausencias) {
        if (!porAluno.has(a.id_aluno)) porAluno.set(a.id_aluno, []);
        porAluno.get(a.id_aluno).push(a.ausente_em);
    }
    let bloqueados = 0;
    for (const datas of porAluno.values()) if (calcularRestricao(datas, agora)) bloqueados += 1;
    return bloqueados;
}

function semestresDoSeletor(agora) {
    const lista = [periodoDe(agora)];
    while (lista.length < SEMESTRES_NO_SELETOR)
        lista.push(periodoAnterior(lista[lista.length - 1]));
    return lista;
}

const horasTexto = (min) => {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
};
const codigoLegivel = (c) => c.match(/.{1,4}/g).join('-');

/** Linha da lista de certificados do painel. */
function linhaCertificado(c) {
    return {
        id: c.id,
        monitor: c.usuario.nome_completo,
        codigo: c.codigo,
        periodo: c.periodo,
        carga_minutos: c.carga_minutos,
        sessoes:
            c.snapshot && Number.isInteger(c.snapshot.sessoes_total)
                ? c.snapshot.sessoes_total
                : null,
        emitido_em: c.emitido_em,
        assinado_em: c.assinado_em,
        assinante: c.assinante_nome
    };
}

/** 404 para inexistente; 409 para o que não pode mais mudar. */
function exigirValido(c, acao) {
    if (!c) throw new ErroNaoEncontrado('Declaração não encontrada.');
    if (c.situacao === 'revogado') throw new ErroAplicacao('Esta declaração já foi revogada.', 409);
    if (acao === 'assinar' && c.situacao === 'substituido')
        throw new ErroAplicacao(
            'Esta declaração foi substituída por uma emitida depois. Assine a mais recente.',
            409
        );
    if (acao === 'assinar' && c.assinado_em)
        throw new ErroAplicacao('Esta declaração já foi assinada.', 409);
}

function avisarTitular(contato, modelo, c, extra) {
    if (!contato) return;
    enviarSemEsperar({
        para: contato.email,
        modelo,
        dados: {
            nome: contato.nome,
            semestre: nomeDoPeriodo(c.periodo),
            carga_minutos: c.carga_minutos,
            codigo: codigoLegivel(c.codigo),
            ...extra
        }
    });
}

async function exigirPendente(id, tx) {
    const d = await painelRepository.buscarDisciplina(id, tx);
    if (!d) throw new ErroNaoEncontrado('Disciplina não encontrada.');
    if (d.status !== 'pendente') throw new ErroAplicacao('Esta disciplina já foi aprovada.', 409);
    return d;
}

/** Avisa o monitor que criou a disciplina (sem e-mail se a conta foi excluída). */
async function avisarCriador(d, modelo, dados) {
    if (!d.id_criador) return;
    const contato = await painelRepository.contatoDoUsuario(d.id_criador);
    if (contato)
        enviarSemEsperar({ para: contato.email, modelo, dados: { nome: contato.nome, ...dados } });
}

/** Linha das listas de faltas do painel. */
function linhaInscricao(a) {
    return {
        id: a.id,
        aluno: a.aluno.nome_completo,
        monitor: a.monitoria.monitor.nome_completo,
        disciplina: a.monitoria.disciplina.nome,
        horario: a.monitoria.horario,
        ausente_em: a.ausente_em,
        aluno_confirmou: Boolean(a.presenca_aluno_em)
    };
}

const dataCurtaBr = (d) =>
    new Date(d).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        timeZone: 'America/Sao_Paulo'
    });

class PainelService {
    async resumo(periodo, agora = new Date()) {
        const p = periodo || periodoDe(agora);
        const anterior = periodoAnterior(p);
        const atual = janela(p, agora);
        const antes = janela(anterior, agora);
        // O semestre que ainda não começou não tem vaga para buscar
        const vazio = (j) => j.inicio >= j.ate;
        const [vagas, vagasAntes, ausencias] = await Promise.all([
            vazio(atual) ? [] : painelRepository.buscarVagas(atual.inicio, atual.ate),
            vazio(antes) ? [] : painelRepository.buscarVagas(antes.inicio, antes.ate),
            painelRepository.buscarAusencias(new Date(agora.getTime() - DIAS_CONSULTA * DIA))
        ]);
        const r = resumirSemestre(vagas, { inicio: atual.inicio, fim: atual.fim, agora });
        const a = resumirSemestre(vagasAntes, { inicio: antes.inicio, fim: antes.fim, agora });
        return {
            periodo: p,
            rotulo_periodo: nomeDoPeriodo(p),
            periodos: semestresDoSeletor(agora),
            periodo_anterior: anterior,
            atualizado_em: agora.toISOString(),
            ...r,
            inscricoes: { ...r.inscricoes, bloqueados: contarBloqueados(ausencias, agora) },
            anterior: a.sessoes
                ? {
                      sessoes: a.sessoes,
                      minutos: a.minutos,
                      alunos: a.alunos,
                      taxa_presenca: a.taxa_presenca
                  }
                : null
        };
    }

    async monitores(periodo, agora = new Date()) {
        const p = periodo || periodoDe(agora);
        const j = janela(p, agora);
        if (j.inicio >= j.ate) return [];
        const [vagas, comCertificado, medias] = await Promise.all([
            painelRepository.buscarVagas(j.inicio, j.ate),
            painelRepository.monitoresComCertificado(p),
            avaliacaoRepository.mediasPorMonitor(j.inicio, j.ate)
        ]);
        // Plano 6: média do semestre (só as visíveis; com menos de 3, sem média)
        return resumirMonitores(vagas, { fim: j.fim, agora, comCertificado }).map((m) => {
            const a = medias.get(m.id);
            return {
                ...m,
                avaliacao: {
                    total: a ? a.total : 0,
                    media:
                        a && a.total >= MINIMO_MEDIA
                            ? Math.round((a.soma / a.total) * 10) / 10
                            : null
                }
            };
        });
    }

    /** pendente: válidos sem assinatura (todos os semestres); assinado: do semestre pedido. */
    async certificados(situacao, periodo, agora = new Date()) {
        const p = situacao === 'assinado' ? periodo || periodoDe(agora) : undefined;
        const linhas = await painelRepository.listarCertificados({ situacao, periodo: p });
        return linhas.map(linhaCertificado);
    }

    /** As sessões que entraram na carga, como foram guardadas na emissão. */
    async sessoesDoCertificado(id) {
        const c = await painelRepository.buscarCertificado(id);
        if (!c) throw new ErroNaoEncontrado('Declaração não encontrada.');
        const sessoes = (c.snapshot.sessoes || []).map((s) => ({
            data: s.data,
            disciplina: s.disciplina,
            minutos: s.minutos
        }));
        return { ...linhaCertificado(c), sessoes };
    }

    /**
     * Assinatura da coordenação: o certificado continua o mesmo (mesmo código), só passa a
     * mostrar quem assinou e quando. Grava a auditoria na mesma transação e avisa o monitor.
     */
    async assinarCertificado(id, coordenador, agora = new Date()) {
        const { c, registro } = await painelRepository.emTransacao(async (tx) => {
            const c = await painelRepository.buscarCertificado(id, tx);
            exigirValido(c, 'assinar');
            const n = await painelRepository.assinarCertificado(
                id,
                { idAssinante: coordenador.id, nome: coordenador.nome, quando: agora },
                tx
            );
            if (!n)
                throw new ErroAplicacao(
                    'Esta declaração acabou de mudar. Recarregue o painel.',
                    409
                );
            const registro = await painelRepository.registrar(
                {
                    id_usuario: coordenador.id,
                    acao: 'assinar_certificado',
                    alvo: `certificado:${id}`,
                    descricao: `Assinou a declaração de ${c.usuario.nome_completo} (${c.periodo}, ${horasTexto(c.carga_minutos)})`
                },
                tx
            );
            return { c, registro };
        });
        logger.info({ id_certificado: id, id_coordenador: coordenador.id }, 'Certificado assinado');
        avisarTitular(
            await painelRepository.contatoDoUsuario(c.id_usuario),
            'certificado-assinado',
            c,
            {
                assinante: coordenador.nome
            }
        );
        return {
            certificado: {
                ...linhaCertificado(c),
                assinado_em: agora,
                assinante: coordenador.nome
            },
            registro: { ...registro, usuario: coordenador.nome }
        };
    }

    /**
     * Revogação pelo painel (substitui o script no dia a dia). Vale para o válido, assinado ou
     * não, e para o substituído. O monitor pode emitir outro depois (decisão de 21/11).
     */
    async revogarCertificado(id, motivoDigitado, coordenador, agora = new Date()) {
        const motivo = String(motivoDigitado || '').trim();
        if (motivo.length < MOTIVO_MIN || motivo.length > MOTIVO_MAX)
            throw new ErroAplicacao(
                `Escreva o motivo com ${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres. Ele aparece para o monitor.`,
                400
            );
        const { c, registro } = await painelRepository.emTransacao(async (tx) => {
            const c = await painelRepository.buscarCertificado(id, tx);
            exigirValido(c, 'revogar');
            const n = await certificadoRepository.revogar(id, motivo, agora, tx);
            if (!n) throw new ErroAplicacao('Esta declaração acabou de ser revogada.', 409);
            const registro = await painelRepository.registrar(
                {
                    id_usuario: coordenador.id,
                    acao: 'revogar_certificado',
                    alvo: `certificado:${id}`,
                    descricao:
                        `Revogou a declaração de ${c.usuario.nome_completo} (${c.periodo}): ${motivo}`.slice(
                            0,
                            300
                        )
                },
                tx
            );
            return { c, registro };
        });
        logger.info(
            { id_certificado: id, id_coordenador: coordenador.id },
            'Certificado revogado pela coordenação'
        );
        avisarTitular(
            await painelRepository.contatoDoUsuario(c.id_usuario),
            'certificado-revogado',
            c,
            { motivo }
        );
        return { registro: { ...registro, usuario: coordenador.nome } };
    }

    /** Pendentes para revisar, cada uma com a aprovada mais parecida, e a lista das aprovadas. */
    async disciplinasPendentes() {
        const [pendentes, aprovadas] = await Promise.all([
            painelRepository.listarDisciplinasPendentes(),
            painelRepository.listarDisciplinasAprovadas()
        ]);
        return {
            disciplinas: pendentes.map((d) => ({
                id: d.id,
                nome: d.nome,
                criada_em: d.criada_em,
                criador: d.criador,
                vagas: d.vagas,
                parecida: maisParecida(d.nome, aprovadas)
            })),
            aprovadas
        };
    }

    /** Publica a disciplina para os alunos. */
    async aprovarDisciplina(id, coordenador) {
        const { d, registro } = await painelRepository.emTransacao(async (tx) => {
            const d = await exigirPendente(id, tx);
            if (!(await painelRepository.aprovarDisciplina(id, tx)))
                throw new ErroAplicacao(
                    'Esta disciplina acabou de ser revisada. Recarregue o painel.',
                    409
                );
            const registro = await painelRepository.registrar(
                {
                    id_usuario: coordenador.id,
                    acao: 'aprovar_disciplina',
                    alvo: `disciplina:${id}`,
                    descricao: `Aprovou a disciplina "${d.nome}"`.slice(0, 300)
                },
                tx
            );
            return { d, registro };
        });
        logger.info({ id_disciplina: id, id_coordenador: coordenador.id }, 'Disciplina aprovada');
        avisarCriador(d, 'disciplina-aprovada', { disciplina: d.nome });
        return { registro: { ...registro, usuario: coordenador.nome } };
    }

    /**
     * Junta a pendente numa aprovada: vagas e pontos passam para ela, na mesma transação, e a
     * pendente deixa de existir.
     */
    async mesclarDisciplina(id, idDestino, coordenador) {
        if (!Number.isInteger(idDestino) || idDestino <= 0)
            throw new ErroAplicacao('Escolha a disciplina com que juntar.', 400);
        if (idDestino === id) throw new ErroAplicacao('Escolha uma disciplina diferente.', 400);
        const { d, destino, movidas, registro } = await painelRepository.emTransacao(async (tx) => {
            const d = await exigirPendente(id, tx);
            const destino = await painelRepository.buscarDisciplina(idDestino, tx);
            if (!destino || destino.status !== 'aprovada')
                throw new ErroAplicacao('Escolha uma disciplina já aprovada para juntar.', 400);
            const movidas = await painelRepository.mesclarDisciplina(id, idDestino, tx);
            if (!movidas)
                throw new ErroAplicacao(
                    'Esta disciplina acabou de ser revisada. Recarregue o painel.',
                    409
                );
            const registro = await painelRepository.registrar(
                {
                    id_usuario: coordenador.id,
                    acao: 'mesclar_disciplina',
                    alvo: `disciplina:${idDestino}`,
                    descricao:
                        `Mesclou "${d.nome}" com "${destino.nome}" (${movidas.vagas} ${movidas.vagas === 1 ? 'vaga movida' : 'vagas movidas'})`.slice(
                            0,
                            300
                        )
                },
                tx
            );
            return { d, destino, movidas, registro };
        });
        logger.info({ origem: id, destino: idDestino, ...movidas }, 'Disciplinas mescladas');
        avisarCriador(d, 'disciplina-mesclada', {
            disciplina: d.nome,
            destino: destino.nome,
            vagas: movidas.vagas
        });
        return { ...movidas, registro: { ...registro, usuario: coordenador.nome } };
    }

    /**
     * Recusa a disciplina pedida (nome indevido ou fora do curso): ela e as vagas do monitor nela
     * deixam de existir, e o monitor recebe o motivo por e-mail. Os alunos nunca viram essas vagas.
     */
    async recusarDisciplina(id, motivoDigitado, coordenador) {
        const motivo = String(motivoDigitado || '').trim();
        if (motivo.length < MOTIVO_MIN || motivo.length > MOTIVO_MAX)
            throw new ErroAplicacao(
                `Escreva o motivo com ${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres. O monitor recebe esse texto.`,
                400
            );
        const { d, vagas, registro } = await painelRepository.emTransacao(async (tx) => {
            const d = await exigirPendente(id, tx);
            const r = await painelRepository.recusarDisciplina(id, tx);
            if (r && r.inscricoes)
                throw new ErroAplicacao(
                    'Esta disciplina tem inscrições. Aprove ou mescle com outra.',
                    409
                );
            if (!r)
                throw new ErroAplicacao(
                    'Esta disciplina acabou de ser revisada. Recarregue o painel.',
                    409
                );
            const registro = await painelRepository.registrar(
                {
                    id_usuario: coordenador.id,
                    acao: 'recusar_disciplina',
                    alvo: `disciplina:${id}`,
                    descricao:
                        `Recusou a disciplina "${d.nome}" (${r.vagas} ${r.vagas === 1 ? 'vaga removida' : 'vagas removidas'}): ${motivo}`.slice(
                            0,
                            300
                        )
                },
                tx
            );
            return { d, vagas: r.vagas, registro };
        });
        logger.info(
            { id_disciplina: id, id_coordenador: coordenador.id, vagas },
            'Disciplina recusada'
        );
        avisarCriador(d, 'disciplina-recusada', { disciplina: d.nome, motivo, vagas });
        return { vagas, registro: { ...registro, usuario: coordenador.nome } };
    }

    /**
     * Plano 7 (faltas, decisão de 21/11): a coordenação é a instância de recurso. Lista as faltas
     * do semestre, as inscrições passadas sem presença e quem está bloqueado agora.
     */
    async faltas(periodo, agora = new Date()) {
        const p = periodo || periodoDe(agora);
        const j = janela(p, agora);
        const [listas, ausencias, recursos] = await Promise.all([
            j.inicio >= j.ate
                ? { faltas: [], semPresenca: [] }
                : painelRepository.listarInscricoesParaFaltas(j.inicio, j.ate),
            painelRepository.buscarAusencias(new Date(agora.getTime() - DIAS_CONSULTA * DIA)),
            recursoService.pendentes()
        ]);
        const porAluno = new Map();
        for (const a of ausencias) {
            if (!porAluno.has(a.id_aluno)) porAluno.set(a.id_aluno, []);
            porAluno.get(a.id_aluno).push(a.ausente_em);
        }
        const bloqueados = [];
        for (const [id, datas] of porAluno) {
            const r = calcularRestricao(datas, agora);
            if (r) bloqueados.push({ id_aluno: id, ate: r.ate, faltas: r.faltas });
        }
        const nomes = await painelRepository.nomesDeUsuarios(bloqueados.map((b) => b.id_aluno));
        return {
            periodo: p,
            // Pedidos de revisão pendentes, de qualquer semestre
            recursos,
            faltas: listas.faltas.map(linhaInscricao),
            sem_presenca: listas.semPresenca.map(linhaInscricao),
            bloqueados: bloqueados
                .map((b) => ({
                    aluno: nomes.get(b.id_aluno) || null,
                    ate: b.ate,
                    faltas: b.faltas
                }))
                .sort((a, b) => a.ate - b.ate)
        };
    }

    /**
     * A coordenação marca a falta em qualquer vaga, sem o prazo de 7 dias do monitor. Continua
     * valendo: só depois do início, inscrição ativa, vaga não cancelada e sem a presença dos dois.
     */
    async marcarFalta(id, coordenador, agora = new Date()) {
        const { ag, registro } = await painelRepository.emTransacao(async (tx) => {
            const ag = await agendamentoRepository.bloquearParaPresenca(id, tx);
            if (!ag) throw new ErroNaoEncontrado('Inscrição não encontrada.');
            if (ag.status === 'concluido')
                throw new ErroAplicacao(
                    'A presença deste aluno já foi confirmada pelos dois: não dá para marcar falta.',
                    409
                );
            if (['cancelado', 'em_espera'].includes(ag.status) || ag.status_vaga === 'cancelada')
                throw new ErroAplicacao(
                    'Esta inscrição não está ativa: não há falta a marcar.',
                    422
                );
            if (ag.ausente_em) throw new ErroAplicacao('A falta deste aluno já foi marcada.', 409);
            if (agora < new Date(ag.horario))
                throw new ErroAplicacao(
                    'A falta só pode ser marcada depois do horário da sessão.',
                    422
                );
            await agendamentoRepository.marcarAusencia(id, agora, tx);
            const registro = await painelRepository.registrar(
                {
                    id_usuario: coordenador.id,
                    acao: 'marcar_falta',
                    alvo: `agendamento:${id}`,
                    descricao: `Marcou falta na inscrição ${id} (sessão de ${dataCurtaBr(ag.horario)})`
                },
                tx
            );
            return { ag, registro };
        });
        logger.info(
            { id_agendamento: id, id_coordenador: coordenador.id },
            'Falta marcada pela coordenação'
        );
        return {
            ausente_em: agora,
            id_aluno: ag.id_aluno,
            registro: { ...registro, usuario: coordenador.nome }
        };
    }

    /**
     * Anula a falta (o aluno justificou). Não vira presença nem dá pontos: a inscrição volta a
     * ficar sem confirmação, e o bloqueio por faltas é recalculado na hora.
     */
    async anularFalta(id, motivoDigitado, coordenador) {
        const motivo = String(motivoDigitado || '').trim();
        if (motivo.length < MOTIVO_MIN || motivo.length > MOTIVO_MAX)
            throw new ErroAplicacao(
                `Escreva a justificativa com ${MOTIVO_MIN} a ${MOTIVO_MAX} caracteres. Ela fica no registro de atividade.`,
                400
            );
        const registro = await painelRepository.emTransacao(async (tx) => {
            const ag = await agendamentoRepository.bloquearParaPresenca(id, tx);
            if (!ag) throw new ErroNaoEncontrado('Inscrição não encontrada.');
            if (!ag.ausente_em)
                throw new ErroAplicacao('Esta inscrição não tem falta marcada.', 409);
            if (!(await painelRepository.anularFalta(id, tx)))
                throw new ErroAplicacao('Esta falta acabou de ser anulada.', 409);
            return await painelRepository.registrar(
                {
                    id_usuario: coordenador.id,
                    acao: 'anular_falta',
                    alvo: `agendamento:${id}`,
                    descricao:
                        `Anulou a falta da inscrição ${id} (sessão de ${dataCurtaBr(ag.horario)}): ${motivo}`.slice(
                            0,
                            300
                        )
                },
                tx
            );
        });
        logger.info(
            { id_agendamento: id, id_coordenador: coordenador.id },
            'Falta anulada pela coordenação'
        );
        return { registro: { ...registro, usuario: coordenador.nome } };
    }

    async auditoria(quantos = 20) {
        return await painelRepository.listarAuditoria(quantos);
    }

    async registrar(dados, db) {
        return await painelRepository.registrar(dados, db);
    }
}

module.exports = new PainelService();
module.exports.contarBloqueados = contarBloqueados;
