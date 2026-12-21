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

module.exports = { emDias };
