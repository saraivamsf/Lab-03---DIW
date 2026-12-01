
# Sistema de Matrículas

## 1. Descrição do Projeto

O Sistema de Matrículas tem como objetivo informatizar
o processo de matrículas de uma universidade, permitindo
a gestão de alunos, professores, cursos, disciplinas
e períodos letivos.

O sistema permite que os alunos realizem e cancelem
matrículas, que os professores consultem os alunos
matriculados em suas disciplinas e que a secretaria
gerencie as informações acadêmicas da universidade.

## 2. Tecnologias Utilizadas

- HTML5
- CSS3
- JavaScript
- Bootstrap 5
- Supabase
- PostgreSQL
- Supabase Auth
- Supabase Edge Functions
- Biblioteca supabase-js
- Git e GitHub

## 3. Atores do Sistema

### Aluno

Responsável por consultar disciplinas disponíveis,
realizar matrículas e cancelar matrículas dentro
do período estabelecido.

### Professor

Responsável por consultar as disciplinas que ministra
e os respectivos alunos matriculados.

### Secretaria

Responsável pelo gerenciamento de cursos, disciplinas,
alunos, professores, currículos e períodos de matrícula.

### Sistema de Cobranças

Sistema externo responsável pelo processamento das
cobranças referentes às matrículas dos alunos.

No protótipo, essa integração é simulada por registros
na tabela de cobranças.

## 4. Histórias de Usuário

### HU01 - Realizar login

Como usuário do sistema, quero realizar login utilizando
meu e-mail e senha, para acessar as funcionalidades
correspondentes ao meu perfil.

### HU02 - Encerrar sessão

Como usuário do sistema, quero encerrar minha sessão,
para impedir que outras pessoas utilizem minha conta.

### HU03 - Consultar disciplinas

Como aluno, quero visualizar as disciplinas disponíveis
no semestre, para escolher aquelas em que desejo
me matricular.

### HU04 - Realizar matrícula obrigatória

Como aluno, quero me matricular em até quatro disciplinas
de primeira opção, para organizar meu currículo semestral.

### HU05 - Realizar matrícula optativa

Como aluno, quero escolher até duas disciplinas
alternativas, para substituir minhas primeiras opções
caso sejam canceladas.

### HU06 - Cancelar matrícula

Como aluno, quero cancelar minhas matrículas dentro
do período permitido, para modificar minhas escolhas.

### HU07 - Consultar minhas matrículas

Como aluno, quero visualizar minhas matrículas
e suas respectivas situações, para acompanhar
meu currículo semestral.

### HU08 - Consultar vagas disponíveis

Como aluno, quero visualizar as vagas restantes
em cada disciplina, para identificar quais ainda
permitem novas matrículas.

### HU09 - Consultar período de matrículas

Como aluno, quero consultar as datas de início
e encerramento das matrículas, para realizar minhas
escolhas dentro do prazo estabelecido.

### HU10 - Consultar disciplinas ministradas

Como professor, quero visualizar as disciplinas
vinculadas ao meu perfil, para acompanhar minhas turmas.

### HU11 - Consultar alunos matriculados

Como professor, quero consultar os alunos matriculados
em cada uma de minhas disciplinas, para conhecer
a composição das minhas turmas.

### HU12 - Gerenciar cursos

Como integrante da secretaria, quero cadastrar,
consultar, editar e excluir cursos, para manter
as informações acadêmicas atualizadas.

### HU13 - Gerenciar disciplinas

Como integrante da secretaria, quero cadastrar,
consultar, editar e excluir disciplinas, para organizar
as disciplinas oferecidas pela universidade.

### HU14 - Gerenciar alunos

Como integrante da secretaria, quero cadastrar,
consultar e editar alunos, para manter seus dados
acadêmicos atualizados.

### HU15 - Gerenciar professores

Como integrante da secretaria, quero cadastrar,
consultar e editar professores, para manter
as informações do corpo docente atualizadas.

### HU16 - Gerenciar currículos

Como integrante da secretaria, quero vincular
disciplinas aos cursos, para organizar seus currículos.

### HU17 - Gerenciar semestres

Como integrante da secretaria, quero cadastrar
semestres e definir os períodos de matrícula,
para organizar o calendário acadêmico.

### HU18 - Gerenciar ofertas

Como integrante da secretaria, quero definir quais
disciplinas serão oferecidas em cada semestre,
para disponibilizá-las aos alunos.

### HU19 - Atribuir professores

Como integrante da secretaria, quero atribuir
professores às ofertas de disciplinas, para definir
os responsáveis por cada turma.

### HU20 - Encerrar período de matrículas

Como integrante da secretaria, quero encerrar
o período de matrículas, para confirmar ou cancelar
as disciplinas conforme a quantidade de alunos.

### HU21 - Consultar matrículas

Como integrante da secretaria, quero consultar
as matrículas realizadas pelos alunos, para acompanhar
o processo de matrícula da universidade.

### HU22 - Consultar cobranças

Como integrante da secretaria, quero consultar
as notificações de cobrança, para acompanhar
a situação dos registros financeiros.

### HU23 - Receber notificações de matrícula

Como sistema de cobranças, quero receber notificações
sobre as matrículas realizadas, para processar
as cobranças correspondentes.

## 5. Regras de Negócio

| Código | Descrição |
|--------|-----------|
| RN01 | Cada aluno pode escolher até quatro disciplinas de primeira opção por semestre. |
| RN02 | Cada aluno pode escolher até duas disciplinas alternativas por semestre. |
| RN03 | Cada disciplina pode possuir no máximo 60 alunos inscritos. |
| RN04 | Uma disciplina precisa de pelo menos três matrículas confirmadas para permanecer ativa. |
| RN05 | Matrículas e cancelamentos somente podem ocorrer dentro do período estabelecido. |
| RN06 | Um aluno não pode se matricular duas vezes na mesma oferta. |
| RN07 | Professores somente podem consultar os alunos de suas próprias disciplinas. |
| RN08 | Somente a secretaria pode realizar operações administrativas. |
| RN09 | Todos os usuários devem possuir autenticação por e-mail e senha. |
| RN10 | O sistema deve registrar notificações de cobrança referentes às matrículas. |
| RN11 | Disciplinas alternativas podem substituir primeiras opções canceladas. |
| RN12 | Alternativas não utilizadas não devem gerar cobranças finais. |
| RN13 | Semestres encerrados não podem ser reabertos pela interface. |
| RN14 | O limite de vagas não pode ser inferior à quantidade de alunos inscritos. |
| RN15 | O tipo de um usuário existente não pode ser alterado pela interface administrativa. |

## 6. Arquitetura do Sistema

O sistema utiliza uma arquitetura cliente-servidor.

O front-end foi desenvolvido utilizando HTML, CSS,
JavaScript e Bootstrap 5.

A comunicação com o servidor ocorre por meio da
biblioteca supabase-js.

O Supabase é responsável pela persistência dos dados,
autenticação dos usuários e controle de acesso.

As regras de negócio relacionadas às matrículas são
implementadas por funções, constraints e triggers
do PostgreSQL.

A criação administrativa de usuários é realizada
por uma Supabase Edge Function.

## 7. Banco de Dados

O banco de dados possui as seguintes tabelas:

- usuarios
- cursos
- disciplinas
- curso_disciplinas
- semestres
- ofertas
- matriculas
- cobrancas

A autenticação é gerenciada pelo Supabase Auth.

As permissões de acesso são controladas por políticas
de Row Level Security (RLS).

## 8. Estrutura do Projeto

    sistema-matriculas/
    ├── css/
    │   └── style.css
    ├── db/
    │   ├── schema.sql
    │   └── seed.sql
    ├── js/
    │   ├── supabase.js
    │   ├── auth.js
    │   ├── login.js
    │   ├── aluno.js
    │   ├── professor.js
    │   └── secretaria.js
    ├── index.html
    ├── aluno.html
    ├── professor.html
    ├── secretaria.html
    └── README.md

## 9. Execução do Projeto

1. Criar um projeto no Supabase.
2. Executar o script de criação do banco de dados.
3. Executar o script de inserção dos dados de teste.
4. Configurar os usuários no Supabase Auth.
5. Publicar a Edge Function criar-usuario.
6. Configurar a URL e a chave publicável do Supabase.
7. Abrir o arquivo index.html utilizando o Live Server.

## 10. Diagramas UML

### Diagrama de Casos de Uso

![Diagrama de Casos de Uso](sistema-matriculas/docs/diagrama-casos-de-uso.png)

### Diagrama de Classes

![Diagrama de Classes](sistema-matriculas/docs/diagrama-classes.png)

### Diagrama de Arquitetura

![Diagrama de Arquitetura](sistema-matriculas/docs/diagrama-arquitetura.png)

## 11. Decisões de Projeto

- Utilização do Supabase Auth para armazenamento
  seguro das credenciais dos usuários.

- Utilização de ofertas para representar disciplinas
  disponibilizadas em diferentes semestres.

- Substituição automática de disciplinas de primeira
  opção canceladas por disciplinas alternativas,
  seguindo a ordem de inscrição.

- Limitação de quatro matrículas efetivas por aluno
  após o encerramento do semestre.

- Simulação da integração com o sistema de cobranças.

- Utilização de Edge Functions para o cadastro
  administrativo de usuários.

- Preservação dos registros das matrículas canceladas
  no encerramento do semestre.

## Autor
- Miguel Saraiva Ferreira