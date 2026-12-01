import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
        "authorization, x-client-info, apikey, content-type, traceparent, tracestate, baggage",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
};

function responder(dados: unknown, status = 200) {
    return new Response(JSON.stringify(dados), {
        status: status,
        headers: {
            ...corsHeaders,
            "Content-Type": "application/json"
        }
    });
}

Deno.serve(async (req) => {

    if (req.method === "OPTIONS") {
        return new Response(null, {
            headers: corsHeaders
        });
    }

    if (req.method !== "POST") {
        return responder({
            erro: "Método não permitido."
        }, 405);
    }

    try {

        const url = Deno.env.get("SUPABASE_URL")!;

        const chaveAdmin =
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
            JSON.parse(
                Deno.env.get("SUPABASE_SECRET_KEYS") || "{}"
            ).default;

        const admin = createClient(url, chaveAdmin, {
            auth: {
                autoRefreshToken: false,
                persistSession: false
            }
        });

        // VERIFICAR TOKEN DO SOLICITANTE

        const authorization = req.headers.get("Authorization");

        if (!authorization?.startsWith("Bearer ")) {
            return responder({
                erro: "Usuário não autenticado."
            }, 401);
        }

        const token = authorization.substring(7);

        const {
            data: { user },
            error: erroAuth
        } = await admin.auth.getUser(token);

        if (erroAuth || !user) {
            return responder({
                erro: "Sessão inválida."
            }, 401);
        }

        // VERIFICAR SE PERTENCE A SECRETARIA

        const { data: perfil, error: erroPerfil } =
            await admin
                .from("usuarios")
                .select("tipo")
                .eq("id", user.id)
                .single();

        if (erroPerfil || perfil?.tipo !== "secretaria") {
            return responder({
                erro: "Acesso não autorizado."
            }, 403);
        }

        // RECEBER DADOS DO NOVO USUARIO

        const {
            nome,
            email,
            senha,
            tipo,
            matricula,
            curso_id
        } = await req.json();

        // VALIDAR DADOS

        if (
            typeof nome !== "string" ||
            !nome.trim() ||
            typeof email !== "string" ||
            !email.trim() ||
            typeof senha !== "string" ||
            !tipo
        ) {
            return responder({
                erro: "Preencha todos os campos obrigatórios."
            }, 400);
        }

        if (senha.length < 8) {
            return responder({
                erro: "A senha deve possuir pelo menos 8 caracteres."
            }, 400);
        }

        if (!["aluno", "professor"].includes(tipo)) {
            return responder({
                erro: "Tipo de usuário inválido."
            }, 400);
        }

        if (tipo === "aluno") {

            if (!matricula || !curso_id) {
                return responder({
                    erro: "Informe a matrícula e o curso do aluno."
                }, 400);
            }

            const { data: curso, error: erroCurso } =
                await admin
                    .from("cursos")
                    .select("id")
                    .eq("id", curso_id)
                    .single();

            if (erroCurso || !curso) {
                return responder({
                    erro: "Curso não encontrado."
                }, 400);
            }
        }

        // CRIAR USUARIO NO SUPABASE AUTH

        const { data, error } =
            await admin.auth.admin.createUser({
                email: email.trim(),
                password: senha,
                email_confirm: true,
                user_metadata: {
                    nome: nome.trim()
                }
            });

        if (error || !data.user) {
            return responder({
                erro: error?.message ||
                    "Não foi possível criar o usuário."
            }, 400);
        }

        // ATUALIZAR PERFIL CRIADO PELO TRIGGER

        const { data: novoPerfil, error: erroUpdate } =
            await admin
                .from("usuarios")
                .update({
                    nome: nome.trim(),
                    tipo: tipo,
                    matricula:
                        tipo === "aluno" ? matricula : null,
                    curso_id:
                        tipo === "aluno" ? curso_id : null
                })
                .eq("id", data.user.id)
                .select("id, nome, tipo")
                .single();

        if (erroUpdate || !novoPerfil) {

            // Remover perfil antes da conta Auth
            // para respeitar a chave estrangeira

            const { error: erroLimpeza } = await admin
                .from("usuarios")
                .delete()
                .eq("id", data.user.id);

            if (!erroLimpeza) {
                const { error: erroExclusao } =
                    await admin.auth.admin.deleteUser(
                        data.user.id
                    );

                if (erroExclusao) {
                    console.error(erroExclusao);
                }
            } else {
                console.error(erroLimpeza);
            }

            return responder({
                erro: "Não foi possível configurar o perfil."
            }, 400);
        }

        return responder({
            mensagem: "Usuário criado com sucesso!",
            usuario: novoPerfil
        }, 201);

    } catch (error) {

        console.error(error);

        return responder({
            erro: "Erro interno ao cadastrar usuário."
        }, 500);
    }
});