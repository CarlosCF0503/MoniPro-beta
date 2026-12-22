// src/routes/painelRotas.js
// Plano 7 (RF-022 a RF-026, RF-031, RF-032, RN-009): painel da coordenação. Tudo exige login de coordenador; aluno e
// monitor recebem 403. Prefixo novo: precisa estar no Nginx do servidor (hml e produção) e no
// e2e/pilha/gateway.conf.
const express = require('express');
const router = express.Router();
const painelController = require('../controllers/painelController');
const { autenticar, isCoordenador } = require('../middlewares/autenticacaoMiddleware');

router.use(autenticar, isCoordenador);

router.get('/resumo', painelController.resumo);
router.get('/monitores', painelController.monitores);
router.get('/auditoria', painelController.auditoria);

// Certificados: assinar (com a coordenação no documento) e revogar com motivo
router.get('/certificados', painelController.certificados);
router.get('/certificados/:id/sessoes', painelController.sessoesDoCertificado);
router.post('/certificados/:id/assinar', painelController.assinarCertificado);
router.post('/certificados/:id/revogar', painelController.revogarCertificado);

// Disciplinas criadas por monitores: aprovar (publica), mesclar com uma aprovada ou recusar
router.get('/disciplinas', painelController.disciplinas);
router.post('/disciplinas/:id/aprovar', painelController.aprovarDisciplina);
router.post('/disciplinas/:id/mesclar', painelController.mesclarDisciplina);
router.post('/disciplinas/:id/recusar', painelController.recusarDisciplina);

// Faltas: a coordenação é a instância de recurso (marca e anula, sem o prazo do monitor)
router.get('/faltas', painelController.faltas);
router.post('/agendamentos/:id/falta', painelController.marcarFalta);
router.post('/agendamentos/:id/anular-falta', painelController.anularFalta);

// Pedidos de revisão de falta com comprovante (o arquivo é dado de saúde: só a coordenação vê)
router.get('/recursos/:id/arquivo', painelController.arquivoDoRecurso);
router.post('/recursos/:id/aceitar', painelController.aceitarRecurso);
router.post('/recursos/:id/recusar', painelController.recusarRecurso);

// Plano 6: moderação dos comentários das avaliações (a nota oculta sai da média)
router.get('/avaliacoes', painelController.avaliacoes);
router.post('/avaliacoes/:id/ocultar', painelController.ocultarAvaliacao);
router.post('/avaliacoes/:id/reexibir', painelController.reexibirAvaliacao);

module.exports = router;
