// Horários de vaga para os testes: daqui a `dias` dias, à hora dada no horário de Brasília
// (UTC-3, sem horário de verão). Vagas precisam começar entre 07:00 e 22:00 (RN-015); com
// "agora + N horas" o teste passaria ou falharia conforme a hora em que roda.
function emDias(dias, hora = 14, minuto = 0) {
    const agoraNoCampus = new Date(Date.now() - 3 * 60 * 60 * 1000);
    return new Date(
        Date.UTC(
            agoraNoCampus.getUTCFullYear(),
            agoraNoCampus.getUTCMonth(),
            agoraNoCampus.getUTCDate() + dias,
            hora + 3,
            minuto
        )
    );
}

/**
 * Daqui a `horas` horas, se cair entre 07:00 e 21:30 em Brasília; senão, às 10:00 do próximo dia
 * útil do relógio (hoje, se ainda é madrugada, ou amanhã, se já passou das 21:30). Fica sempre a
 * menos de 24h, para os testes da regra das 24h, e dentro do horário das vagas (RN-015).
 */
function emBreve(horas) {
    const FUSO = 3 * 60 * 60 * 1000;
    const alvo = new Date(Date.now() + horas * 60 * 60 * 1000);
    const noCampus = new Date(alvo.getTime() - FUSO);
    const minutos = noCampus.getUTCHours() * 60 + noCampus.getUTCMinutes();
    if (minutos >= 7 * 60 && minutos <= 21 * 60 + 30) return alvo;
    const dia = noCampus.getUTCDate() + (minutos > 21 * 60 + 30 ? 1 : 0);
    return new Date(Date.UTC(noCampus.getUTCFullYear(), noCampus.getUTCMonth(), dia, 10 + 3, 0));
}

module.exports = { emDias, emBreve };
