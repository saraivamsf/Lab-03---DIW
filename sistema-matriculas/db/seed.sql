
BEGIN;

-- =============================================
-- 1. CURSOS
-- =============================================

INSERT INTO public.cursos (nome, total_creditos)
VALUES
    ('Ciência da Computação', 200),
    ('Engenharia de Software', 180),
    ('Sistemas de Informação', 180);


-- =============================================
-- 2. DISCIPLINAS
-- =============================================

INSERT INTO public.disciplinas (codigo, nome, creditos)
VALUES
    ('AEDS1', 'Algoritmos e Estruturas de Dados I', 4),
    ('AEDS2', 'Algoritmos e Estruturas de Dados II', 4),
    ('BD1', 'Banco de Dados I', 4),
    ('DIW', 'Desenvolvimento de Interfaces Web', 4),
    ('ES1', 'Engenharia de Software I', 4),
    ('CALC1', 'Cálculo I', 4),
    ('CALC2', 'Cálculo II', 4),
    ('MD', 'Matemática Discreta', 4);


-- =============================================
-- 3. CURRICULOS
-- =============================================

INSERT INTO public.curso_disciplinas (
    curso_id,
    disciplina_id
)
SELECT c.id, d.id
FROM public.cursos c
CROSS JOIN public.disciplinas d
WHERE c.nome = 'Ciência da Computação';


-- =============================================
-- 4. SEMESTRE
-- =============================================

INSERT INTO public.semestres (
    ano,
    periodo,
    inicio_matriculas,
    fim_matriculas
)
VALUES (
    2027,
    1,
    NOW() - INTERVAL '1 day',
    NOW() + INTERVAL '30 days'
);


-- =============================================
-- 5. OFERTAS DE DISCIPLINAS
-- =============================================

INSERT INTO public.ofertas (
    disciplina_id,
    semestre_id
)
SELECT d.id, s.id
FROM public.disciplinas d
CROSS JOIN public.semestres s
WHERE s.ano = 2027
  AND s.periodo = 1;


COMMIT;


-- =============================================
-- 6. CONFIGURACAO DOS USUARIOS
-- =============================================

-- Antes de executar os comandos abaixo,
-- criar os usuarios em Authentication > Users:
--
-- aluno1@teste.com
-- aluno2@teste.com
-- aluno3@teste.com
-- aluno4@teste.com
-- aluno5@teste.com
-- professor@teste.com
-- professor2@teste.com
-- secretaria@teste.com
--
-- O trigger cria automaticamente os perfis.
-- Executar a configuracao abaixo separadamente
-- depois que todos os usuarios forem cadastrados.

/*

BEGIN;

UPDATE public.usuarios
SET nome = 'Secretaria Academica',
    tipo = 'secretaria'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'secretaria@teste.com'
);

UPDATE public.usuarios
SET nome = 'Professor Carlos',
    tipo = 'professor'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'professor@teste.com'
);

UPDATE public.usuarios
SET nome = 'Professor Rafael',
    tipo = 'professor'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'professor2@teste.com'
);


-- CONFIGURAR ALUNOS

UPDATE public.usuarios
SET nome = 'Joao Silva',
    matricula = '2027001'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'aluno1@teste.com'
);

UPDATE public.usuarios
SET nome = 'Pedro Santos',
    matricula = '2027002'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'aluno2@teste.com'
);

UPDATE public.usuarios
SET nome = 'Maria Oliveira',
    matricula = '2027003'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'aluno3@teste.com'
);

UPDATE public.usuarios
SET nome = 'Gabriel Costa',
    matricula = '2027004'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'aluno4@teste.com'
);

UPDATE public.usuarios
SET nome = 'Lucas Almeida',
    matricula = '2027005'
WHERE id = (
    SELECT id FROM auth.users
    WHERE email = 'aluno5@teste.com'
);

UPDATE public.usuarios
SET curso_id = (
    SELECT id FROM public.cursos
    WHERE nome = 'Ciência da Computação'
)
WHERE tipo = 'aluno';


-- ATRIBUIR DISCIPLINAS AOS PROFESSORES

UPDATE public.ofertas
SET professor_id = (
    SELECT id FROM auth.users
    WHERE email = 'professor@teste.com'
)
WHERE disciplina_id IN (
    SELECT id FROM public.disciplinas
    WHERE codigo <> 'MD'
);

UPDATE public.ofertas
SET professor_id = (
    SELECT id FROM auth.users
    WHERE email = 'professor2@teste.com'
)
WHERE disciplina_id = (
    SELECT id FROM public.disciplinas
    WHERE codigo = 'MD'
);

COMMIT;

*/
