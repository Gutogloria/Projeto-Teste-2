// --- CONFIGURAÇÃO DE DADOS ---
interface Gasto { id: number; descricao: string; valor: number; mes: string; data: string; categoria?: string; }
interface Estudo { id: number; nome: string; progresso: number; sub: string; meta?: number; prioridade?: string; }
interface Anotacao { id: number; data: string; hora: string; texto: string; }
interface SonoRegistro {
    id?: number;
    deitou: string;
    acordei: string;
    qualidade: string;
    data: string;
    ritual?: string;
    humor?: string;
}
interface HumorDiario { id: number; data: string; humor: string; energia: number; gratidao: string; foco: string; }
interface HabitosDia { data: string; itens: Record<string, boolean>; }
interface Refeicao { id: number; data: string; tipo: string; descricao: string; agua: number; energia: string; }

const meses = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const diasSemana = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

// Estados Iniciais
let listaDeGastos: Gasto[] = JSON.parse(localStorage.getItem('gastos') || '[]');
let listaEstudos: Estudo[] = JSON.parse(localStorage.getItem('listaEstudos') || '[{"id": 1, "nome": "Pós UTFPR", "progresso": 65, "sub": "Especialização Mobile"}]');
let historicoAnotacoes: Anotacao[] = JSON.parse(localStorage.getItem('historicoAnotacoes') || '[]');
let cargasSalvas = JSON.parse(localStorage.getItem('cargasTreino') || '{}');
let agendaTreinos: Record<string, string> = { Segunda: 'A', Terça: 'B', Quarta: 'C', Quinta: 'D', Sexta: 'E', Sábado: 'A', ...JSON.parse(localStorage.getItem('agendaTreinos') || '{}') };
let historicoSono: SonoRegistro[] = JSON.parse(localStorage.getItem('historicoSono') || '[]');
let historicoHumor: HumorDiario[] = JSON.parse(localStorage.getItem('historicoHumor') || '[]');
let historicoHabitos: HabitosDia[] = JSON.parse(localStorage.getItem('historicoHabitos') || '[]');
let historicoRefeicoes: Refeicao[] = JSON.parse(localStorage.getItem('historicoRefeicoes') || '[]');

// Estado Global da UI para Treinos
let treinoSelecionadoUID = 'A'; 

// Relógio e Data Real
function atualizarRelogio() {
    const agora = new Date();
    const relogio = document.getElementById('relogio-real');
    if (relogio) {
        relogio.innerText = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
}
setInterval(atualizarRelogio, 1000);

// --- AUXILIARES ---
function formatarDinheiro(valor: number) { return `R$ ${valor.toFixed(2)}`; }

function obterDataISOHoje() {
    return new Date().toISOString().split('T')[0];
}

function formatarDataBR(data: string) {
    return data.includes('-') ? data.split('-').reverse().join('/') : data;
}

function obterGastosDoMes() {
    const hoje = new Date();
    return listaDeGastos.filter(gasto => {
        const data = new Date(`${gasto.data}T00:00:00`);
        return data.getMonth() === hoje.getMonth() && data.getFullYear() === hoje.getFullYear();
    });
}

function somarGastos(registros: Gasto[]) {
    return registros.reduce((total, gasto) => total + gasto.valor, 0);
}

function obterHumorDeHoje() {
    return historicoHumor.find(registro => registro.data === obterDataISOHoje());
}

function obterHabitosDeHoje() {
    return historicoHabitos.find(registro => registro.data === obterDataISOHoje());
}

function calcularProgressoHabitos(registro?: HabitosDia) {
    if (!registro) return 0;
    const valores = Object.values(registro.itens);
    if (!valores.length) return 0;
    return Math.round((valores.filter(Boolean).length / valores.length) * 100);
}

function obterRefeicoesDeHoje() {
    return historicoRefeicoes.filter(refeicao => refeicao.data === obterDataISOHoje());
}

function minutosDoHorario(horario: string) {
    const [horas, minutos] = horario.split(':').map(Number);
    return (horas * 60) + minutos;
}

function calcularDuracaoSono(deitou: string, acordei: string) {
    if (!deitou || !acordei) return 0;
    const inicio = minutosDoHorario(deitou);
    let fim = minutosDoHorario(acordei);
    if (fim <= inicio) fim += 24 * 60;
    return fim - inicio;
}

function formatarDuracao(totalMinutos: number) {
    const horas = Math.floor(totalMinutos / 60);
    const minutos = totalMinutos % 60;
    return `${horas}h ${minutos.toString().padStart(2, '0')}m`;
}

function obterMetaSonoMinutos() {
    return 8 * 60;
}

function obterMediaSono(registros: SonoRegistro[]) {
    if (!registros.length) return 0;
    const total = registros.reduce((acc, registro) => acc + calcularDuracaoSono(registro.deitou, registro.acordei), 0);
    return Math.round(total / registros.length);
}

function obterTextoQualidade(qualidade: string) {
    const textos: Record<string, string> = {
        "5": "Excelente",
        "4": "Boa",
        "3": "Regular",
        "2": "Leve",
        "1": "Cansado"
    };
    return textos[qualidade] || "Sem nota";
}

function obterSugestaoSono(media: number, qualidadeMedia: number) {
    const meta = obterMetaSonoMinutos();
    if (!historicoSono.length) return "Registre sua primeira noite para montar um padrao pessoal.";
    if (media < meta - 45) return "Tente antecipar o horario de deitar em 20 a 30 minutos hoje.";
    if (qualidadeMedia < 3) return "Priorize uma rotina mais calma antes de dormir e reduza telas perto do horario.";
    if (media > meta + 60) return "Voce esta dormindo bastante. Observe se acorda descansado ou pesado.";
    return "Seu ritmo esta perto da meta. Mantenha a consistencia nos proximos dias.";
}

function obterTreinoDeHoje() {
    const nomes = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
    const dia = nomes[new Date().getDay()];
    const treino = agendaTreinos[dia] || 'A';
    return { dia, treino, exercicios: fichaDados[treino] || [] };
}

const fichaDados: any = {
    A: ["Puxada Frontal Pronada", "Puxada Frontal Supinada", "Voador Dorsal", "Serrote", "Rosca Alternada", "Rosca Martelo", "Rosca Scott", "Rosca Direta"],
    B: ["Supino Inclinado", "Voador / Peck Deck", "Supino Reto", "Crucifixo", "Tríceps Barra V", "Tríceps Corda", "Tríceps Testa", "Tríceps Banco"],
    C: ["Desenvolvimento Halter", "Elevação Frontal", "Desenvolvimento Barra", "Elevação Lateral", "Leg Press", "Hack", "Extensora", "Flexora", "Abdutor", "Adutor"],
    D: ["Rosca Banco Inclinado", "Rosca Corda", "Rosca Concentrada", "Rosca Scott Halter", "Coice", "Tríceps Francês", "Tríceps Testa Polia", "Tríceps Inverso"],
    E: ["Crucifixo 30°", "Crucifixo Cross", "Supino Inclinado Halter", "Supino Reto Aparelho", "Remada Curvada", "Pulley Costas", "Remada Unilateral", "Remada Articulada"]
};

// --- TELAS (TEMPLATES) ---
const telas = {
    homeOld: (treinoHoje: any, gastoDia: number) => `
        <div class="card" style="grid-column: 1 / -1; background: linear-gradient(45deg, #8257e5, #50c8ff); color: white; display: flex; justify-content: space-between; align-items: center;">
            <div>
                <h2>🚀 Comando Central</h2>
                <p id="data-extensa">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
            </div>
            <div id="relogio-real" style="font-size: 2.5rem; font-weight: 800; font-family: monospace;">00:00:00</div>
        </div>

        <div class="card">
            <h2>✨ Resumo do Dia</h2>
            <div class="info-row"><span>Treino</span><strong>${treinoHoje.dia}: Treino ${treinoHoje.treino}</strong></div>
            <div class="info-row"><span>Gasto Hoje</span><strong>${formatarDinheiro(gastoDia)}</strong></div>
        </div>

        <div class="card" id="container-calendario"></div>

        <div class="card">
            <h2>📝 Log de Atividades</h2>
            <div class="input-group">
                <textarea id="nova-anotacao" placeholder="O que você fez agora? (ex: Ajustei SQL da NF-e)" style="height: 60px;"></textarea>
                <button onclick="registrarAnotacao()">Registrar</button>
            </div>
            <div id="lista-anotacoes" style="margin-top: 15px; max-height: 150px; overflow-y: auto;">
                ${historicoAnotacoes.slice().reverse().map(a => `
                    <div style="font-size: 0.85rem; padding: 8px 0; border-bottom: 1px solid #29292e;">
                        <span style="color: var(--primary); font-weight: bold;">${a.hora}</span> - ${a.texto}
                    </div>
                `).join('')}
            </div>
        </div>
    `,
    estudosOld: () => `
        <div class="card" style="grid-column: 1 / -1;">
            <h2>📚 Gestão de Estudos</h2>
            <div class="input-group" style="flex-direction: row; gap: 10px;">
                <input type="text" id="nome-estudo" placeholder="Nome do Curso/Matéria" style="flex: 2;">
                <input type="number" id="perc-estudo" placeholder="%" style="flex: 0.5;">
                <button onclick="cadastrarEstudo()">Cadastrar</button>
            </div>
        </div>
        <div class="dashboard" style="grid-column: 1 / -1; margin-top: 20px;">
            ${listaEstudos.map(e => `
                <div class="card" style="display: flex; flex-direction: column; align-items: center;">
                    <h3>${e.nome}</h3>
                    <div class="estudos-progresso-circular">
                        <svg width="120" height="120">
                            <circle cx="60" cy="60" r="50" class="fundo" />
                            <circle cx="60" cy="60" r="50" class="progresso" id="circle-${e.id}" style="stroke-dasharray: 314; stroke-dashoffset: 314;" />
                        </svg>
                        <div class="porcentagem">${e.progresso}%</div>
                    </div>
                    <div class="input-group" style="flex-direction: row; gap: 5px; margin-top: 10px;">
                        <input type="number" id="up-val-${e.id}" placeholder="Nova %" style="width: 70px; padding: 5px;">
                        <button onclick="atualizarUmEstudo(${e.id})" style="padding: 5px 10px;">ok</button>
                        <button onclick="removerEstudo(${e.id})" style="background: #c0392b; padding: 5px 10px;">X</button>
                    </div>
                </div>
             `).join('')}
        </div>
    `,
    financeiroOld: () => `
        <div class="card" style="grid-column: 1 / -1;">
            <h2>💰 Financeiro Detalhado</h2>
            <div class="input-group" style="display: grid; grid-template-columns: 2fr 1fr 1fr auto; gap: 10px;">
                <input type="text" id="fin-desc" placeholder="O que comprou?">
                <input type="number" id="fin-valor" placeholder="Valor R$">
                <input type="date" id="fin-data" value="${new Date().toISOString().split('T')[0]}">
                <button onclick="salvarGastoExato()">Salvar</button>
            </div>
            <div id="lista-financeira" style="margin-top: 20px;">
                ${listaDeGastos.slice().reverse().map(g => `
                    <div class="item-lista">
                        <span><strong>${g.data.split('-').reverse().join('/')}</strong> - ${g.descricao}</span>
                        <span>${formatarDinheiro(g.valor)} <button onclick="apagarGasto(${g.id})" class="btn-apagar">X</button></span>
                    </div>
                `).join('')}
            </div>
        </div>
    `,
    home: () => {
        const treinoHoje = obterTreinoDeHoje();
        const gastosHoje = listaDeGastos.filter(gasto => gasto.data === obterDataISOHoje());
        const totalHoje = somarGastos(gastosHoje);
        const totalMes = somarGastos(obterGastosDoMes());
        const mediaEstudos = listaEstudos.length
            ? Math.round(listaEstudos.reduce((total, estudo) => total + estudo.progresso, 0) / listaEstudos.length)
            : 0;
        const humorHoje = obterHumorDeHoje();
        const habitosHoje = obterHabitosDeHoje();
        const progressoHabitos = calcularProgressoHabitos(habitosHoje);
        const refeicoesHoje = obterRefeicoesDeHoje();
        const aguaHoje = refeicoesHoje.reduce((total, refeicao) => total + refeicao.agua, 0);

        return `
        <section class="vida-hero">
            <div>
                <span class="section-kicker">Comando central</span>
                <h2>${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
                <p>Um resumo pratico para voce registrar o dia e enxergar onde vale colocar energia agora.</p>
            </div>
            <div id="relogio-real" class="hero-clock">00:00:00</div>
        </section>

        <section class="overview-grid">
            <article class="overview-card accent-blue">
                <span>Gastos hoje</span>
                <strong>${formatarDinheiro(totalHoje)}</strong>
                <small>${formatarDinheiro(totalMes)} no mes</small>
            </article>
            <article class="overview-card accent-green">
                <span>Estudos</span>
                <strong>${mediaEstudos}%</strong>
                <small>${listaEstudos.length} trilhas cadastradas</small>
            </article>
            <article class="overview-card accent-pink">
                <span>Habitos</span>
                <strong>${progressoHabitos}%</strong>
                <small>concluidos hoje</small>
            </article>
            <article class="overview-card accent-yellow">
                <span>Alimentacao</span>
                <strong>${refeicoesHoje.length}</strong>
                <small>${aguaHoje} copos de agua</small>
            </article>
        </section>

        <section class="home-grid">
            <div class="card daily-card">
                <h3>Resumo do dia</h3>
                <div class="info-row"><span>Treino</span><strong>${treinoHoje.dia}: Treino ${treinoHoje.treino}</strong></div>
                <div class="info-row"><span>Humor</span><strong>${humorHoje ? `${humorHoje.humor} (${humorHoje.energia}/10)` : 'Ainda nao registrado'}</strong></div>
                <div class="info-row"><span>Ultima refeicao</span><strong>${refeicoesHoje[refeicoesHoje.length - 1]?.tipo || 'Sem registro'}</strong></div>
            </div>

            <div class="card quick-log-card">
                <h3>Log rapido</h3>
                <div class="input-group">
                    <textarea id="nova-anotacao" placeholder="Registre algo importante do dia"></textarea>
                    <button onclick="registrarAnotacao()">Registrar nota</button>
                </div>
                <div class="activity-list">
                    ${historicoAnotacoes.slice().reverse().slice(0, 5).map(a => `
                        <div class="activity-item">
                            <span>${a.hora}</span>
                            <p>${a.texto}</p>
                        </div>
                    `).join('') || '<div class="empty-state">Nenhuma nota ainda.</div>'}
                </div>
            </div>

            <div class="card" id="container-calendario"></div>
        </section>
        `;
    },
    estudos: () => {
        const mediaEstudos = listaEstudos.length
            ? Math.round(listaEstudos.reduce((total, estudo) => total + estudo.progresso, 0) / listaEstudos.length)
            : 0;
        const concluidos = listaEstudos.filter(estudo => estudo.progresso >= 100).length;

        return `
        <section class="page-shell">
            <div class="page-intro">
                <span class="section-kicker">Aprendizado</span>
                <h2>Gestao de Estudos</h2>
                <p>Organize cursos, materias e metas sem perder a visao do progresso geral.</p>
            </div>
            <div class="stats-strip">
                <div><span>Media geral</span><strong>${mediaEstudos}%</strong></div>
                <div><span>Trilhas</span><strong>${listaEstudos.length}</strong></div>
                <div><span>Concluidas</span><strong>${concluidos}</strong></div>
            </div>
        </section>

        <section class="card form-panel">
            <h3>Nova trilha</h3>
            <div class="form-grid studies-form">
                <input type="text" id="nome-estudo" placeholder="Curso, materia ou habilidade">
                <input type="number" id="perc-estudo" placeholder="Progresso %" min="0" max="100">
                <input type="number" id="meta-estudo" placeholder="Meta semanal h" min="0">
                <select id="prioridade-estudo">
                    <option value="Alta">Alta prioridade</option>
                    <option value="Media">Media prioridade</option>
                    <option value="Baixa">Baixa prioridade</option>
                </select>
                <button onclick="cadastrarEstudo()">Cadastrar</button>
            </div>
        </section>

        <section class="study-grid">
            ${listaEstudos.map(e => `
                <article class="card study-card">
                    <div class="study-card-header">
                        <div>
                            <span>${e.prioridade || 'Media'} prioridade</span>
                            <h3>${e.nome}</h3>
                            <small>${e.sub || `${e.meta || 0}h por semana`}</small>
                        </div>
                        <button onclick="removerEstudo(${e.id})" class="btn-apagar">X</button>
                    </div>
                    <div class="study-progress-bar">
                        <span style="width: ${Math.min(100, Math.max(0, e.progresso))}%"></span>
                    </div>
                    <div class="study-actions">
                        <strong>${e.progresso}%</strong>
                        <input type="number" id="up-val-${e.id}" placeholder="Nova %" min="0" max="100">
                        <button onclick="atualizarUmEstudo(${e.id})">Atualizar</button>
                    </div>
                </article>
             `).join('') || '<div class="card empty-state">Cadastre sua primeira trilha de estudo.</div>'}
        </section>
        `;
    },
    financeiro: () => {
        const gastosMes = obterGastosDoMes();
        const totalMes = somarGastos(gastosMes);
        const totalHoje = somarGastos(listaDeGastos.filter(gasto => gasto.data === obterDataISOHoje()));
        const mediaDia = totalMes / new Date().getDate();
        const categorias = gastosMes.reduce((acc, gasto) => {
            const categoria = gasto.categoria || 'Geral';
            acc[categoria] = (acc[categoria] || 0) + gasto.valor;
            return acc;
        }, {} as Record<string, number>);

        return `
        <section class="page-shell finance-hero">
            <div class="page-intro">
                <span class="section-kicker">Dinheiro</span>
                <h2>Financeiro</h2>
                <p>Registre despesas e acompanhe para onde o mes esta indo.</p>
            </div>
            <div class="stats-strip">
                <div><span>Hoje</span><strong>${formatarDinheiro(totalHoje)}</strong></div>
                <div><span>Mes atual</span><strong>${formatarDinheiro(totalMes)}</strong></div>
                <div><span>Media/dia</span><strong>${formatarDinheiro(mediaDia)}</strong></div>
            </div>
        </section>

        <section class="finance-layout">
            <div class="card form-panel">
                <h3>Novo lancamento</h3>
                <div class="form-grid finance-form">
                    <input type="text" id="fin-desc" placeholder="Descricao">
                    <input type="number" id="fin-valor" placeholder="Valor R$" min="0" step="0.01">
                    <input type="date" id="fin-data" value="${obterDataISOHoje()}">
                    <select id="fin-categoria">
                        <option value="Casa">Casa</option>
                        <option value="Comida">Comida</option>
                        <option value="Transporte">Transporte</option>
                        <option value="Saude">Saude</option>
                        <option value="Lazer">Lazer</option>
                        <option value="Estudos">Estudos</option>
                        <option value="Geral">Geral</option>
                    </select>
                    <button onclick="salvarGastoExato()">Salvar</button>
                </div>
            </div>

            <div class="card category-card">
                <h3>Categorias do mes</h3>
                <div class="category-list">
                    ${Object.entries(categorias).map(([categoria, valor]) => `
                        <div>
                            <span>${categoria}</span>
                            <strong>${formatarDinheiro(valor)}</strong>
                        </div>
                    `).join('') || '<div class="empty-state">Sem gastos neste mes.</div>'}
                </div>
            </div>
        </section>

        <section class="card list-panel">
            <div class="list-panel-header">
                <h3>Ultimos lancamentos</h3>
                <span>${listaDeGastos.length} registros</span>
            </div>
            <div class="finance-list">
                ${listaDeGastos.slice().reverse().map(g => `
                    <div class="finance-item">
                        <div>
                            <strong>${g.descricao}</strong>
                            <span>${formatarDataBR(g.data)} | ${g.categoria || 'Geral'}</span>
                        </div>
                        <div class="finance-item-value">
                            <strong>${formatarDinheiro(g.valor)}</strong>
                            <button onclick="apagarGasto(${g.id})" class="btn-apagar">X</button>
                        </div>
                    </div>
                `).join('') || '<div class="empty-state">Nenhum lancamento cadastrado.</div>'}
            </div>
        </section>
        `;
    },
    treinos: () => `
        <div class="dashboard" style="grid-template-columns: 1fr;">
            <div class="card" style="display: flex; justify-content: center; gap: 15px; flex-wrap: wrap; background: #121214;">
                ${['A', 'B', 'C', 'D', 'E'].map(t => `
                    <button onclick="selecionarTreino('${t}')" 
                        style="padding: 15px 25px; border-radius: 8px; font-weight: bold; cursor: pointer; border: 2px solid ${treinoSelecionadoUID === t ? 'var(--primary)' : '#29292e'}; 
                        background: ${treinoSelecionadoUID === t ? 'var(--primary)' : 'transparent'}; 
                        color: white; transition: 0.3s;">
                        Treino ${t}
                    </button>
                `).join('')}
            </div>

            <div style="display: grid; grid-template-columns: 1fr 350px; gap: 20px;">
                <div class="card">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h2>🔥 Ficha: Treino <span style="color: var(--primary)">${treinoSelecionadoUID}</span></h2>
                        <span style="color: var(--text-support); font-size: 0.9rem;">${fichaDados[treinoSelecionadoUID].length} exercícios</span>
                    </div>
                    
                    <div class="grid-exercicios" style="display: grid; gap: 12px;">
                        ${fichaDados[treinoSelecionadoUID].map((ex: string) => `
                            <div class="card-exercicio" style="background: #09090a; padding: 18px; border-radius: 10px; border-left: 5px solid var(--primary); display: flex; justify-content: space-between; align-items: center;">
                                <div>
                                    <div style="font-weight: 600; font-size: 1.1rem; margin-bottom: 4px;">${ex}</div>
                                    <div style="color: var(--text-support); font-size: 0.8rem;">Sugerido: 4 séries x 12 reps</div>
                                </div>
                                <div style="display: flex; align-items: center; gap: 12px;">
                                    <div style="text-align: right;">
                                        <label style="display: block; font-size: 0.7rem; color: var(--text-support); margin-bottom: 2px;">Carga (Kg)</label>
                                        <input type="number" class="input-kg" 
                                            style="width: 70px; background: #121214; border: 1px solid #29292e; color: white; padding: 8px; border-radius: 4px; text-align: center;"
                                            value="${cargasSalvas[`${treinoSelecionadoUID}-${ex}`] || ''}" 
                                            onchange="salvarCarga('${treinoSelecionadoUID}', '${ex}', this.value)">
                                    </div>
                                    <button onclick="iniciarTimer(this.parentElement.parentElement)" 
                                        style="background: #29292e; border: none; color: white; padding: 10px; border-radius: 5px; cursor: pointer;">⏱️</button>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div style="display: flex; flex-direction: column; gap: 20px;">
                    <div class="card">
                        <h3>📅 Agenda Semanal</h3>
                        <div style="margin-top: 15px; display: flex; flex-direction: column; gap: 10px;">
                            ${diasSemana.map(dia => `
                                <div style="display: flex; justify-content: space-between; align-items: center; background: #09090a; padding: 10px; border-radius: 6px;">
                                    <span style="font-size: 0.9rem;">${dia}</span>
                                    <select onchange="salvarAgenda('${dia}', this.value)" 
                                        style="background: #121214; color: var(--primary); border: 1px solid #29292e; padding: 4px 8px; border-radius: 4px; font-weight: bold;">
                                        ${['A','B','C','D','E'].map(t => `<option value="${t}" ${agendaTreinos[dia] === t ? 'selected' : ''}>${t}</option>`).join('')}
                                    </select>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    
                    <div class="card" style="background: linear-gradient(135deg, #29292e 0%, #121214 100%);">
                        <h3>💡 Dica de Hoje</h3>
                        <p style="font-size: 0.9rem; color: var(--text-support); line-height: 1.5; margin-top: 10px;">
                            O treino de hoje definido na agenda é o <strong>${obterTreinoDeHoje().treino}</strong>. 
                            Mantenha a constância e anote as cargas para progressão de tensão!
                        </p>
                    </div>
                </div>
            </div>
        </div>
    `,
    sonoOld: () => `
        <div class="card" style="grid-column: 1 / -1;">
            <h2>🌙 Monitor de Sono</h2>
            <div class="input-group" style="display: flex; align-items: center; gap: 15px; flex-wrap: wrap;">
                
                <div style="display: flex; flex-direction: column; gap: 5px;">
                    <label style="font-size: 0.8rem; color: var(--text-support);">Deitei às:</label>
                    <input type="time" id="sono-deitou" style="padding: 10px; border-radius: 5px; background: #121214; border: 1px solid #29292e; color: white;">
                </div>

                <div style="display: flex; flex-direction: column; gap: 5px;">
                    <label style="font-size: 0.8rem; color: var(--text-support);">Acordei às:</label>
                    <input type="time" id="sono-acordei" style="padding: 10px; border-radius: 5px; background: #121214; border: 1px solid #29292e; color: white;">
                </div>

                <div style="display: flex; flex-direction: column; gap: 5px;">
                    <label style="font-size: 0.8rem; color: var(--text-support);">Qualidade:</label>
                    <select id="sono-qualidade" style="padding: 10px; border-radius: 5px; background: #121214; border: 1px solid #29292e; color: white;">
                        <option value="5">Excelente (🔥)</option>
                        <option value="3">Médio (😐)</option>
                        <option value="1">Cansado (💀)</option>
                    </select>
                </div>

                <button onclick="salvarSono()" style="margin-top: 20px;">Registrar</button>
            </div>
        </div>
        
        <div class="card">
            <h3>📊 Média Semanal</h3>
            <p style="font-size: 2.5rem; font-weight: bold; color: var(--primary); margin: 10px 0;">7h 30m</p>
            <span style="color: var(--text-support);">Sua meta ideal: 08:00h</span>
        </div>
    `,
    sono: () => {
        const registrosRecentes = historicoSono.map((registro, index) => ({ ...registro, index })).slice(-7).reverse();
        const mediaSono = obterMediaSono(registrosRecentes);
        const metaSono = obterMetaSonoMinutos();
        const diferencaMeta = mediaSono - metaSono;
        const qualidadeMedia = registrosRecentes.length
            ? registrosRecentes.reduce((acc, registro) => acc + Number(registro.qualidade || 0), 0) / registrosRecentes.length
            : 0;
        const progressoMeta = Math.min(100, Math.round((mediaSono / metaSono) * 100)) || 0;
        const noitesBoas = registrosRecentes.filter(registro => calcularDuracaoSono(registro.deitou, registro.acordei) >= metaSono).length;
        const hoje = new Date().toISOString().split('T')[0];

        return `
        <div class="sono-hero">
            <div class="sono-hero-copy">
                <span class="sono-kicker">Painel de recuperacao</span>
                <h2>Monitor de Sono</h2>
                <p>${obterSugestaoSono(mediaSono, qualidadeMedia)}</p>
            </div>
            <div class="sono-score" style="--sono-progresso: ${progressoMeta}%;">
                <span>${progressoMeta}%</span>
                <small>da meta</small>
            </div>
        </div>

        <div class="sono-layout">
            <div class="card sono-form-card">
                <h3>Novo registro</h3>
                <div class="sono-form-grid">
                    <label class="sono-field">
                        <span>Data</span>
                        <input type="date" id="sono-data" value="${hoje}">
                    </label>
                    <label class="sono-field">
                        <span>Deitei</span>
                        <input type="time" id="sono-deitou">
                    </label>
                    <label class="sono-field">
                        <span>Acordei</span>
                        <input type="time" id="sono-acordei">
                    </label>
                    <label class="sono-field">
                        <span>Qualidade</span>
                        <select id="sono-qualidade">
                            <option value="5">Excelente</option>
                            <option value="4">Boa</option>
                            <option value="3">Regular</option>
                            <option value="2">Leve</option>
                            <option value="1">Cansado</option>
                        </select>
                    </label>
                    <label class="sono-field">
                        <span>Ritual</span>
                        <select id="sono-ritual">
                            <option value="sem telas">Sem telas</option>
                            <option value="leitura">Leitura</option>
                            <option value="banho quente">Banho quente</option>
                            <option value="rotina normal">Rotina normal</option>
                        </select>
                    </label>
                    <label class="sono-field">
                        <span>Acordei me sentindo</span>
                        <select id="sono-humor">
                            <option value="recuperado">Recuperado</option>
                            <option value="ok">Ok</option>
                            <option value="pesado">Pesado</option>
                            <option value="cansado">Cansado</option>
                        </select>
                    </label>
                </div>
                <button class="sono-submit" onclick="salvarSono()">Registrar noite</button>
            </div>

            <div class="sono-metrics">
                <div class="sono-metric">
                    <span>Media 7 noites</span>
                    <strong>${formatarDuracao(mediaSono)}</strong>
                    <small>Meta: ${formatarDuracao(metaSono)}</small>
                </div>
                <div class="sono-metric">
                    <span>Saldo da meta</span>
                    <strong class="${diferencaMeta >= 0 ? 'positivo' : 'negativo'}">${diferencaMeta >= 0 ? '+' : '-'}${formatarDuracao(Math.abs(diferencaMeta))}</strong>
                    <small>${diferencaMeta >= 0 ? 'sobra media' : 'faltando por noite'}</small>
                </div>
                <div class="sono-metric">
                    <span>Qualidade media</span>
                    <strong>${qualidadeMedia ? qualidadeMedia.toFixed(1) : '0.0'}/5</strong>
                    <small>${noitesBoas} de ${registrosRecentes.length} noites bateram a meta</small>
                </div>
            </div>
        </div>

        <div class="card sono-history-card">
            <div class="sono-history-header">
                <h3>Historico recente</h3>
                <span>${registrosRecentes.length} registros</span>
            </div>
            <div class="sono-history-list">
                ${registrosRecentes.length ? registrosRecentes.map(registro => `
                    <div class="sono-history-item">
                        <div>
                            <strong>${registro.data}</strong>
                            <span>${registro.deitou} -> ${registro.acordei} | ${obterTextoQualidade(registro.qualidade)}</span>
                        </div>
                        <div class="sono-history-actions">
                            <span>${formatarDuracao(calcularDuracaoSono(registro.deitou, registro.acordei))}</span>
                            <button class="btn-apagar" onclick="apagarSono(${registro.index})">X</button>
                        </div>
                    </div>
                `).join('') : '<div class="sono-empty">Nenhum registro ainda. Comece pela noite de hoje.</div>'}
            </div>
        </div>
        `;
    },
    humor: () => {
        const registroHoje = obterHumorDeHoje();
        const mediaEnergia = historicoHumor.length
            ? Math.round(historicoHumor.slice(-7).reduce((total, registro) => total + registro.energia, 0) / Math.min(7, historicoHumor.length))
            : 0;

        return `
        <section class="page-shell mood-hero">
            <div class="page-intro">
                <span class="section-kicker">Check-in diario</span>
                <h2>Humor e energia</h2>
                <p>Um espaco curto para entender como voce esta chegando no dia.</p>
            </div>
            <div class="stats-strip">
                <div><span>Energia media</span><strong>${mediaEnergia}/10</strong></div>
                <div><span>Hoje</span><strong>${registroHoje ? registroHoje.humor : 'Aberto'}</strong></div>
            </div>
        </section>

        <section class="life-layout">
            <div class="card form-panel">
                <h3>Registrar hoje</h3>
                <div class="form-grid life-form">
                    <select id="humor-nivel">
                        <option value="Calmo">Calmo</option>
                        <option value="Animado">Animado</option>
                        <option value="Focado">Focado</option>
                        <option value="Cansado">Cansado</option>
                        <option value="Ansioso">Ansioso</option>
                    </select>
                    <input type="number" id="humor-energia" min="1" max="10" value="${registroHoje?.energia || 7}" placeholder="Energia 1-10">
                    <input type="text" id="humor-gratidao" value="${registroHoje?.gratidao || ''}" placeholder="Uma gratidao de hoje">
                    <input type="text" id="humor-foco" value="${registroHoje?.foco || ''}" placeholder="Foco principal">
                    <button onclick="salvarHumor()">Salvar check-in</button>
                </div>
            </div>

            <div class="card list-panel">
                <div class="list-panel-header"><h3>Ultimos check-ins</h3><span>${historicoHumor.length} registros</span></div>
                <div class="life-list">
                    ${historicoHumor.slice().reverse().slice(0, 7).map(registro => `
                        <div class="life-item">
                            <div><strong>${registro.humor}</strong><span>${formatarDataBR(registro.data)} | Energia ${registro.energia}/10</span></div>
                            <p>${registro.foco || registro.gratidao}</p>
                        </div>
                    `).join('') || '<div class="empty-state">Nenhum check-in registrado.</div>'}
                </div>
            </div>
        </section>
        `;
    },
    habitos: () => {
        const habitos = [
            ['agua', 'Bebi agua'],
            ['leitura', 'Li ou estudei'],
            ['movimento', 'Movimentei o corpo'],
            ['organizacao', 'Organizei algo'],
            ['pausa', 'Fiz uma pausa consciente']
        ];
        const registroHoje = obterHabitosDeHoje();
        const progresso = calcularProgressoHabitos(registroHoje);

        return `
        <section class="page-shell habits-hero">
            <div class="page-intro">
                <span class="section-kicker">Rotina</span>
                <h2>Habitos diarios</h2>
                <p>Marque pequenos compromissos que mantem o dia no eixo.</p>
            </div>
            <div class="habit-score"><strong>${progresso}%</strong><span>do dia</span></div>
        </section>

        <section class="habit-grid">
            ${habitos.map(([id, label]) => `
                <button class="habit-toggle ${registroHoje?.itens[id] ? 'done' : ''}" onclick="alternarHabito('${id}')">
                    <span>${registroHoje?.itens[id] ? 'Feito' : 'Pendente'}</span>
                    <strong>${label}</strong>
                </button>
            `).join('')}
        </section>

        <section class="card list-panel">
            <div class="list-panel-header"><h3>Historico</h3><span>${historicoHabitos.length} dias</span></div>
            <div class="life-list">
                ${historicoHabitos.slice().reverse().slice(0, 7).map(registro => `
                    <div class="life-item compact">
                        <div><strong>${formatarDataBR(registro.data)}</strong><span>${calcularProgressoHabitos(registro)}% concluido</span></div>
                    </div>
                `).join('') || '<div class="empty-state">Nenhum habito marcado ainda.</div>'}
            </div>
        </section>
        `;
    },
    alimentacao: () => {
        const refeicoesHoje = obterRefeicoesDeHoje();
        const aguaHoje = refeicoesHoje.reduce((total, refeicao) => total + refeicao.agua, 0);

        return `
        <section class="page-shell food-hero">
            <div class="page-intro">
                <span class="section-kicker">Corpo</span>
                <h2>Alimentacao</h2>
                <p>Registre refeicoes, agua e como a comida impactou sua energia.</p>
            </div>
            <div class="stats-strip">
                <div><span>Refeicoes hoje</span><strong>${refeicoesHoje.length}</strong></div>
                <div><span>Agua</span><strong>${aguaHoje}</strong></div>
            </div>
        </section>

        <section class="life-layout">
            <div class="card form-panel">
                <h3>Nova refeicao</h3>
                <div class="form-grid life-form">
                    <select id="refeicao-tipo">
                        <option value="Cafe da manha">Cafe da manha</option>
                        <option value="Almoco">Almoco</option>
                        <option value="Lanche">Lanche</option>
                        <option value="Jantar">Jantar</option>
                    </select>
                    <input type="text" id="refeicao-desc" placeholder="O que voce comeu?">
                    <input type="number" id="refeicao-agua" min="0" value="1" placeholder="Copos de agua">
                    <select id="refeicao-energia">
                        <option value="Leve">Leve</option>
                        <option value="Normal">Normal</option>
                        <option value="Pesado">Pesado</option>
                        <option value="Otimo">Otimo</option>
                    </select>
                    <button onclick="salvarRefeicao()">Salvar refeicao</button>
                </div>
            </div>

            <div class="card list-panel">
                <div class="list-panel-header"><h3>Hoje</h3><span>${refeicoesHoje.length} registros</span></div>
                <div class="life-list">
                    ${refeicoesHoje.slice().reverse().map(refeicao => `
                        <div class="life-item">
                            <div><strong>${refeicao.tipo}</strong><span>${refeicao.agua} copos | ${refeicao.energia}</span></div>
                            <p>${refeicao.descricao}</p>
                        </div>
                    `).join('') || '<div class="empty-state">Nenhuma refeicao registrada hoje.</div>'}
                </div>
            </div>
        </section>
        `;
    },
    ajustes: () => `
        <div class="card" style="grid-column: 1 / -1;">
            <h2>⚙️ Configurações do Sistema</h2>
            <p style="color: var(--text-support); margin-bottom: 20px;">Gerencie as preferências globais do seu ModoVida.</p>
            
            <div style="display: flex; flex-direction: column; gap: 20px; max-width: 500px;">
                <div class="card" style="background: #09090a; padding: 15px; border: 1px solid #29292e;">
                    <h3>🧹 Limpar Dados</h3>
                    <p style="font-size: 0.85rem; color: var(--text-support); margin-bottom: 10px; line-height: 1.4;">
                        Isso apagará o histórico de gastos, treinos, estudos e sono salvos localmente no navegador.
                    </p>
                    <button onclick="limparTodosOsDados()" style="background: #c0392b; padding: 8px 15px; border: none; color: white; border-radius: 4px; cursor: pointer;">
                        Resetar Sistema
                    </button>
                </div>

                <div class="card" style="background: #09090a; padding: 15px; border: 1px solid #29292e;">
                    <h3>👤 Perfil</h3>
                    <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 10px;">
                        <label style="font-size: 0.8rem; color: var(--text-support);">Meta Diária de Sono (Horas):</label>
                        <input type="number" id="meta-sono-global" value="8" style="padding: 10px; border-radius: 5px; background: #121214; border: 1px solid #29292e; color: white; width: 100px;">
                    </div>
                    <button onclick="alert('Configuração salva com sucesso!')" style="margin-top: 15px; padding: 8px 15px; border-radius: 4px; cursor: pointer;">
                        Salvar Alterações
                    </button>
                </div>
            </div>
        </div>
    `
};

// --- FUNÇÕES DE LÓGICA (GLOBAIS) ---

(window as any).selecionarTreino = (letra: string) => {
    treinoSelecionadoUID = letra;
    navegar('Treinos');
};

(window as any).salvarCarga = (treino: string, ex: string, valor: string) => {
    cargasSalvas[`${treino}-${ex}`] = valor;
    localStorage.setItem('cargasTreino', JSON.stringify(cargasSalvas));
};

(window as any).salvarAgenda = (dia: string, treino: string) => {
    agendaTreinos[dia] = treino;
    localStorage.setItem('agendaTreinos', JSON.stringify(agendaTreinos));
};

(window as any).registrarAnotacao = () => {
    const input = document.getElementById('nova-anotacao') as HTMLTextAreaElement;
    if (input.value) {
        const nova = {
            id: Date.now(),
            data: new Date().toLocaleDateString(),
            hora: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            texto: input.value
        };
        historicoAnotacoes.push(nova);
        localStorage.setItem('historicoAnotacoes', JSON.stringify(historicoAnotacoes));
        navegar('Home');
    }
};

(window as any).cadastrarEstudo = () => {
    const nome = (document.getElementById('nome-estudo') as HTMLInputElement).value;
    const perc = parseFloat((document.getElementById('perc-estudo') as HTMLInputElement).value);
    const meta = parseFloat((document.getElementById('meta-estudo') as HTMLInputElement)?.value || '0');
    const prioridade = (document.getElementById('prioridade-estudo') as HTMLSelectElement)?.value || 'Media';
    if (nome && !isNaN(perc)) {
        listaEstudos.push({ id: Date.now(), nome, progresso: perc, sub: "", meta: isNaN(meta) ? 0 : meta, prioridade });
        localStorage.setItem('listaEstudos', JSON.stringify(listaEstudos));
        navegar('Estudos');
    }
};

(window as any).atualizarUmEstudo = (id: number) => {
    const input = document.getElementById(`up-val-${id}`) as HTMLInputElement;
    const val = parseFloat(input.value);
    if (!isNaN(val)) {
        const estudo = listaEstudos.find(e => e.id === id);
        if (estudo) {
            estudo.progresso = val;
            localStorage.setItem('listaEstudos', JSON.stringify(listaEstudos));
            navegar('Estudos');
        }
    }
};

(window as any).removerEstudo = (id: number) => {
    listaEstudos = listaEstudos.filter(e => e.id !== id);
    localStorage.setItem('listaEstudos', JSON.stringify(listaEstudos));
    navegar('Estudos');
};

(window as any).salvarGastoExato = () => {
    const desc = (document.getElementById('fin-desc') as HTMLInputElement).value;
    const valor = parseFloat((document.getElementById('fin-valor') as HTMLInputElement).value);
    const data = (document.getElementById('fin-data') as HTMLInputElement).value;
    const categoria = (document.getElementById('fin-categoria') as HTMLSelectElement)?.value || 'Geral';
    if (desc && valor && data) {
        listaDeGastos.push({ id: Date.now(), descricao: desc, valor, data, mes: "", categoria });
        localStorage.setItem('gastos', JSON.stringify(listaDeGastos));
        navegar('Financeiro');
    }
};

(window as any).apagarGasto = (id: number) => {
    listaDeGastos = listaDeGastos.filter(g => g.id !== id);
    localStorage.setItem('gastos', JSON.stringify(listaDeGastos));
    navegar('Financeiro');
};

(window as any).iniciarTimer = (el: HTMLElement) => {
    el.style.borderColor = "var(--primary)";
    el.style.background = "rgba(130, 87, 229, 0.1)";
    alert("Descanso de 60s iniciado! Foco no treino.");
};

(window as any).salvarSono = () => {
    const deitou = (document.getElementById('sono-deitou') as HTMLInputElement).value;
    const acordei = (document.getElementById('sono-acordei') as HTMLInputElement).value;
    const qualidade = (document.getElementById('sono-qualidade') as HTMLSelectElement).value;
    const data = (document.getElementById('sono-data') as HTMLInputElement).value;
    const ritual = (document.getElementById('sono-ritual') as HTMLSelectElement).value;
    const humor = (document.getElementById('sono-humor') as HTMLSelectElement).value;

    if (deitou && acordei && data) {
        const registro: SonoRegistro = {
            id: Date.now(),
            deitou,
            acordei,
            qualidade,
            data: data.split('-').reverse().join('/'),
            ritual,
            humor
        };

        historicoSono.push(registro);
        localStorage.setItem('historicoSono', JSON.stringify(historicoSono));
        
        alert("Registro de sono salvo com sucesso! 🌙");
        navegar('Sono'); 
    } else {
        alert("Preencha os horários corretamente.");
    }
};

(window as any).apagarSono = (index: number) => {
    historicoSono = historicoSono.filter((_, registroIndex) => registroIndex !== index);
    localStorage.setItem('historicoSono', JSON.stringify(historicoSono));
    navegar('Sono');
};

(window as any).salvarHumor = () => {
    const humor = (document.getElementById('humor-nivel') as HTMLSelectElement).value;
    const energia = parseInt((document.getElementById('humor-energia') as HTMLInputElement).value, 10);
    const gratidao = (document.getElementById('humor-gratidao') as HTMLInputElement).value;
    const foco = (document.getElementById('humor-foco') as HTMLInputElement).value;
    const data = obterDataISOHoje();
    const novoRegistro = { id: Date.now(), data, humor, energia: isNaN(energia) ? 5 : energia, gratidao, foco };

    historicoHumor = historicoHumor.filter(registro => registro.data !== data);
    historicoHumor.push(novoRegistro);
    localStorage.setItem('historicoHumor', JSON.stringify(historicoHumor));
    navegar('Humor');
};

(window as any).alternarHabito = (id: string) => {
    const data = obterDataISOHoje();
    let registro = historicoHabitos.find(item => item.data === data);
    if (!registro) {
        registro = { data, itens: {} };
        historicoHabitos.push(registro);
    }

    registro.itens[id] = !registro.itens[id];
    localStorage.setItem('historicoHabitos', JSON.stringify(historicoHabitos));
    navegar('Habitos');
};

(window as any).salvarRefeicao = () => {
    const tipo = (document.getElementById('refeicao-tipo') as HTMLSelectElement).value;
    const descricao = (document.getElementById('refeicao-desc') as HTMLInputElement).value;
    const agua = parseInt((document.getElementById('refeicao-agua') as HTMLInputElement).value, 10);
    const energia = (document.getElementById('refeicao-energia') as HTMLSelectElement).value;

    if (descricao) {
        historicoRefeicoes.push({
            id: Date.now(),
            data: obterDataISOHoje(),
            tipo,
            descricao,
            agua: isNaN(agua) ? 0 : agua,
            energia
        });
        localStorage.setItem('historicoRefeicoes', JSON.stringify(historicoRefeicoes));
        navegar('Alimentacao');
    }
};

(window as any).limparTodosOsDados = () => {
    if (confirm("Tem certeza que deseja apagar TODOS os seus dados salvos? Isso não pode ser desfeito.")) {
        localStorage.clear();
        alert("Todos os dados foram limpos! A página será reiniciada.");
        window.location.reload();
    }
};

// --- NAVEGAÇÃO E RENDER ---
const conteudo = document.getElementById('conteudo-dinamico') as HTMLElement;
const botoesMenu = document.querySelectorAll('.nav-item');

function navegar(pagina: string) {
    const tituloPrincipal = document.querySelector('h1'); 
    if (tituloPrincipal) {
        tituloPrincipal.innerText = pagina.trim(); 
    }

    botoesMenu.forEach(btn => {
        if ((btn as HTMLElement).innerText.includes(pagina)) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    if (pagina.includes('Home')) {
        conteudo.innerHTML = telas.home();
        renderizarCalendario();
    } else if (pagina.includes('Estudos')) {
        conteudo.innerHTML = telas.estudos();
        listaEstudos.forEach(e => animarCírculoPequeno(`circle-${e.id}`, e.progresso));
    } else if (pagina.includes('Financeiro')) {
        conteudo.innerHTML = telas.financeiro();
    } else if (pagina.includes('Treinos')) {
        conteudo.innerHTML = telas.treinos();
    } else if (pagina.includes('Sono')) { 
        conteudo.innerHTML = telas.sono();
    } else if (pagina.includes('Humor')) {
        conteudo.innerHTML = telas.humor();
    } else if (pagina.includes('Habitos')) {
        conteudo.innerHTML = telas.habitos();
    } else if (pagina.includes('Alimentacao')) {
        conteudo.innerHTML = telas.alimentacao();
    } else if (pagina.includes('Ajustes')) { 
        conteudo.innerHTML = telas.ajustes();
    }
    
    atualizarRelogio();
}

function animarCírculoPequeno(id: string, porcentagem: number) {
    setTimeout(() => {
        const circulo = document.getElementById(id);
        if (circulo) {
            const circunferencia = 314; 
            const offset = circunferencia - (porcentagem / 100) * circunferencia;
            circulo.style.strokeDashoffset = offset.toString();
        }
    }, 100);
}

function renderizarCalendario() {
    const container = document.getElementById('container-calendario');
    if (!container) return;
    const hoje = new Date();
    const mes = hoje.getMonth();
    const ano = hoje.getFullYear();
    const primeiroDia = new Date(ano, mes, 1).getDay();
    const ultimoDia = new Date(ano, mes + 1, 0).getDate();

    let diasHTML = '';
    for (let i = 0; i < primeiroDia; i++) diasHTML += `<div class="calendar-number inactive"></div>`;
    for (let i = 1; i <= ultimoDia; i++) {
        const isHoje = i === hoje.getDate() ? 'today' : '';
        diasHTML += `<div class="calendar-number ${isHoje}">${i}</div>`;
    }

    container.innerHTML = `
        <div class="calendar-header-top"><span class="calendar-month-title">${meses[mes]} de ${ano}</span></div>
        <div class="calendar-grid-days">
            ${['D','S','T','Q','Q','S','S'].map(d => `<div class="day-name">${d}</div>`).join('')}
            ${diasHTML}
        </div>
    `;
}

// Eventos
botoesMenu.forEach(btn => {
    btn.addEventListener('click', () => navegar((btn as HTMLElement).innerText));
});

// Start
navegar('Home');
