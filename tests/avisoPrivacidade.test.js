// R3 (LGPD) e RNF-002: toda tela leva ao Aviso de Privacidade. As páginas de perfil montam o link
// pelo script (JS/perfil/excluir_conta.js); as outras trazem o rodapé no próprio HTML.
const fs = require('fs');
const path = require('path');

const WEB = path.join(__dirname, '..', 'Monipro_web');
const ler = (arquivo) => fs.readFileSync(path.join(WEB, arquivo), 'utf8');
const LINK = 'href="privacidade.html"';

// Páginas cujo link vem do script que monta a tela (e o script que o importa)
const PELO_SCRIPT = {
    'perfil_aluno.html': 'JS/perfil/aluno_telas.js',
    'perfil_monitor.html': 'JS/perfil/monitor_telas.js'
};

const paginas = fs.readdirSync(WEB).filter((f) => f.endsWith('.html') && f !== 'privacidade.html');

describe('Link do Aviso de Privacidade em todas as telas', () => {
    it('há páginas para conferir', () => {
        expect(paginas.length).toBeGreaterThanOrEqual(15);
    });

    it.each(paginas)('%s leva ao Aviso de Privacidade', (pagina) => {
        if (PELO_SCRIPT[pagina]) {
            expect(ler(PELO_SCRIPT[pagina])).toMatch(/excluir_conta\.js/);
            expect(ler('JS/perfil/excluir_conta.js')).toContain(LINK);
        } else {
            expect(ler(pagina)).toContain(LINK);
        }
    });

    it('na impressão da declaração, o rodapé não aparece', () => {
        expect(ler('certificado.html')).toContain('class="rodape-legal"');
        expect(ler('CSS/certificado.css')).toMatch(
            /@media print[\s\S]*\.rodape-legal[^}]*display: none/
        );
    });
});
