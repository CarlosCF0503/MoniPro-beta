// src/utils/horarioVaga.js
// RN-015: a vaga começa entre 07:00 e 22:00 (inclusive), no fuso do campus. A tela de criar vaga
// já limitava; aqui a regra vale também para chamadas diretas à API.
const FUSO = 'America/Sao_Paulo';
const INICIO_MINUTOS = 7 * 60;
const FIM_MINUTOS = 22 * 60;
const MENSAGEM_HORARIO_VAGA = 'A vaga deve começar entre 07:00 e 22:00.';

const formatoHora = new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSO,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
});

/** true se o início cai entre 07:00 e 22:00 (inclusive) no horário de Brasília. */
function dentroDoHorarioDasVagas(data) {
    const instante = new Date(data);
    if (Number.isNaN(instante.getTime())) return false;
    const [h, m, s] = formatoHora.format(instante).split(':').map(Number);
    const minutos = h * 60 + m;
    if (minutos === FIM_MINUTOS) return s === 0 && instante.getUTCMilliseconds() === 0;
    return minutos >= INICIO_MINUTOS && minutos < FIM_MINUTOS;
}

module.exports = { dentroDoHorarioDasVagas, MENSAGEM_HORARIO_VAGA };
