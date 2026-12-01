
let alunoAtual;
let semestreAtual;
let matriculas = [];

// INICIALIZAR PAGINA

async function iniciar() {

    alunoAtual = await verificarAcesso("aluno");

    if (!alunoAtual) return;

    document.getElementById("painel").hidden = false;

    document.getElementById("nomeAluno").textContent =
        "Olá, " + alunoAtual.nome;

    const { data, error } = await supabaseClient
        .from("semestres")
        .select("*")
        .order("ano", { ascending: false })
        .order("periodo", { ascending: false })
        .limit(1)
        .maybeSingle();

    if (error || !data) {
        mostrarMensagem("Semestre não encontrado.", "danger");
        return;
    }

    semestreAtual = data;

    mostrarPeriodoMatriculas();

    await atualizarPagina();
}


// ATUALIZAR PAGINA

async function atualizarPagina() {

    const sucesso = await carregarMatriculas();

    if (!sucesso) return;

    await carregarDisciplinas();

    atualizarContadores();
}


// CARREGAR MATRICULAS DO ALUNO

async function carregarMatriculas() {

    const { data, error } = await supabaseClient
        .from("matriculas")
        .select(`
            id,
            tipo,
            status,
            oferta_id,
            ofertas!inner (
                semestre_id,
                status,
                disciplinas (
                    nome,
                    creditos
                )
            )
        `)
        .eq("aluno_id", alunoAtual.id)
        .eq("ofertas.semestre_id", semestreAtual.id);

    if (error) {
        mostrarMensagem(error.message, "danger");
        return false;
    }

    matriculas = data;

    const tabela = document.getElementById("minhasMatriculas");

    tabela.innerHTML = "";

    if (matriculas.length === 0) {

        tabela.innerHTML = `
            <tr>
                <td colspan="5" class="text-center">
                    Nenhuma matrícula realizada.
                </td>
            </tr>
        `;

        return true;
    }

    matriculas.forEach(m => {

        const disciplina = m.ofertas.disciplinas;

        tabela.innerHTML += `
            <tr>
                <td>${escaparHTML(disciplina.nome)}</td>
                <td>${disciplina.creditos}</td>
                <td>${m.tipo}</td>
                <td>${formatarStatus(m.status)}</td>
                <td>
                    <button
                        class="btn btn-danger btn-sm"
                        onclick="cancelarMatricula(${m.id})"
                        ${periodoAberto() ? "" : "disabled"}>
                        Cancelar
                    </button>
                </td>
            </tr>
        `;
    });

    return true;
}


// CARREGAR DISCIPLINAS DISPONIVEIS


async function carregarDisciplinas() {

    const { data, error } = await supabaseClient
        .from("ofertas")
        .select(`
            id,
            status,
            vagas_maximas,
            disciplinas (
                codigo,
                nome,
                creditos
            )
        `)
        .eq("semestre_id", semestreAtual.id)
        .eq("status", "planejada");

    if (error) {
        mostrarMensagem(error.message, "danger");
        return;
    }

    const tabela = document.getElementById(
        "disciplinasDisponiveis"
    );

    tabela.innerHTML = "";

    // Remover disciplinas em que o aluno ja esta matriculado
    const ofertas = data.filter(oferta =>
        !matriculas.some(m => m.oferta_id === oferta.id)
    );

    // Consultar vagas restantes no Supabase
    const resultados = await Promise.all(
        ofertas.map(oferta =>
            supabaseClient.rpc("vagas_disponiveis", {
                p_oferta_id: oferta.id
            })
        )
    );

    ofertas.forEach((oferta, i) => {

        const disciplina = oferta.disciplinas;
        const resultado = resultados[i];

        const vagas = resultado.data;

        const indisponivel =
            !!resultado.error || vagas == null;

        const lotada = !indisponivel && vagas === 0;

        const bloqueada =
            !periodoAberto() || lotada || indisponivel;

        tabela.innerHTML += `
            <tr>
                <td>${escaparHTML(disciplina.codigo)}</td>

                <td>${escaparHTML(disciplina.nome)}</td>

                <td>${disciplina.creditos}</td>

                <td>
                    <span class="badge ${
                        indisponivel ? "bg-secondary" :
                        lotada ? "bg-danger" : "bg-success"
                    }">
                        ${indisponivel ? "Indisponível" :
                          lotada ? "Lotada" :
                          vagas + " / " + oferta.vagas_maximas}
                    </span>
                </td>

                <td>
                    <select
                        class="form-select form-select-sm"
                        id="tipo-${oferta.id}"
                        ${bloqueada ? "disabled" : ""}>

                        <option value="obrigatoria">
                            Obrigatória
                        </option>

                        <option value="optativa">
                            Optativa
                        </option>

                    </select>
                </td>

                <td>
                    <button
                        class="btn btn-success btn-sm"
                        onclick="realizarMatricula(${oferta.id})"
                        ${bloqueada ? "disabled" : ""}>

                        ${lotada ? "Lotada" : "Matricular"}

                    </button>
                </td>
            </tr>
        `;
    });

    if (ofertas.length === 0) {

        tabela.innerHTML = `
            <tr>
                <td colspan="6" class="text-center">
                    Nenhuma disciplina disponível.
                </td>
            </tr>
        `;
    }
}



// REALIZAR MATRICULA

async function realizarMatricula(ofertaId) {

    const tipo = document.getElementById(
        "tipo-" + ofertaId
    ).value;

    const { error } = await supabaseClient
        .from("matriculas")
        .insert({
            aluno_id: alunoAtual.id,
            oferta_id: ofertaId,
            tipo: tipo
        });

    if (error) {
        mostrarMensagem(error.message, "danger");
        return;
    }

    mostrarMensagem(
        "Matrícula realizada com sucesso!",
        "success"
    );

    await atualizarPagina();
}


// CANCELAR MATRICULA

async function cancelarMatricula(matriculaId) {

    if (!confirm("Deseja cancelar esta matrícula?")) {
        return;
    }

    const { data, error } = await supabaseClient
        .from("matriculas")
        .delete()
        .eq("id", matriculaId)
        .eq("aluno_id", alunoAtual.id)
        .select("id");

    if (error || !data?.length) {
        mostrarMensagem(
            error?.message || "Matrícula não encontrada.",
            "danger"
        );
        return;
    }

    mostrarMensagem(
        "Matrícula cancelada com sucesso!",
        "success"
    );

    await atualizarPagina();
}


// ATUALIZAR CONTADORES

function atualizarContadores() {

    const obrigatorias = matriculas.filter(
        m => m.tipo === "obrigatoria"
            && ["pendente", "confirmada"].includes(m.status)
    ).length;

    const optativas = matriculas.filter(
        m => m.tipo === "optativa"
            && ["pendente", "confirmada"].includes(m.status)
    ).length;

    document.getElementById("totalObrigatorias").textContent =
        obrigatorias + " / 4";

    document.getElementById("totalOptativas").textContent =
        optativas + " / 2";
}


// VERIFICAR PERIODO

function periodoAberto() {

    const agora = Date.now();

    return !semestreAtual.encerrado
        && agora >= new Date(semestreAtual.inicio_matriculas).getTime()
        && agora < new Date(semestreAtual.fim_matriculas).getTime();
}


// EXIBIR MENSAGEM

function mostrarMensagem(texto, tipo) {

    const mensagem = document.getElementById("mensagem");

    mensagem.className = "alert alert-" + tipo;
    mensagem.textContent = texto;
}


// PROTEGER TEXTOS INSERIDOS NO HTML

function escaparHTML(texto) {

    const elemento = document.createElement("div");

    elemento.textContent = texto;

    return elemento.innerHTML;
}

function mostrarPeriodoMatriculas() {

    const elemento = document.getElementById(
        "periodoMatriculas"
    );

    const inicio = new Date(
        semestreAtual.inicio_matriculas
    ).toLocaleString("pt-BR");

    const fim = new Date(
        semestreAtual.fim_matriculas
    ).toLocaleString("pt-BR");

    const aberto = periodoAberto();

    elemento.className = aberto
        ? "alert alert-success"
        : "alert alert-warning";

    elemento.textContent =
        `Matrículas ${aberto ? "abertas" : "fechadas"} | ` +
        `Semestre ${semestreAtual.ano}/${semestreAtual.periodo} | ` +
        `Período: ${inicio} até ${fim}`;
}

function formatarStatus(status) {

    switch (status) {

        case "pendente":
            return '<span class="badge bg-warning text-dark">Pendente</span>';

        case "confirmada":
            return '<span class="badge bg-success">Confirmada</span>';

        case "cancelada":
            return '<span class="badge bg-danger">Cancelada</span>';

        case "nao_utilizada":
            return '<span class="badge bg-secondary">Não utilizada</span>';

        default:
            return "-";
    }
}

iniciar();
