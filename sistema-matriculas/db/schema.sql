
BEGIN;

-- =============================================
-- 1. CRIACAO DAS TABELAS
-- =============================================

CREATE TABLE public.cursos (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome VARCHAR(100) NOT NULL UNIQUE,
    total_creditos INT NOT NULL CHECK (total_creditos > 0)
);

CREATE TABLE public.disciplinas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    nome VARCHAR(100) NOT NULL,
    creditos INT NOT NULL CHECK (creditos > 0)
);

CREATE TABLE public.curso_disciplinas (
    curso_id BIGINT NOT NULL REFERENCES public.cursos(id),
    disciplina_id BIGINT NOT NULL REFERENCES public.disciplinas(id),
    PRIMARY KEY (curso_id, disciplina_id)
);

CREATE TABLE public.semestres (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ano INT NOT NULL,
    periodo INT NOT NULL CHECK (periodo IN (1, 2)),
    inicio_matriculas TIMESTAMPTZ NOT NULL,
    fim_matriculas TIMESTAMPTZ NOT NULL,
    encerrado BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (ano, periodo),
    CHECK (fim_matriculas > inicio_matriculas)
);

CREATE TABLE public.usuarios (
    id UUID PRIMARY KEY REFERENCES auth.users(id),
    nome VARCHAR(150) NOT NULL,
    tipo VARCHAR(20) NOT NULL DEFAULT 'aluno',
    matricula VARCHAR(30) UNIQUE,
    curso_id BIGINT REFERENCES public.cursos(id),
    CHECK (tipo IN ('aluno', 'professor', 'secretaria'))
);

CREATE TABLE public.ofertas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    disciplina_id BIGINT NOT NULL REFERENCES public.disciplinas(id),
    semestre_id BIGINT NOT NULL REFERENCES public.semestres(id),
    professor_id UUID REFERENCES public.usuarios(id),
    vagas_maximas INT NOT NULL DEFAULT 60,
    status VARCHAR(20) NOT NULL DEFAULT 'planejada',
    CHECK (vagas_maximas BETWEEN 3 AND 60),
    CHECK (status IN ('planejada', 'ativa', 'cancelada')),
    UNIQUE (disciplina_id, semestre_id)
);

CREATE TABLE public.matriculas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    aluno_id UUID NOT NULL REFERENCES public.usuarios(id),
    oferta_id BIGINT NOT NULL REFERENCES public.ofertas(id),
    tipo VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pendente',
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (tipo IN ('obrigatoria', 'optativa')),
    CHECK (
        status IN (
            'pendente',
            'confirmada',
            'cancelada',
            'nao_utilizada'
        )
    ),
    UNIQUE (aluno_id, oferta_id)
);

CREATE TABLE public.cobrancas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    aluno_id UUID NOT NULL REFERENCES public.usuarios(id),
    semestre_id BIGINT NOT NULL REFERENCES public.semestres(id),
    status VARCHAR(20) NOT NULL DEFAULT 'pendente',
    notificada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (status IN ('pendente', 'processada', 'cancelada')),
    UNIQUE (aluno_id, semestre_id)
);


-- =============================================
-- 2. INDICES
-- =============================================

CREATE INDEX idx_matriculas_aluno
ON public.matriculas(aluno_id);

CREATE INDEX idx_matriculas_oferta
ON public.matriculas(oferta_id);

CREATE INDEX idx_ofertas_semestre
ON public.ofertas(semestre_id);

CREATE INDEX idx_ofertas_professor
ON public.ofertas(professor_id);


-- =============================================
-- 3. SUPABASE AUTH
-- =============================================

CREATE OR REPLACE FUNCTION public.criar_perfil_usuario()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    INSERT INTO public.usuarios (id, nome, tipo)
    VALUES (
        NEW.id,
        COALESCE(
            NULLIF(NEW.raw_user_meta_data ->> 'nome', ''),
            SPLIT_PART(NEW.email, '@', 1),
            'Usuario'
        ),
        'aluno'
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_criar_perfil
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.criar_perfil_usuario();


-- =============================================
-- 4. VERIFICACAO DE SECRETARIA
-- =============================================

CREATE OR REPLACE FUNCTION public.eh_secretaria()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.usuarios
        WHERE id = auth.uid()
          AND tipo = 'secretaria'
    );
$$;

REVOKE ALL ON FUNCTION public.eh_secretaria()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.eh_secretaria()
TO authenticated;


-- =============================================
-- 5. VALIDACAO DE PROFESSORES
-- =============================================

CREATE OR REPLACE FUNCTION public.validar_professor()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.professor_id IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM public.usuarios
           WHERE id = NEW.professor_id
             AND tipo = 'professor'
       ) THEN
        RAISE EXCEPTION 'Usuario informado nao e professor';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_validar_professor
BEFORE INSERT OR UPDATE OF professor_id
ON public.ofertas
FOR EACH ROW
EXECUTE FUNCTION public.validar_professor();


-- =============================================
-- 6. VALIDACAO DE MATRICULAS
-- =============================================

CREATE OR REPLACE FUNCTION public.validar_matricula()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_semestre_id BIGINT;
    v_inicio TIMESTAMPTZ;
    v_fim TIMESTAMPTZ;
    v_encerrado BOOLEAN;
    v_status TEXT;
    v_vagas INT;
    v_tipo_usuario TEXT;
    v_total INT;
    v_escolhas INT;
BEGIN
    SELECT tipo
    INTO v_tipo_usuario
    FROM public.usuarios
    WHERE id = NEW.aluno_id;

    IF v_tipo_usuario IS DISTINCT FROM 'aluno' THEN
        RAISE EXCEPTION 'Somente alunos podem se matricular';
    END IF;

    SELECT semestre_id
    INTO v_semestre_id
    FROM public.ofertas
    WHERE id = NEW.oferta_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Oferta nao encontrada';
    END IF;

    SELECT inicio_matriculas, fim_matriculas, encerrado
    INTO v_inicio, v_fim, v_encerrado
    FROM public.semestres
    WHERE id = v_semestre_id
    FOR UPDATE;

    IF v_encerrado
       OR clock_timestamp() < v_inicio
       OR clock_timestamp() >= v_fim THEN
        RAISE EXCEPTION 'Fora do periodo de matriculas';
    END IF;

    SELECT status, vagas_maximas
    INTO v_status, v_vagas
    FROM public.ofertas
    WHERE id = NEW.oferta_id
      AND semestre_id = v_semestre_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Oferta alterada ou inexistente';
    END IF;

    IF v_status <> 'planejada' THEN
        RAISE EXCEPTION 'Disciplina indisponivel';
    END IF;

    SELECT COUNT(*)
    INTO v_total
    FROM public.matriculas
    WHERE oferta_id = NEW.oferta_id;

    IF v_total >= v_vagas THEN
        RAISE EXCEPTION 'Disciplina sem vagas disponiveis';
    END IF;

    SELECT COUNT(*)
    INTO v_escolhas
    FROM public.matriculas m
    JOIN public.ofertas o ON m.oferta_id = o.id
    WHERE m.aluno_id = NEW.aluno_id
      AND o.semestre_id = v_semestre_id
      AND m.tipo = NEW.tipo;

    IF NEW.tipo = 'obrigatoria' AND v_escolhas >= 4 THEN
        RAISE EXCEPTION
            'Limite de 4 disciplinas obrigatorias atingido';
    END IF;

    IF NEW.tipo = 'optativa' AND v_escolhas >= 2 THEN
        RAISE EXCEPTION
            'Limite de 2 disciplinas optativas atingido';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_validar_matricula
BEFORE INSERT ON public.matriculas
FOR EACH ROW
EXECUTE FUNCTION public.validar_matricula();


-- =============================================
-- 7. CANCELAMENTO DE MATRICULAS
-- =============================================

CREATE OR REPLACE FUNCTION public.validar_cancelamento()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_inicio TIMESTAMPTZ;
    v_fim TIMESTAMPTZ;
    v_encerrado BOOLEAN;
BEGIN
    SELECT s.inicio_matriculas,
           s.fim_matriculas,
           s.encerrado
    INTO v_inicio, v_fim, v_encerrado
    FROM public.ofertas o
    JOIN public.semestres s
        ON o.semestre_id = s.id
    WHERE o.id = OLD.oferta_id
    FOR UPDATE OF s;

    IF v_encerrado
       OR clock_timestamp() < v_inicio
       OR clock_timestamp() >= v_fim THEN
        RAISE EXCEPTION
            'Cancelamento fora do periodo permitido';
    END IF;

    RETURN OLD;
END;
$$;

CREATE TRIGGER trigger_validar_cancelamento
BEFORE DELETE ON public.matriculas
FOR EACH ROW
EXECUTE FUNCTION public.validar_cancelamento();


-- =============================================
-- 8. SISTEMA DE COBRANCAS
-- =============================================

CREATE OR REPLACE FUNCTION public.notificar_cobranca()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_semestre_id BIGINT;
    v_aluno_id UUID;
    v_oferta_id BIGINT;
    v_total INT;
BEGIN
    IF TG_OP = 'DELETE' THEN
        v_aluno_id := OLD.aluno_id;
        v_oferta_id := OLD.oferta_id;
    ELSE
        v_aluno_id := NEW.aluno_id;
        v_oferta_id := NEW.oferta_id;
    END IF;

    SELECT semestre_id
    INTO v_semestre_id
    FROM public.ofertas
    WHERE id = v_oferta_id;

    SELECT COUNT(*)
    INTO v_total
    FROM public.matriculas m
    JOIN public.ofertas o ON m.oferta_id = o.id
    WHERE m.aluno_id = v_aluno_id
      AND o.semestre_id = v_semestre_id
      AND o.status <> 'cancelada';

    INSERT INTO public.cobrancas (
        aluno_id,
        semestre_id,
        status,
        notificada_em
    )
    VALUES (
        v_aluno_id,
        v_semestre_id,
        CASE
            WHEN v_total = 0 THEN 'cancelada'
            ELSE 'pendente'
        END,
        NOW()
    )
    ON CONFLICT (aluno_id, semestre_id)
    DO UPDATE SET
        status = EXCLUDED.status,
        notificada_em = NOW();

    RETURN NULL;
END;
$$;

CREATE TRIGGER trigger_notificar_cobranca
AFTER INSERT OR DELETE ON public.matriculas
FOR EACH ROW
EXECUTE FUNCTION public.notificar_cobranca();


-- =============================================
-- 9. ENCERRAMENTO E SUBSTITUICAO DE OPTATIVAS
-- =============================================

CREATE OR REPLACE FUNCTION public.encerrar_semestre(
    p_semestre_id BIGINT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_fim TIMESTAMPTZ;
    v_encerrado BOOLEAN;
    v_canceladas INT;
BEGIN
    IF NOT public.eh_secretaria()
       AND NOT (
           auth.uid() IS NULL
           AND SESSION_USER IN ('postgres', 'supabase_admin')
       ) THEN
        RAISE EXCEPTION 'Operacao nao autorizada';
    END IF;

    SELECT fim_matriculas, encerrado
    INTO v_fim, v_encerrado
    FROM public.semestres
    WHERE id = p_semestre_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Semestre nao encontrado';
    END IF;

    IF v_encerrado THEN
        RAISE EXCEPTION 'Semestre ja encerrado';
    END IF;

    IF clock_timestamp() < v_fim THEN
        RAISE EXCEPTION 'Periodo de matriculas ainda aberto';
    END IF;

    UPDATE public.ofertas o
    SET status = CASE
        WHEN (
            SELECT COUNT(*)
            FROM public.matriculas m
            WHERE m.oferta_id = o.id
        ) >= 3 THEN 'ativa'
        ELSE 'cancelada'
    END
    WHERE o.semestre_id = p_semestre_id;

    LOOP

        UPDATE public.matriculas m
        SET status = CASE
            WHEN o.status = 'cancelada'
                THEN 'cancelada'
            WHEN m.tipo = 'obrigatoria'
                THEN 'confirmada'
            ELSE 'nao_utilizada'
        END
        FROM public.ofertas o
        WHERE m.oferta_id = o.id
          AND o.semestre_id = p_semestre_id;

        WITH faltantes AS (
            SELECT
                m.aluno_id,
                COUNT(*) AS quantidade
            FROM public.matriculas m
            JOIN public.ofertas o ON m.oferta_id = o.id
            WHERE o.semestre_id = p_semestre_id
              AND m.tipo = 'obrigatoria'
              AND m.status = 'cancelada'
            GROUP BY m.aluno_id
        ),

        alternativas AS (
            SELECT
                m.id,
                m.aluno_id,
                ROW_NUMBER() OVER (
                    PARTITION BY m.aluno_id
                    ORDER BY m.criada_em, m.id
                ) AS prioridade
            FROM public.matriculas m
            JOIN public.ofertas o ON m.oferta_id = o.id
            WHERE o.semestre_id = p_semestre_id
              AND m.tipo = 'optativa'
              AND o.status = 'ativa'
        )

        UPDATE public.matriculas m
        SET status = 'confirmada'
        FROM alternativas a
        JOIN faltantes f ON a.aluno_id = f.aluno_id
        WHERE m.id = a.id
          AND a.prioridade <= f.quantidade;

        UPDATE public.ofertas o
        SET status = 'cancelada'
        WHERE o.semestre_id = p_semestre_id
          AND o.status = 'ativa'
          AND (
              SELECT COUNT(*)
              FROM public.matriculas m
              WHERE m.oferta_id = o.id
                AND m.status = 'confirmada'
          ) < 3;

        GET DIAGNOSTICS v_canceladas = ROW_COUNT;

        EXIT WHEN v_canceladas = 0;

    END LOOP;

    UPDATE public.cobrancas c
    SET status = CASE
        WHEN EXISTS (
            SELECT 1
            FROM public.matriculas m
            JOIN public.ofertas o ON m.oferta_id = o.id
            WHERE m.aluno_id = c.aluno_id
              AND o.semestre_id = p_semestre_id
              AND m.status = 'confirmada'
        ) THEN 'pendente'
        ELSE 'cancelada'
    END,
    notificada_em = NOW()
    WHERE c.semestre_id = p_semestre_id;

    UPDATE public.semestres
    SET encerrado = TRUE
    WHERE id = p_semestre_id;

END;
$$;

REVOKE ALL ON FUNCTION public.encerrar_semestre(BIGINT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.encerrar_semestre(BIGINT)
TO authenticated;


-- =============================================
-- 10. CONSULTA DE VAGAS
-- =============================================

CREATE OR REPLACE FUNCTION public.vagas_disponiveis(
    p_oferta_id BIGINT
)
RETURNS INT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT GREATEST(
        0,
        o.vagas_maximas - COUNT(m.id)::INT
    )
    FROM public.ofertas o
    LEFT JOIN public.matriculas m
        ON m.oferta_id = o.id
        AND m.status IN ('pendente', 'confirmada')
    WHERE o.id = p_oferta_id
    GROUP BY o.id, o.vagas_maximas;
$$;

REVOKE ALL ON FUNCTION public.vagas_disponiveis(BIGINT)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.vagas_disponiveis(BIGINT)
TO authenticated;


-- =============================================
-- 11. PROTECAO DOS SEMESTRES
-- =============================================

CREATE OR REPLACE FUNCTION public.proteger_semestre()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF OLD.encerrado THEN
        RAISE EXCEPTION
            'Nao e permitido alterar um semestre encerrado';
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_proteger_semestre
BEFORE UPDATE OR DELETE ON public.semestres
FOR EACH ROW
EXECUTE FUNCTION public.proteger_semestre();


-- =============================================
-- 12. PROTECAO DAS OFERTAS
-- =============================================

CREATE OR REPLACE FUNCTION public.proteger_oferta()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_total INT;
BEGIN
    IF TG_OP <> 'INSERT' THEN

        IF EXISTS (
            SELECT 1
            FROM public.semestres
            WHERE id = OLD.semestre_id
              AND encerrado = TRUE
        ) THEN
            RAISE EXCEPTION
                'Nao e permitido alterar ofertas de semestre encerrado';
        END IF;

    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.semestres
        WHERE id = NEW.semestre_id
          AND encerrado = TRUE
    ) THEN
        RAISE EXCEPTION 'Semestre encerrado';
    END IF;

    IF TG_OP = 'UPDATE' THEN

        SELECT COUNT(*)
        INTO v_total
        FROM public.matriculas
        WHERE oferta_id = OLD.id;

        IF NEW.vagas_maximas < v_total THEN
            RAISE EXCEPTION
                'Limite de vagas inferior ao total de matriculados';
        END IF;

        IF v_total > 0 AND (
            NEW.disciplina_id IS DISTINCT FROM OLD.disciplina_id
            OR
            NEW.semestre_id IS DISTINCT FROM OLD.semestre_id
        ) THEN
            RAISE EXCEPTION 'Oferta ja possui matriculas';
        END IF;

    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_proteger_oferta
BEFORE INSERT OR UPDATE OR DELETE ON public.ofertas
FOR EACH ROW
EXECUTE FUNCTION public.proteger_oferta();


-- =============================================
-- 13. ATIVACAO DO ROW LEVEL SECURITY
-- =============================================

ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cursos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curso_disciplinas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semestres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ofertas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matriculas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cobrancas ENABLE ROW LEVEL SECURITY;


-- =============================================
-- 14. POLITICAS DE USUARIOS
-- =============================================

CREATE POLICY "Usuario consulta proprio perfil"
ON public.usuarios
FOR SELECT TO authenticated
USING (id = (SELECT auth.uid()));

CREATE POLICY "Secretaria consulta usuarios"
ON public.usuarios
FOR SELECT TO authenticated
USING (public.eh_secretaria());

CREATE POLICY "Secretaria atualiza usuarios"
ON public.usuarios
FOR UPDATE TO authenticated
USING (public.eh_secretaria())
WITH CHECK (public.eh_secretaria());

CREATE POLICY "Professor consulta seus alunos"
ON public.usuarios
FOR SELECT TO authenticated
USING (
    tipo = 'aluno'
    AND EXISTS (
        SELECT 1
        FROM public.matriculas m
        JOIN public.ofertas o ON m.oferta_id = o.id
        WHERE m.aluno_id = usuarios.id
          AND o.professor_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Consultar professores"
ON public.usuarios
FOR SELECT TO authenticated
USING (tipo = 'professor');


-- =============================================
-- 15. POLITICAS DE CURSOS
-- =============================================

CREATE POLICY "Consultar cursos"
ON public.cursos
FOR SELECT TO authenticated
USING (TRUE);

CREATE POLICY "Secretaria gerencia cursos"
ON public.cursos
FOR ALL TO authenticated
USING (public.eh_secretaria())
WITH CHECK (public.eh_secretaria());


-- =============================================
-- 16. POLITICAS DE DISCIPLINAS
-- =============================================

CREATE POLICY "Consultar disciplinas"
ON public.disciplinas
FOR SELECT TO authenticated
USING (TRUE);

CREATE POLICY "Secretaria gerencia disciplinas"
ON public.disciplinas
FOR ALL TO authenticated
USING (public.eh_secretaria())
WITH CHECK (public.eh_secretaria());


-- =============================================
-- 17. POLITICAS DE CURRICULOS
-- =============================================

CREATE POLICY "Consultar curriculos"
ON public.curso_disciplinas
FOR SELECT TO authenticated
USING (TRUE);

CREATE POLICY "Secretaria gerencia curriculos"
ON public.curso_disciplinas
FOR ALL TO authenticated
USING (public.eh_secretaria())
WITH CHECK (public.eh_secretaria());


-- =============================================
-- 18. POLITICAS DE SEMESTRES
-- =============================================

CREATE POLICY "Consultar semestres"
ON public.semestres
FOR SELECT TO authenticated
USING (TRUE);

CREATE POLICY "Secretaria gerencia semestres"
ON public.semestres
FOR ALL TO authenticated
USING (public.eh_secretaria())
WITH CHECK (public.eh_secretaria());


-- =============================================
-- 19. POLITICAS DE OFERTAS
-- =============================================

CREATE POLICY "Consultar ofertas"
ON public.ofertas
FOR SELECT TO authenticated
USING (TRUE);

CREATE POLICY "Secretaria gerencia ofertas"
ON public.ofertas
FOR ALL TO authenticated
USING (public.eh_secretaria())
WITH CHECK (public.eh_secretaria());


-- =============================================
-- 20. POLITICAS DE MATRICULAS
-- =============================================

CREATE POLICY "Aluno consulta matriculas"
ON public.matriculas
FOR SELECT TO authenticated
USING (aluno_id = (SELECT auth.uid()));

CREATE POLICY "Aluno realiza matricula"
ON public.matriculas
FOR INSERT TO authenticated
WITH CHECK (aluno_id = (SELECT auth.uid()));

CREATE POLICY "Aluno cancela matricula"
ON public.matriculas
FOR DELETE TO authenticated
USING (aluno_id = (SELECT auth.uid()));

CREATE POLICY "Professor consulta matriculas"
ON public.matriculas
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.ofertas o
        WHERE o.id = matriculas.oferta_id
          AND o.professor_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Secretaria consulta matriculas"
ON public.matriculas
FOR SELECT TO authenticated
USING (public.eh_secretaria());


-- =============================================
-- 21. POLITICAS DE COBRANCAS
-- =============================================

CREATE POLICY "Aluno consulta cobrancas"
ON public.cobrancas
FOR SELECT TO authenticated
USING (aluno_id = (SELECT auth.uid()));

CREATE POLICY "Secretaria consulta cobrancas"
ON public.cobrancas
FOR SELECT TO authenticated
USING (public.eh_secretaria());

CREATE POLICY "Secretaria atualiza cobrancas"
ON public.cobrancas
FOR UPDATE TO authenticated
USING (public.eh_secretaria())
WITH CHECK (public.eh_secretaria());


-- =============================================
-- 22. PERMISSOES DE ACESSO
-- =============================================

GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON TABLE
    public.cursos,
    public.disciplinas,
    public.curso_disciplinas,
    public.semestres,
    public.usuarios,
    public.ofertas,
    public.matriculas,
    public.cobrancas
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
    public.cursos,
    public.disciplinas,
    public.curso_disciplinas,
    public.semestres,
    public.usuarios,
    public.ofertas,
    public.matriculas,
    public.cobrancas
TO authenticated;

GRANT INSERT, UPDATE, DELETE ON TABLE
    public.cursos,
    public.disciplinas,
    public.curso_disciplinas
TO authenticated;

GRANT UPDATE (nome, matricula, curso_id)
ON public.usuarios TO authenticated;

GRANT INSERT (
    ano,
    periodo,
    inicio_matriculas,
    fim_matriculas
)
ON public.semestres TO authenticated;

GRANT UPDATE (
    ano,
    periodo,
    inicio_matriculas,
    fim_matriculas
)
ON public.semestres TO authenticated;

GRANT DELETE ON public.semestres
TO authenticated;

GRANT INSERT (
    disciplina_id,
    semestre_id,
    professor_id,
    vagas_maximas
)
ON public.ofertas TO authenticated;

GRANT UPDATE (
    disciplina_id,
    semestre_id,
    professor_id,
    vagas_maximas
)
ON public.ofertas TO authenticated;

GRANT DELETE ON public.ofertas
TO authenticated;

GRANT INSERT (aluno_id, oferta_id, tipo)
ON public.matriculas TO authenticated;

GRANT DELETE ON public.matriculas
TO authenticated;

GRANT UPDATE (status)
ON public.cobrancas TO authenticated;

GRANT USAGE, SELECT ON SEQUENCE
    public.cursos_id_seq,
    public.disciplinas_id_seq,
    public.semestres_id_seq,
    public.ofertas_id_seq,
    public.matriculas_id_seq
TO authenticated;


-- =============================================
-- 23. PERMISSOES DA EDGE FUNCTION
-- =============================================

GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, UPDATE, DELETE
ON public.usuarios
TO service_role;

GRANT SELECT
ON public.cursos
TO service_role;


-- =============================================
-- 24. PROTEGER FUNCOES INTERNAS
-- =============================================

REVOKE ALL ON FUNCTION public.criar_perfil_usuario()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.validar_professor()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.validar_matricula()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.validar_cancelamento()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.notificar_cobranca()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.proteger_semestre()
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.proteger_oferta()
FROM PUBLIC, anon, authenticated;

COMMIT;
