// Teste de carga simples do MoniPro (RNF-005). Só roda contra a pilha local descartável.
// node carga.mjs http://127.0.0.1:8090
const BASE = process.argv[2] || 'http://127.0.0.1:8090';
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(BASE)) throw new Error('Só a pilha local.');
const ORIGEM = BASE.replace('127.0.0.1', 'localhost');
const SENHA = 'senhaFicticiaE2e1'; // pragma: allowlist secret (mesma senha fictícia de docker-compose.e2e.yml)
const H = { 'Content-Type': 'application/json', Origin: ORIGEM };

async function req(metodo, rota, corpo, cookie) {
    const t = performance.now();
    const r = await fetch(BASE + rota, { method: metodo, headers: { ...H, ...(cookie ? { Cookie: cookie } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
    const txt = await r.text();
    return { status: r.status, ms: performance.now() - t, txt, cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
}
const login = async (id, tipo) => (await req('POST', '/auth/login', { identificador: id, senha: SENHA, tipo_usuario: tipo })).cookie;

function resumo(nome, conc, dur, lista) {
    const ms = lista.map((x) => x.ms).sort((a, b) => a - b);
    const q = (p) => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))];
    const erros = lista.filter((x) => x.status >= 500 || x.status === 0).length;
    const ok = lista.filter((x) => x.status < 400).length;
    const st = {}; lista.forEach((x) => (st[x.status] = (st[x.status] || 0) + 1));
    return { nome, conc, n: lista.length, rps: lista.length / dur, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: ms[ms.length - 1], ok, erros, st };
}
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
async function rodar(nome, conc, segundos, fn, pausa = 0) {
    const fim = performance.now() + segundos * 1000; const res = [];
    await Promise.all(Array.from({ length: conc }, async (_, w) => {
        let i = 0;
        while (performance.now() < fim) {
            try { res.push(await fn(w, i++)); } catch (e) { res.push({ status: 0, ms: 0 }); }
            if (pausa) await dorme(pausa * (0.5 + Math.random()));
        }
    }));
    return resumo(nome, conc, segundos, res);
}

const saida = { cenarios: [] };
// Preparação: 200 alunos fictícios (o cadastro não exige confirmação nesta pilha)
const N = 200; const base = 880000 + Math.floor(Math.random() * 9000) * 10;
const alunos = [];
for (let i = 0; i < N; i++) {
    const email = `carga${base + i}@carga.invalid`;
    await req('POST', '/auth/cadastro', { nome_completo: `Aluno Carga ${i}`, email, matricula: base + i, senha: SENHA, tipo_usuario: 'aluno' });
    alunos.push(email);
}
const cookies = [];
for (const e of alunos) cookies.push(await login(e, 'aluno'));
const monitor = await login('monitor1@ficticio.invalid', 'monitor');
const disc = JSON.parse((await req('GET', '/disciplinas', null, monitor)).txt);
const idDisc = (disc.dados || disc.disciplinas || disc)[0].id_disciplina ?? (disc.dados || disc.disciplinas || disc)[0].id;
saida.preparo = { alunos: cookies.filter(Boolean).length, idDisc };

// 1) Leitura: listar as vagas de uma disciplina com sessão (a ação mais comum em semana de prova)
// Cada usuário virtual espera em média 1 s entre um pedido e outro, como quem navega
for (const conc of [50, 100, 200]) {
    saida.cenarios.push(await rodar('Usuários navegando: lista de vagas (GET /monitorias/:id)', conc, 30, (w, i) => req('GET', `/monitorias/${idDisc}`, null, cookies[w % N]), 1000));
}
// 2) Login (bcrypt nativo, custo 10): muitos alunos entrando ao mesmo tempo
for (const conc of [10, 50]) {
    saida.cenarios.push(await rodar('Login sem pausa (POST /auth/login)', conc, 20, (w, i) => req('POST', '/auth/login', { identificador: alunos[(w * 13 + i) % N], senha: SENHA, tipo_usuario: 'aluno' })));
}
// 3) Escrita concorrente: 200 alunos tentam a mesma vaga de 10 lugares ao mesmo tempo
const amanha = new Date(Date.now() + 3 * 24 * 3600e3); amanha.setUTCHours(17, 0, 0, 0);
const vaga = await req('POST', '/monitorias', { id_disciplina: idDisc, horario: amanha.toISOString(), local: 'Sala de carga', capacidade: 10, descricao: 'Teste de carga' }, monitor);
const jv = JSON.parse(vaga.txt); const mv = jv.monitoria || jv.dados || (jv.monitorias && jv.monitorias[0]) || jv; const idVaga = mv.id ?? mv.id_monitoria;
saida.vagaResp = vaga.txt.slice(0, 300);
const t0 = performance.now();
const tent = await Promise.all(cookies.map((c) => req('POST', '/agendamentos', { id_monitoria: idVaga }, c)));
const durIns = (performance.now() - t0) / 1000;
const porStatus = {}; tent.forEach((x) => (porStatus[x.status] = (porStatus[x.status] || 0) + 1));
const r3 = resumo('Inscrição simultânea na mesma vaga (POST /agendamentos)', N, durIns, tent);
r3.porStatus = porStatus; r3.vagaStatus = vaga.status; r3.idVaga = idVaga;
saida.cenarios.push(r3);
// Conferência: quantos inscritos a vaga tem depois
const lista = JSON.parse((await req('GET', `/monitorias/${idDisc}`, null, cookies[0])).txt);
const v = (lista.monitorias || []).find((m) => m.id === idVaga);
saida.conferencia = v ? { capacidade: v.capacidade, vagas_disponiveis: v.vagas_disponiveis, na_fila: v.na_fila } : null;
saida.amostra400 = (tent.find((x) => x.status === 400) || {}).txt;
saida.amostraOutro = (tent.find((x) => x.status >= 400 && x.status !== 400) || {}).txt;
saida.data = new Date().toISOString();
console.log(JSON.stringify(saida, null, 1));
