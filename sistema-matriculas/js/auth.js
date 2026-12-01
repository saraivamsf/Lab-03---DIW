async function verificarAcesso(tipoPermitido) {

    // Verificar se existe um usuario autenticado
    const { data: { user }, error: erroAuth } =
        await supabaseClient.auth.getUser();

    if (erroAuth || !user) {
        window.location.replace("index.html");
        return null;
    }

    // Buscar perfil do usuario
    const { data: usuario, error } = await supabaseClient
        .from("usuarios")
        .select("*")
        .eq("id", user.id)
        .single();

    // Verificar permissao de acesso
    if (error || !usuario || usuario.tipo !== tipoPermitido) {
        window.location.replace("index.html");
        return null;
    }

    return usuario;
}

// Encerrar sessao
async function logout() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Erro ao sair do sistema.");
        return;
    }

    window.location.replace("index.html");
}