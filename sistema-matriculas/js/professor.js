
let professorAtual;
let disciplinasProfessor = [];


// INICIALIZAR PAGINA

async function iniciar() {

    professorAtual = await verificarAcesso("professor");

    if (!professorAtual) return;

    document.getElementById("painel").hidden = false;

    document.getElementById("nomeProfessor").textContent =
        "Olá, " + professorAtual.nome;

    await carregarDisciplinas();
}


// CARREGAR DISCIPLINAS DO PROFESSOR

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
            ),
            semestres (
                ano,
                periodo
            ),
            matriculas (
                count
            )
        `)
        .eq("professor_id", professorAtual.id)
        .in("matriculas.status", ["pendente", "confirmada"]);

    if (error) {
        mostrarMensagem(error.message, "danger");
        return;
    }

    disciplinasProfessor = data;

    const tabela = document.getElementById(
        "minhasDisciplinas"
    );

    tabela.innerHTML = "";

    let totalMatriculas = 0;

    disciplinasProfessor.forEach(oferta => {

        const disciplina = oferta.disciplinas;
        const semestre = oferta.semestres;

        const quantidade = oferta.matriculas[0]?.count || 0;

        totalMatriculas += quantidade;

        tabela.innerHTML += `
            <tr>
                <td>${escaparHTML(disciplina.codigo)}</td>

                <td>${escaparHTML(disciplina.nome)}</td>

                <td>${semestre.ano}/${semestre.periodo}</td>

                <td>
                    ${quantidade} / ${oferta.vagas_maximas}
                </td>

                <td>
                    ${escaparHTML(oferta.status)}
                </td>

                <td>
                    <button
                        class="btn btn-primary btn-sm"
                        onclick="carregarAlunos(${oferta.id})">

                        Ver alunos

                    </button>
                </td>

            </tr>
        `;
    });

    if (disciplinasProfessor.length === 0) {

        tabela.innerHTML = `
            <tr>
                <td colspan="6" class="text-center">
                    Nenhuma disciplina vinculada.
                </td>
            </tr>
        `;
    }

    document.getElementById("totalDisciplinas").textContent =
        disciplinasProfessor.length;

    document.getElementById("totalMatriculas").textContent =
        totalMatriculas;
}


// CARREGAR ALUNOS MATRICULADOS

async function carregarAlunos(ofertaId) {

    const oferta = disciplinasProfessor.find(
        o => o.id === ofertaId
    );

    if (!oferta) return;

    const { data, error } = await supabaseClient
        .from("matriculas")
        .select(`
            id,
            tipo,
            usuarios (
                nome,
                matricula
            )
        `)
        .eq("oferta_id", ofertaId)
        .in("status", ["pendente", "confirmada"]);

    if (error) {
        mostrarMensagem(error.message, "danger");
        return;
    }

    document.getElementById("cardAlunos").hidden = false;

    document.getElementById("tituloDisciplina").textContent =
        "Alunos matriculados - " + oferta.disciplinas.nome;

    const tabela = document.getElementById(
        "alunosMatriculados"
    );

    tabela.innerHTML = "";

    if (data.length === 0) {

        tabela.innerHTML = `
            <tr>
                <td colspan="3" class="text-center">
                    Nenhum aluno matriculado.
                </td>
            </tr>
        `;

    } else {

        data.forEach(m => {

            tabela.innerHTML += `
                <tr>

                    <td>
                        ${escaparHTML(m.usuarios?.matricula || "-")}
                    </td>

                    <td>
                        ${escaparHTML(m.usuarios?.nome || "Indisponível")}
                    </td>

                    <td>
                        ${m.tipo === "obrigatoria"
                            ? "Obrigatória"
                            : "Optativa"}
                    </td>

                </tr>
            `;
        });
    }

    document.getElementById("cardAlunos").scrollIntoView({
        behavior: "smooth"
    });
}


// EXIBIR MENSAGENS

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


iniciar();
