/**
 * @file Ponto de entrada da página Dados.
 *
 * A maior parte da página é texto estático (data.html). Este módulo define o conteúdo das partes
 * desenhadas por views/data/about.js:
 * - os números principais do dataset do site;
 * - o tratamento dos dados (registos e estudantes após cada passo, do dataset original ao do site);
 * - os códigos dos níveis de ensino e das áreas de estudo.
 * A página não carrega o CSV (36 MB): os números vêm das conclusões dos notebooks de análise
 * e os códigos de domain/options.js (os mesmos dos filtros do Explorar).
 */

import { FILTERS } from "../domain/options.js";
import { drawCodes, drawPipeline, drawSummary } from "../views/data/about.js";

/** Números principais do dataset do site (notebook 04_datasetReduction.ipynb). */
const SUMMARY = [
    { value: "1,093,370", label: "records" },
    { value: "1,200,116", label: "students" },
    { value: "11", label: "variables" },
    { value: "2019–2023", label: "start years" }
];

/**
 * Passos do tratamento dos dados, com o número de registos e de estudantes após cada passo
 * (tabelas "General Conclusion" dos notebooks 03_dataProcessing.ipynb e 04_datasetReduction.ipynb).
 */
const PIPELINE = [
    { step: "Original dataset", detail: "2014–2023, all education sectors, 32 variables", records: 2460819, students: 2554116 },
    { step: "Higher education only", detail: "and only the useful variables", records: 2375398, students: 2462346 },
    { step: "Inconsistent records removed", detail: "wrong regions, ages or durations", records: 2361108, students: 2447385 },
    { step: "Identical records joined", detail: "their students added up", records: 2256068, students: 2447385 },
    { step: "2019–2023 only", detail: "the five most recent years", records: 1104001, students: 1200116 },
    { step: "Fewer variables, joined again", detail: "the dataset of this site: 11 variables, 36 MB", records: 1093370, students: 1200116 }
];

/** Listas de códigos a apresentar: chave do filtro (em `FILTERS`) e nome da classificação. */
const CODE_LISTS = [
    { key: "educationLevel", title: "Education level (ISCED 2011)" },
    { key: "field", title: "Field of education (ISCED-F 2013 broad fields)" }
];

// Preparação: as opções de cada lista de códigos
let codeLists = CODE_LISTS.map( list => ( {
    title: list.title,
    options: FILTERS.find( filter => filter.key === list.key ).options
} ) );

// Desenho (o conteúdo é estático; não há dados a carregar)
drawSummary( d3.select( "#data_summary" ), SUMMARY );
drawPipeline( d3.select( "#data_pipeline" ), PIPELINE );
drawCodes( d3.select( "#data_codes" ), codeLists );
