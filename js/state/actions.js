/**
 * @file Ações: as únicas operações que alteram o estado partilhado (state/store.js).
 *
 * As vistas e os controlos não alteram o estado diretamente; chamam uma ação (ex.: `enterCountry( "PT" )`),
 * que aplica as regras dessa mudança num único local. Por exemplo, entrar num país define sempre
 * `focus` e `country` com esse país e limpa `region`.
 */

import { FILTERS, YEARS } from "../domain/options.js";
import { announceHighlight, setState, state } from "./store.js";

// ---------- país e região ----------

/**
 * Seleciona um país, ou anula a seleção se já estiver selecionado.
 * Se o mapa estiver dentro de outro país, entra no novo país (para `focus` e `country` coincidirem).
 *
 * @param {string} code - Código do país (ex.: "PT").
 */
export function selectCountry( code ) {
    if ( state.focus !== null ) {
        enterCountry( code );
        return;
    }
    setState( { country: state.country === code ? null : code } );
}

/**
 * Mostra o mapa das regiões de um país: o país fica selecionado e a região selecionada é limpa.
 *
 * @param {string} code - Código do país.
 */
export function enterCountry( code ) {
    setState( { focus: code, country: code, region: null } );
}

/**
 * Volta ao mapa da Europa, mantendo o país selecionado (o painel de detalhes continua a mostrá-lo).
 */
export function backToEurope() {
    setState( { focus: null, region: null } );
}

/**
 * Seleciona uma região do país em foco, ou anula a seleção se já estiver selecionada.
 *
 * @param {string} code - Código NUTS3 da região (ex.: "PT170").
 */
export function selectRegion( code ) {
    setState( { region: state.region === code ? null : code } );
}

/**
 * Mostra uma região de qualquer país: o mapa entra no país da região e a região fica selecionada
 * (ex.: clique numa região da tabela do painel de detalhes).
 *
 * @param {string} code - Código NUTS3 da região (ex.: "ES300"; as 2 primeiras letras são o país).
 */
export function showRegion( code ) {
    let country = code.slice( 0, 2 );
    setState( { focus: country, country: country, region: code } );
}

/**
 * Destaca temporariamente um local no mapa, sem alterar o estado (ver o evento "highlight" em store.js).
 *
 * @param {string|null} code - Código do país ou região, ou `null` para remover o destaque.
 */
export function highlightPlace( code ) {
    announceHighlight( code );
}

/**
 * Limpa a região selecionada (o painel de detalhes volta ao país).
 */
export function clearRegion() {
    setState( { region: null } );
}

/**
 * Limpa o país e a região selecionados e volta ao mapa da Europa
 * (o nível "All countries" do título do painel de detalhes).
 */
export function showAllCountries() {
    setState( { country: null, focus: null, region: null } );
}

/**
 * Sobe um nível na hierarquia (clique numa zona vazia do mapa: mar, países tracejados ou países de contexto):
 * - no mapa da Europa, limpa o país selecionado;
 * - dentro de um país, com uma região selecionada, limpa a região;
 * - dentro de um país, sem região, não faz nada (um clique fora das regiões não sai do país).
 */
export function goUpOneLevel() {
    if ( state.focus !== null ) {
        if ( state.region !== null ) {
            clearRegion();
        }
        return;
    }
    if ( state.country !== null ) {
        setState( { country: null } );
    }
}

// ---------- métrica, anos e filtros ----------

/**
 * Define a métrica representada no mapa.
 *
 * @param {"sent"|"received"|"balance"} metric - Métrica.
 */
export function setMetric( metric ) {
    setState( { metric } );
}

/**
 * Ativa ou desativa o mapa de fluxos (caixa "Show flows").
 *
 * @param {boolean} on - `true` para mostrar os fluxos do país selecionado.
 */
export function setFlows( on ) {
    setState( { flows: on } );
}

/**
 * Define o intervalo de anos (ordenado do mais antigo para o mais recente).
 *
 * @param {number} from - Um dos limites.
 * @param {number} to - O outro limite.
 */
export function setYears( from, to ) {
    setState( { years: [ Math.min( from, to ), Math.max( from, to ) ] } );
}

/**
 * Define o intervalo de idades (ordenado da mais nova para a mais velha).
 *
 * @param {number} from - Um dos limites (18–60; 60 = "60 ou mais").
 * @param {number} to - O outro limite.
 */
export function setAges( from, to ) {
    setState( { ages: [ Math.min( from, to ), Math.max( from, to ) ] } );
}

/**
 * Seleciona apenas um ano; se esse ano já for o único selecionado, repõe todos os anos.
 *
 * @param {number} year - Ano.
 */
export function toggleOnlyYear( year ) {
    let [ firstYear, lastYear ] = state.years;
    let onlyThisYear = firstYear === year && lastYear === year;
    setState( { years: onlyThisYear ? [ YEARS[0], YEARS[YEARS.length - 1] ] : [ year, year ] } );
}

/**
 * Define as opções selecionadas de um filtro. A lista pode ficar vazia: nesse caso nenhum estudante passa
 * (os gráficos ficam vazios e o painel de detalhes indica o filtro em causa).
 *
 * @param {string} key - Chave do filtro (ex.: "field").
 * @param {Array} values - Opções selecionadas (ex.: `[ 6, 7 ]`).
 */
export function setFilter( key, values ) {
    setState( { [key]: values } );
}

/**
 * Seleciona todas as opções de um filtro (ligação "All" de cada grupo).
 *
 * @param {string} key - Chave do filtro.
 */
export function selectAllOptions( key ) {
    setState( { [key]: allOptionsOf( key ) } );
}

/**
 * Remove todas as opções de um filtro (ligação "None" de cada grupo).
 *
 * @param {string} key - Chave do filtro.
 */
export function clearOptions( key ) {
    setState( { [key]: [] } );
}

/**
 * Seleciona todas as opções de todos os filtros de caixas de seleção (botão "Select all").
 * Não altera a seleção de país, o mapa, os anos nem as idades.
 */
export function selectAllFilters() {
    let changes = {};
    FILTERS.forEach( filter => {
        changes[filter.key] = allOptionsOf( filter.key );
    } );
    setState( changes );
}

/**
 * Remove todas as opções de todos os filtros de caixas de seleção (botão "Clear all").
 * Não altera a seleção de país, o mapa, os anos nem as idades.
 */
export function clearAllFilters() {
    let changes = {};
    FILTERS.forEach( filter => {
        changes[filter.key] = [];
    } );
    setState( changes );
}

/**
 * Seleciona apenas uma opção de um filtro; se já for a única selecionada, repõe todas.
 *
 * @param {string} key - Chave do filtro.
 * @param {*} value - Opção.
 */
export function toggleOnlyOption( key, value ) {
    let current = state[key];
    let onlyThis = current.length === 1 && current[0] === value;
    setState( { [key]: onlyThis ? allOptionsOf( key ) : [ value ] } );
}

/**
 * Devolve os valores de todas as opções de um filtro, ex.: `allOptionsOf( "gender" )` → `[ "F", "M", null ]`.
 *
 * @param {string} key - Chave do filtro.
 * @returns {Array} Valores das opções.
 */
function allOptionsOf( key ) {
    let filter = FILTERS.find( f => f.key === key );
    return filter.options.map( option => option.value );
}
