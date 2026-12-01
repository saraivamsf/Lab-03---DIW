const formLogin = document.getElementById("formLogin");

formLogin.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = document.getElementById("email").value;
    const senha = document.getElementById("senha").value;
    const mensagem = document.getElementById("mensagem");

    mensagem.textContent = "";

    // Autenticar usuario
    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: senha
    });

    if (error) {
        mensagem.textContent = "E-mail ou senha inválidos.";
        return;
    }

    // Buscar perfil do usuario
    const { data: usuario, error: erroUsuario } = await supabaseClient
        .from("usuarios")
        .select("*")
        .eq("id", data.user.id)
        .single();

    if (erroUsuario) {
        await supabaseClient.auth.signOut();
        mensagem.textContent = "Erro ao buscar usuário.";
        return;
    }

    // Redirecionar de acordo com o tipo
    switch (usuario.tipo) {

        case "aluno":
            window.location.href = "aluno.html";
            break;

        case "professor":
            window.location.href = "professor.html";
            break;

        case "secretaria":
            window.location.href = "secretaria.html";
            break;

        default:
            await supabaseClient.auth.signOut();
            mensagem.textContent = "Tipo de usuário inválido.";
    }
});