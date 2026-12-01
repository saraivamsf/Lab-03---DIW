
let secretariaAtual;
let secaoAtual = "cursos";
let registroAtual = null;
let modal;

let banco = {};


// CONFIGURACAO DAS SECOES

const secoes = {

    cursos: {
        titulo: "Cursos",
        colunas: [
            ["nome", "Nome"],
            ["total_creditos", "Total de créditos"]
        ],
        campos: [
            { nome: "nome", label: "Nome do curso", tipo: "text" },
            { nome: "total_creditos", label: "Créditos", tipo: "number", min: 1 }
        ]
    },

    disciplinas: {
        titulo: "Disciplinas",
        colunas: [
            ["codigo", "Código"],
            ["nome", "Nome"],
            ["creditos", "Créditos"]
        ],
        campos: [
            { nome: "codigo", label: "Código", tipo: "text" },
            { nome: "nome", label: "Nome da disciplina", tipo: "text" },
            { nome: "creditos", label: "Créditos", tipo: "number", min: 1 }
        ]
    },

    usuarios: {
        titulo: "Usuários",
        semCadastro: false,
        semExclusao: true,
        colunas: [
            ["nome", "Nome"],
            ["tipo", "Tipo"],
            ["matricula", "Matrícula"],
            ["curso_id", "Curso"]
        ],
        campos: [
            { nome: "nome", label: "Nome", tipo: "text" },
            {
                nome: "tipo",
                label: "Tipo de usuário",
                tipo: "select",
                opcoes: [
                    ["aluno", "Aluno"],
                    ["professor", "Professor"],
                    ["secretaria", "Secretaria"]
                ]
            },
            {
                nome: "matricula",
                label: "Número de matrícula",
                tipo: "text",
                opcional: true
            },
            {
                nome: "curso_id",
                label: "Curso",
                tipo: "select",
                tabela: "cursos",
                opcional: true
            }
        ]
    },

    curso_disciplinas: {
        titulo: "Currículos",
        semEdicao: true,
        colunas: [
            ["curso_id", "Curso"],
            ["disciplina_id", "Disciplina"]
        ],
        campos: [
            {
                nome: "curso_id",
                label: "Curso",
                tipo: "select",
                tabela: "cursos"
            },
            {
                nome: "disciplina_id",
                label: "Disciplina",
                tipo: "select",
                tabela: "disciplinas"
            }
        ]
    },

    semestres: {
        titulo: "Semestres",
        colunas: [
            ["ano", "Ano"],
            ["periodo", "Período"],
            ["inicio_matriculas", "Início das matrículas"],
            ["fim_matriculas", "Fim das matrículas"],
            ["encerrado", "Encerrado"]
        ],
        campos: [
            { nome: "ano", label: "Ano", tipo: "number", min: 2000 },
            {
                nome: "periodo",
                label: "Período",
                tipo: "select",
                opcoes: [
                    ["1", "Primeiro semestre"],
                    ["2", "Segundo semestre"]
                ],
                numerico: true
            },
            {
                nome: "inicio_matriculas",
                label: "Início das matrículas",
                tipo: "datetime-local"
            },
            {
                nome: "fim_matriculas",
                label: "Fim das matrículas",
                tipo: "datetime-local"
            }
        ]
    },

    ofertas: {
        titulo: "Ofertas de disciplinas",
        colunas: [
            ["disciplina_id", "Disciplina"],
            ["semestre_id", "Semestre"],
            ["professor_id", "Professor"],
            ["vagas_maximas", "Vagas"],
            ["quantidade", "Matriculados"],
            ["status", "Situação"]
        ],
        campos: [
            {
                nome: "disciplina_id",
                label: "Disciplina",
                tipo: "select",
                tabela: "disciplinas"
            },
            {
                nome: "semestre_id",
                label: "Semestre",
                tipo: "select",
                tabela: "semestres"
            },
            {
                nome: "professor_id",
                label: "Professor",
                tipo: "select",
                tabela: "usuarios",
                filtro: "professor",
                opcional: true
            },
            {
                nome: "vagas_maximas",
                label: "Limite de vagas",
                tipo: "number",
                min: 3,
                max: 60,
                padrao: 60
            }
        ]
    },

    matriculas: {
        titulo: "Matrículas",
        somenteConsulta: true,
        colunas: [
            ["aluno_id", "Aluno"],
            ["oferta_id", "Disciplina"],
            ["tipo", "Tipo"],
            ["status", "Situação"],
            ["criada_em", "Data da matrícula"]
        ]
    },

    cobrancas: {
        titulo: "Cobranças",
        semCadastro: true,
        semExclusao: true,
        colunas: [
            ["aluno_id", "Aluno"],
            ["semestre_id", "Semestre"],
            ["status", "Situação"],
            ["notificada_em", "Última notificação"]
        ],
        campos: [
            {
                nome: "status",
                label: "Situação",
                tipo: "select",
                opcoes: [
                    ["pendente", "Pendente"],
                    ["processada", "Processada"],
                    ["cancelada", "Cancelada"]
                ]
            }
        ]
    }
};


// INICIALIZAR PAGINA

async function iniciar() {

    secretariaAtual = await verificarAcesso("secretaria");

    if (!secretariaAtual) return;

    document.getElementById("painel").hidden = false;

    document.getElementById("nomeSecretaria").textContent =
        "Olá, " + secretariaAtual.nome;

    modal = new bootstrap.Modal(
        document.getElementById("modalRegistro")
    );

    document.getElementById("formRegistro")
        .addEventListener("submit", salvarRegistro);

    await abrirSecao("cursos");
}


// CARREGAR DADOS DO BANCO

async function carregarDados() {

    const tabelas = Object.keys(secoes);

    const resultados = await Promise.all(
        tabelas.map(tabela =>
            supabaseClient.from(tabela).select("*")
        )
    );

    for (let i = 0; i < tabelas.length; i++) {

        if (resultados[i].error) {
            mostrarMensagem(
                resultados[i].error.message,
                "danger"
            );

            return false;
        }

        banco[tabelas[i]] = resultados[i].data;
    }

    atualizarContadores();

    return true;
}


// ATUALIZAR CONTADORES

function atualizarContadores() {

    document.getElementById("totalAlunos").textContent =
        banco.usuarios.filter(
            u => u.tipo === "aluno"
        ).length;

    document.getElementById("totalProfessores").textContent =
        banco.usuarios.filter(
            u => u.tipo === "professor"
        ).length;

    document.getElementById("totalDisciplinas").textContent =
        banco.disciplinas.length;

    document.getElementById("totalMatriculas").textContent =
        banco.matriculas.length;
}


// ABRIR SECAO

async function abrirSecao(secao) {

    secaoAtual = secao;

    const sucesso = await carregarDados();

    if (!sucesso) return;

    renderizarTabela();
}


// RENDERIZAR TABELA

function renderizarTabela() {

    const config = secoes[secaoAtual];
    const registros = banco[secaoAtual];

    document.getElementById("tituloSecao").textContent =
        config.titulo;

    document.getElementById("btnNovo").hidden =
        !!config.somenteConsulta || !!config.semCadastro;

    const cabecalho = document.getElementById(
        "cabecalhoTabela"
    );

    const corpo = document.getElementById("corpoTabela");

    cabecalho.innerHTML = "";
    corpo.innerHTML = "";

    const linhaCabecalho = document.createElement("tr");

    config.colunas.forEach(coluna => {

        const th = document.createElement("th");

        th.textContent = coluna[1];

        linhaCabecalho.appendChild(th);
    });

    if (!config.somenteConsulta) {

        const th = document.createElement("th");

        th.textContent = "Ações";

        linhaCabecalho.appendChild(th);
    }

    cabecalho.appendChild(linhaCabecalho);

    registros.forEach(registro => {

        const linha = document.createElement("tr");

        config.colunas.forEach(coluna => {

            const td = document.createElement("td");

            td.textContent = formatarValor(
                coluna[0],
                registro
            );

            linha.appendChild(td);
        });

        if (!config.somenteConsulta) {

            const acoes = document.createElement("td");

            if (!config.semEdicao) {

                criarBotao(
                    acoes,
                    "Editar",
                    "btn-warning",
                    () => abrirFormulario(registro)
                );
            }

            if (!config.semExclusao) {

                criarBotao(
                    acoes,
                    "Excluir",
                    "btn-danger",
                    () => excluirRegistro(registro)
                );
            }

            if (secaoAtual === "semestres"
                && !registro.encerrado) {

                criarBotao(
                    acoes,
                    "Encerrar",
                    "btn-dark",
                    () => encerrarSemestre(registro.id)
                );
            }

            linha.appendChild(acoes);
        }

        corpo.appendChild(linha);
    });

    if (registros.length === 0) {

        const linha = document.createElement("tr");
        const td = document.createElement("td");

        td.colSpan = config.colunas.length
            + (config.somenteConsulta ? 0 : 1);

        td.className = "text-center text-secondary";
        td.textContent = "Nenhum registro encontrado.";

        linha.appendChild(td);
        corpo.appendChild(linha);
    }
}


// FORMATAR VALORES E CHAVES ESTRANGEIRAS

function formatarValor(campo, registro) {

    const valor = registro[campo];

    switch (campo) {

        case "curso_id":
            return buscarNome("cursos", valor);

        case "disciplina_id":
            return buscarNome("disciplinas", valor);

        case "professor_id":
        case "aluno_id":
            return buscarNome("usuarios", valor);

        case "semestre_id":
            return buscarNome("semestres", valor);

        case "oferta_id":
            return buscarNome("ofertas", valor);

        case "quantidade":

            return banco.matriculas.filter(
                m => m.oferta_id === registro.id
            ).length;

        case "encerrado":
            return valor ? "Sim" : "Não";

        case "inicio_matriculas":
        case "fim_matriculas":
        case "criada_em":
        case "notificada_em":

            return valor
                ? new Date(valor).toLocaleString("pt-BR")
                : "-";

        case "tipo":

            if (valor === "obrigatoria") return "Obrigatória";
            if (valor === "optativa") return "Optativa";
            if (valor === "aluno") return "Aluno";
            if (valor === "professor") return "Professor";
            if (valor === "secretaria") return "Secretaria";

            return valor;

        default:
            return valor ?? "-";
    }
}


// BUSCAR NOME DE UM REGISTRO

function buscarNome(tabela, id) {

    const registro = banco[tabela].find(
        item => item.id === id
    );

    if (!registro) return "-";

    if (tabela === "semestres") {

        return registro.ano + "/" + registro.periodo;
    }

    if (tabela === "ofertas") {

        return buscarNome(
            "disciplinas",
            registro.disciplina_id
        ) + " - " + buscarNome(
            "semestres",
            registro.semestre_id
        );
    }

    return registro.nome;
}


// CRIAR BOTAO

function criarBotao(container, texto, classe, acao) {

    const botao = document.createElement("button");

    botao.className = "btn btn-sm me-1 mb-1 " + classe;

    botao.textContent = texto;

    botao.addEventListener("click", acao);

    container.appendChild(botao);
}


function obterCamposFormulario() {

    const campos = secoes[secaoAtual].campos;

    if (secaoAtual === "usuarios" && !registroAtual) {

        return [
            campos[0],
            {
                nome: "email",
                label: "E-mail",
                tipo: "email"
            },
            {
                nome: "senha",
                label: "Senha",
                tipo: "password",
                minLength: 8
            },
            ...campos.slice(1).map(campo => {

                if (campo.nome === "tipo") {

                    return {
                        ...campo,
                        opcoes: [
                            ["aluno", "Aluno"],
                            ["professor", "Professor"]
                        ]
                    };
                }

                return campo;
            })
        ];
    }

    return campos;
}

// ABRIR FORMULARIO

function abrirFormulario(registro = null) {

    registroAtual = registro;

    const config = secoes[secaoAtual];

    document.getElementById("tituloModal").textContent =
        (registro ? "Editar - " : "Cadastrar - ")
        + config.titulo;

    document.getElementById("mensagemModal").textContent = "";
    document.getElementById("mensagemModal").className = "";

    const container = document.getElementById(
        "camposFormulario"
    );

    container.innerHTML = "";

    obterCamposFormulario().forEach(campo => {

        const div = document.createElement("div");

        div.className = "mb-3";

        const label = document.createElement("label");

        label.className = "form-label";
        label.textContent = campo.label;
        label.htmlFor = "campo-" + campo.nome;

        let input;

        if (campo.tipo === "select") {

            input = document.createElement("select");

            input.className = "form-select";

            input.add(new Option("Selecione", ""));

            if (campo.tabela) {

                let opcoes = banco[campo.tabela];

                if (campo.filtro) {

                    opcoes = opcoes.filter(
                        item => item.tipo === campo.filtro
                    );
                }

                opcoes.forEach(item => {

                    input.add(
                        new Option(
                            buscarNome(campo.tabela, item.id),
                            item.id
                        )
                    );
                });

            } else {

                campo.opcoes.forEach(opcao => {

                    input.add(
                        new Option(opcao[1], opcao[0])
                    );
                });
            }

        } else {

            input = document.createElement("input");

            input.className = "form-control";

            input.type = campo.tipo;

            if (campo.min !== undefined) {
                input.min = campo.min;
            }

            if (campo.max !== undefined) {
                input.max = campo.max;
            }
        }

        input.id = "campo-" + campo.nome;

        input.required = !campo.opcional;
        if (campo.minLength) {
            input.minLength = campo.minLength;
        }

        let valor = registro
            ? registro[campo.nome]
            : campo.padrao;

        if (campo.tipo === "datetime-local" && valor) {

            const data = new Date(valor);

            data.setMinutes(
                data.getMinutes() - data.getTimezoneOffset()
            );

            valor = data.toISOString().slice(0, 16);
        }

        if (
            registro &&
            secaoAtual === "usuarios" &&
            campo.nome === "tipo"
        ) {
            input.disabled = true;
        }

        // Nao alterar disciplina ou semestre de uma
        // oferta que ja possui matriculas
        if (
            registro &&
            secaoAtual === "ofertas" &&
            ["disciplina_id", "semestre_id"].includes(campo.nome) &&
            banco.matriculas.some(
                m => m.oferta_id === registro.id
            )
        ) {
            input.disabled = true;
        }

        div.appendChild(label);
        div.appendChild(input);

        container.appendChild(div);
    });

    modal.show();
}


// SALVAR REGISTRO

async function salvarRegistro(event) {

    event.preventDefault();

    const config = secoes[secaoAtual];

    const dados = {};

    obterCamposFormulario().forEach(campo => {

        const input = document.getElementById(
            "campo-" + campo.nome
        );

        if (input.disabled) return;

        let valor = input.value;

        if (valor === "" && campo.opcional) {

            valor = null;

        } else if (
            campo.tipo === "number" ||
            campo.numerico ||
            (campo.tabela && campo.tabela !== "usuarios")
        ) {

            valor = Number(valor);

        } else if (campo.tipo === "datetime-local") {

            valor = new Date(valor).toISOString();
        }

        dados[campo.nome] = valor;
    });

    // Validar datas do semestre
    if (secaoAtual === "semestres") {

        if (
            new Date(dados.fim_matriculas) <=
            new Date(dados.inicio_matriculas)
        ) {

            mostrarErroModal(
                "A data final deve ser posterior à inicial."
            );

            return;
        }

        if (registroAtual?.encerrado) {

            mostrarErroModal(
                "Não é possível editar um semestre encerrado."
            );

            return;
        }
    }

    // Validar quantidade de vagas
    if (secaoAtual === "ofertas" && registroAtual) {

        const quantidade = banco.matriculas.filter(
            m => m.oferta_id === registroAtual.id
        ).length;

        if (dados.vagas_maximas < quantidade) {

            mostrarErroModal(
                "O limite não pode ser menor que o total de matrículas."
            );

            return;
        }
    }

    // CADASTRAR USUARIO PELO SUPABASE AUTH

    if (secaoAtual === "usuarios" && !registroAtual) {

        await cadastrarUsuario(dados);

        return;
    }

    let resultado;

    if (registroAtual) {

        resultado = await supabaseClient
            .from(secaoAtual)
            .update(dados)
            .eq("id", registroAtual.id)
            .select();

    } else {

        resultado = await supabaseClient
            .from(secaoAtual)
            .insert(dados)
            .select();
    }

    if (resultado.error || !resultado.data?.length) {

        mostrarErroModal(
            resultado.error?.message ||
            "Não foi possível salvar o registro."
        );

        return;
    }

    modal.hide();

    mostrarMensagem(
        "Registro salvo com sucesso!",
        "success"
    );

    await abrirSecao(secaoAtual);
}


// EXCLUIR REGISTRO

async function excluirRegistro(registro) {

    if (!confirm("Deseja realmente excluir este registro?")) {
        return;
    }

    let consulta = supabaseClient
        .from(secaoAtual)
        .delete();

    // CURSO_DISCIPLINAS possui chave primaria composta

    if (secaoAtual === "curso_disciplinas") {

        consulta = consulta
            .eq("curso_id", registro.curso_id)
            .eq("disciplina_id", registro.disciplina_id);

    } else {

        consulta = consulta.eq("id", registro.id);
    }

    const { data, error } = await consulta.select();

    if (error || !data?.length) {

        mostrarMensagem(
            error?.message || "Registro não encontrado.",
            "danger"
        );

        return;
    }

    mostrarMensagem(
        "Registro excluído com sucesso!",
        "success"
    );

    await abrirSecao(secaoAtual);
}


// ENCERRAR SEMESTRE

async function encerrarSemestre(id) {

    const semestre = banco.semestres.find(
        s => s.id === id
    );

    if (!semestre) return;

    if (
        Date.now() <
        new Date(semestre.fim_matriculas).getTime()
    ) {

        mostrarMensagem(
            "O período de matrículas ainda está aberto.",
            "danger"
        );

        return;
    }

    if (!confirm(
        "Deseja encerrar as matrículas deste semestre? " +
        "Disciplinas com menos de três alunos serão canceladas."
    )) {
        return;
    }

    const { error } = await supabaseClient.rpc(
        "encerrar_semestre",
        {
            p_semestre_id: id
        }
    );

    if (error) {

        mostrarMensagem(error.message, "danger");

        return;
    }

    mostrarMensagem(
        "Semestre encerrado com sucesso!",
        "success"
    );

    await abrirSecao("semestres");
}


// MENSAGEM PRINCIPAL

function mostrarMensagem(texto, tipo) {

    const mensagem = document.getElementById("mensagem");

    mensagem.className = "alert alert-" + tipo;

    mensagem.textContent = texto;
}


// MENSAGEM DO FORMULARIO

function mostrarErroModal(texto) {

    const mensagem = document.getElementById(
        "mensagemModal"
    );

    mensagem.className = "alert alert-danger";

    mensagem.textContent = texto;
}


async function cadastrarUsuario(dados) {

    if (dados.senha.length < 8) {

        mostrarErroModal(
            "A senha deve possuir pelo menos 8 caracteres."
        );

        return;
    }

    if (
        dados.tipo === "aluno" &&
        (!dados.matricula || !dados.curso_id)
    ) {

        mostrarErroModal(
            "Informe a matrícula e o curso do aluno."
        );

        return;
    }

    const { data, error } = await supabaseClient.functions
        .invoke("criar-usuario", {
            body: dados
        });

    if (error) {

        let mensagem = error.message;

        if (error.context?.json) {

            try {

                const resposta = await error.context.json();

                mensagem = resposta.erro || mensagem;

            } catch {
                // Manter mensagem original
            }
        }

        mostrarErroModal(mensagem);

        return;
    }

    if (data?.erro) {

        mostrarErroModal(data.erro);

        return;
    }

    modal.hide();

    mostrarMensagem(
        "Usuário cadastrado com sucesso!",
        "success"
    );

    await abrirSecao("usuarios");
}


iniciar();
