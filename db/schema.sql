-- =====================================================================
-- Mercado em Campo · modelo de dados proposto (SQLite)
-- Esboço para a versão com avaliação automática. Abra o arquivo
-- db/mercado-em-campo.sqlite no DBeaver e use "ER Diagram" para ver as
-- relações. Gerado por: node --experimental-strip-types scripts/build-db-model.ts
-- =====================================================================
PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- 1. PROVENIÊNCIA: de onde veio cada dado e quando foi coletado
-- ---------------------------------------------------------------------
CREATE TABLE fonte (
  id            TEXT PRIMARY KEY,           -- ex.: 'ge-rss', 'tm-datasets'
  nome          TEXT NOT NULL,
  tipo          TEXT NOT NULL CHECK (tipo IN ('site_oficial','dataset','rss','api','manual')),
  url           TEXT NOT NULL,
  licenca       TEXT,                       -- ex.: 'CC0-1.0', 'uso com link'
  frequencia    TEXT                        -- ex.: 'diária', 'por janela'
);

CREATE TABLE coleta (                       -- cada execução do ETL
  id            INTEGER PRIMARY KEY,
  fonte_id      TEXT NOT NULL REFERENCES fonte(id),
  iniciada_em   TEXT NOT NULL,
  terminada_em  TEXT,
  status        TEXT NOT NULL CHECK (status IN ('ok','parcial','falhou')),
  registros     INTEGER NOT NULL DEFAULT 0,
  observacao    TEXT
);

-- ---------------------------------------------------------------------
-- 2. CADASTRO: ligas, clubes, jogadores e contratos
-- ---------------------------------------------------------------------
CREATE TABLE liga (
  id                 TEXT PRIMARY KEY,      -- ex.: 'br-a', 'br-b', 'ar-1'
  nome               TEXT NOT NULL,
  pais               TEXT NOT NULL,
  coeficiente_forca  REAL NOT NULL DEFAULT 1.0  -- ajusta estatísticas entre ligas
);

CREATE TABLE clube (
  id        TEXT PRIMARY KEY,
  nome      TEXT NOT NULL,
  liga_id   TEXT REFERENCES liga(id),
  cor       TEXT
);

CREATE TABLE jogador (
  id               TEXT PRIMARY KEY,        -- ID estável do app
  nome             TEXT NOT NULL,
  data_nascimento  TEXT,
  pais             TEXT,                    -- ISO-2; '--' = não confirmado
  posicao          TEXT NOT NULL CHECK (posicao IN ('GOL','LD','ZAG','LE','VOL','MEI','PD','PE','CA')),
  foto_url         TEXT,
  id_externo_tm    TEXT,                    -- ID no transfermarkt-datasets (casamento de registros)
  fonte_id         TEXT REFERENCES fonte(id),
  coletado_em      TEXT
);

CREATE TABLE contrato (
  id                 INTEGER PRIMARY KEY,
  jogador_id         TEXT NOT NULL REFERENCES jogador(id),
  clube_id           TEXT REFERENCES clube(id),   -- NULL = clube fora do catálogo
  clube_nome         TEXT NOT NULL,
  inicio             TEXT,
  fim                TEXT,
  multa_rescisoria   REAL,                  -- R$ milhões
  salario_mensal     REAL,                  -- R$ mil
  vigente            INTEGER NOT NULL DEFAULT 1,
  fonte_id           TEXT REFERENCES fonte(id),
  coletado_em        TEXT
);

-- ---------------------------------------------------------------------
-- 3. DESEMPENHO: estatísticas por temporada e competição
-- ---------------------------------------------------------------------
CREATE TABLE estatistica_temporada (
  jogador_id        TEXT NOT NULL REFERENCES jogador(id),
  temporada         TEXT NOT NULL,
  liga_id           TEXT REFERENCES liga(id),
  minutos           INTEGER NOT NULL DEFAULT 0,
  jogos             INTEGER NOT NULL DEFAULT 0,
  gols              INTEGER,
  assistencias      INTEGER,
  xg                REAL,
  xa                REAL,
  passes_progressivos INTEGER,
  interceptacoes    INTEGER,
  duelos_aereos_ganhos INTEGER,
  duelos_aereos     INTEGER,
  fonte_id          TEXT REFERENCES fonte(id),
  coletado_em       TEXT,
  PRIMARY KEY (jogador_id, temporada, liga_id)
);

-- ---------------------------------------------------------------------
-- 4. MERCADO: transferências (comparáveis) e valores
-- ---------------------------------------------------------------------
CREATE TABLE transferencia (
  id               TEXT PRIMARY KEY,
  jogador_id       TEXT REFERENCES jogador(id),   -- NULL quando o atleta não está no catálogo
  jogador_nome     TEXT NOT NULL,
  posicao          TEXT,
  idade_na_data    REAL,
  data             TEXT NOT NULL,
  clube_origem     TEXT,
  clube_destino    TEXT NOT NULL,
  tipo             TEXT NOT NULL DEFAULT 'compra' CHECK (tipo IN ('compra','emprestimo','livre')),
  taxa             REAL,                    -- milhões, na moeda abaixo
  moeda            TEXT NOT NULL DEFAULT 'EUR',
  fonte_id         TEXT REFERENCES fonte(id),
  url              TEXT
);

CREATE TABLE valor_mercado (
  id               INTEGER PRIMARY KEY,
  jogador_id       TEXT NOT NULL REFERENCES jogador(id),
  data_referencia  TEXT NOT NULL,
  tipo             TEXT NOT NULL CHECK (tipo IN ('simbolico','referencia_externa','estimado_automatico','revisado')),
  valor            REAL NOT NULL,           -- R$ milhões
  faixa_min        REAL,
  faixa_max        REAL,
  n_comparaveis    INTEGER,                 -- confiança do valor estimado
  metodo_versao    TEXT REFERENCES metodo_avaliacao(versao),
  fonte_id         TEXT REFERENCES fonte(id)
);

-- ---------------------------------------------------------------------
-- 5. AVALIAÇÃO: método versionado, perfis de função e nota MC
-- ---------------------------------------------------------------------
CREATE TABLE metodo_avaliacao (
  versao       TEXT PRIMARY KEY,            -- ex.: 'nota-mc-v1'
  descricao    TEXT NOT NULL,
  peso_encaixe REAL NOT NULL,
  peso_nivel   REAL NOT NULL,
  peso_projeto REAL NOT NULL,
  criado_em    TEXT NOT NULL
);

CREATE TABLE funcao (                       -- perfil que o clube procura
  id          TEXT PRIMARY KEY,             -- ex.: 'ca-pressao'
  posicao     TEXT NOT NULL,
  nome        TEXT NOT NULL,
  descricao   TEXT
);

CREATE TABLE funcao_metrica (               -- quais métricas definem a função
  funcao_id   TEXT NOT NULL REFERENCES funcao(id),
  metrica     TEXT NOT NULL,                -- coluna de estatistica_temporada, por 90 min
  peso        REAL NOT NULL,
  PRIMARY KEY (funcao_id, metrica)
);

CREATE TABLE avaliacao_mc (
  id             INTEGER PRIMARY KEY,
  jogador_id     TEXT NOT NULL REFERENCES jogador(id),
  funcao_id      TEXT REFERENCES funcao(id),
  metodo_versao  TEXT NOT NULL REFERENCES metodo_avaliacao(versao),
  encaixe        REAL CHECK (encaixe BETWEEN 0 AND 10),
  nivel          REAL CHECK (nivel BETWEEN 0 AND 10),
  projeto        REAL CHECK (projeto BETWEEN 0 AND 10),
  nota_final     REAL CHECK (nota_final BETWEEN 0 AND 10),
  origem         TEXT NOT NULL CHECK (origem IN ('automatica','revisada','simbolica')),
  justificativa  TEXT,
  revisado_por   TEXT,
  calculado_em   TEXT NOT NULL
);

-- ---------------------------------------------------------------------
-- 6. CONTEXTO: notícias ligadas a clubes e jogadores
-- ---------------------------------------------------------------------
CREATE TABLE noticia (
  id          TEXT PRIMARY KEY,
  clube_id    TEXT REFERENCES clube(id),
  jogador_id  TEXT REFERENCES jogador(id),
  categoria   TEXT,
  titulo      TEXT NOT NULL,
  resumo      TEXT,
  url         TEXT NOT NULL,
  veiculo     TEXT,
  foto_url    TEXT,
  publicada_em TEXT,
  fonte_id    TEXT REFERENCES fonte(id)
);

-- ---------------------------------------------------------------------
-- 7. USO DO APP: usuários e simulações (hoje o cenário é um JSON)
-- ---------------------------------------------------------------------
CREATE TABLE usuario (
  id             TEXT PRIMARY KEY,
  nome           TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE,
  senha_hash     TEXT NOT NULL,
  clube_favorito TEXT REFERENCES clube(id)
);

CREATE TABLE cenario (
  id                   INTEGER PRIMARY KEY,
  usuario_id           TEXT NOT NULL REFERENCES usuario(id),
  clube_id             TEXT NOT NULL REFERENCES clube(id),
  formacao             TEXT NOT NULL,
  orcamento            REAL NOT NULL,       -- R$ milhões
  limite_estrangeiros  INTEGER NOT NULL,
  atualizado_em        TEXT NOT NULL
);

CREATE TABLE cenario_escalacao (
  cenario_id  INTEGER NOT NULL REFERENCES cenario(id),
  vaga        TEXT NOT NULL,                -- ex.: 'st', 'cb2'
  jogador_id  TEXT REFERENCES jogador(id),
  PRIMARY KEY (cenario_id, vaga)
);

CREATE TABLE cenario_troca (
  id          INTEGER PRIMARY KEY,
  cenario_id  INTEGER NOT NULL REFERENCES cenario(id),
  vaga        TEXT NOT NULL,
  sai_id      TEXT REFERENCES jogador(id),
  entra_id    TEXT NOT NULL REFERENCES jogador(id),
  custo       REAL NOT NULL,
  contratado  INTEGER NOT NULL,
  feita_em    TEXT NOT NULL
);

-- ---------------------------------------------------------------------
-- VISÕES: como a avaliação automática seria calculada no banco
-- ---------------------------------------------------------------------

-- Nível esportivo automático: percentil de (gols + assistências)/90 entre
-- jogadores da mesma posição com pelo menos 900 minutos, ajustado pela força
-- da liga. Exemplo simples: na versão real cada posição usa suas métricas.
CREATE VIEW v_nivel_esportivo AS
WITH por90 AS (
  SELECT e.jogador_id, j.posicao, e.temporada, e.minutos,
         (COALESCE(e.gols,0) + COALESCE(e.assistencias,0)) * 90.0 / e.minutos
           * COALESCE(l.coeficiente_forca, 1.0) AS ga90
  FROM estatistica_temporada e
  JOIN jogador j ON j.id = e.jogador_id
  LEFT JOIN liga l ON l.id = e.liga_id
  WHERE e.minutos >= 900
)
SELECT jogador_id, posicao, temporada, minutos, ROUND(ga90, 2) AS ga90,
       ROUND(10 * PERCENT_RANK() OVER (PARTITION BY posicao, temporada ORDER BY ga90), 1) AS nivel_0_10
FROM por90;

-- Valor estimado por comparáveis: mediana simplificada (média dos centrais)
-- das transferências da mesma posição para clubes brasileiros, por faixa de idade.
CREATE VIEW v_comparaveis_posicao_idade AS
SELECT posicao,
       CASE WHEN idade_na_data < 23 THEN 'até 22'
            WHEN idade_na_data < 28 THEN '23-27'
            WHEN idade_na_data < 31 THEN '28-30'
            ELSE '31+' END AS faixa_idade,
       COUNT(*)                AS n_comparaveis,
       ROUND(MIN(taxa), 2)     AS taxa_min_eur_mi,
       ROUND(AVG(taxa), 2)     AS taxa_media_eur_mi,
       ROUND(MAX(taxa), 2)     AS taxa_max_eur_mi
FROM transferencia
WHERE tipo = 'compra' AND taxa > 0 AND posicao IS NOT NULL
GROUP BY posicao, faixa_idade;

-- Nota MC final = média ponderada dos três componentes pelo método vigente.
CREATE VIEW v_nota_mc AS
SELECT a.jogador_id, j.nome, j.posicao, a.origem, a.metodo_versao,
       a.encaixe, a.nivel, a.projeto,
       ROUND((a.encaixe * m.peso_encaixe + a.nivel * m.peso_nivel + a.projeto * m.peso_projeto)
             / (m.peso_encaixe + m.peso_nivel + m.peso_projeto), 2) AS nota_mc
FROM avaliacao_mc a
JOIN metodo_avaliacao m ON m.versao = a.metodo_versao
JOIN jogador j ON j.id = a.jogador_id;
