/**
 * @file Filtragem das linhas de mobilidade pelos filtros do estado partilhado.
 *
 * Uma linha passa se cumprir todos os filtros em simultâneo (intervalo de anos, intervalo de idades
 * e uma das opções selecionadas em cada filtro de caixas de seleção).
 * O país ou região selecionado não faz parte da filtragem: cada vista decide como o usa,
 * com a ajuda de `selectedPlace` e `rowsOfPlace`.
 */

import { FILTERS } from "../domain/options.js";

/**
 * Cache da filtragem. Filtrar cerca de 1 milhão de linhas demora ~0,1 s e, a cada alteração do estado,
 * várias vistas pedem o mesmo resultado; por isso o resultado é reutilizado enquanto os filtros não mudarem.
 * Selecionar um país não altera os filtros, logo não obriga a filtrar de novo.
 *
 * @property {Object[]|null} rows - Linhas de origem da cache.
 * @property {string|null} filtersKey - Filtros com que a cache foi calculada (ver `filtersKeyOf`).
 * @property {Map<string, Object[]>} sieved - Resultados por filtro ignorado ("" = nenhum).
 * @property {Map<Object[], Map<string, Object>>} byPlace - Linhas de cada local, por resultado (ver `rowsOfPlace`).
 */
let memory = { rows: null, filtersKey: null, sieved: new Map(), byPlace: new Map() };

/**
 * Serializa os filtros do estado, para detetar alterações.
 *
 * @param {Object} currentState - Estado partilhado.
 * @returns {string} Os filtros em JSON.
 */
function filtersKeyOf( currentState ) {
    return JSON.stringify( [ currentState.years, currentState.ages, ...FILTERS.map( filter => currentState[filter.key] ) ] );
}

/**
 * Devolve as linhas que cumprem os filtros do estado (com cache).
 *
 * A lista devolvida pode ser partilhada com outras vistas e não deve ser alterada
 * (`filter`, `map`, `d3.rollup`, etc. criam listas novas).
 *
 * @param {Object[]} rows - Linhas de mobilidade (de `parseRegionRow`), com os campos
 *     `year`, `age`, `field`, `educationLevel`, `gender` e `fewerOpportunities`.
 * @param {Object} currentState - Estado partilhado (state/store.js).
 * @param {string|null} [ignore=null] - Filtro a não aplicar: "years", "ages" ou a `key` de um filtro
 *     (ex.: "field"). Usado pelas vistas que mostram esse próprio filtro (ex.: a pirâmide etária mostra
 *     todas as idades e esbate as que estão fora do intervalo).
 * @returns {Object[]} As linhas que cumprem os filtros.
 */
export function applyFilters( rows, currentState, ignore = null ) {
    let filtersKey = filtersKeyOf( currentState );
    if ( memory.rows !== rows || memory.filtersKey !== filtersKey ) {
        memory = { rows, filtersKey, sieved: new Map(), byPlace: new Map() };
    }

    let sievedKey = ignore ?? "";
    if ( !memory.sieved.has( sievedKey ) ) {
        memory.sieved.set( sievedKey, sieve( rows, currentState, ignore ) );
    }
    return memory.sieved.get( sievedKey );
}

/**
 * Filtra as linhas (sem cache).
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Object} currentState - Estado partilhado.
 * @param {string|null} ignore - Filtro a não aplicar (ver `applyFilters`).
 * @returns {Object[]} As linhas que cumprem os filtros.
 */
function sieve( rows, currentState, ignore ) {
    let [ firstYear, lastYear ] = currentState.years;
    let checkYears = ignore !== "years";
    let [ youngest, oldest ] = currentState.ages;
    let checkAges = ignore !== "ages";

    // Um Set por filtro, para verificar cada valor em tempo constante
    let allowed = FILTERS
        .filter( filter => filter.key !== ignore )
        .map( filter => ( {
            key: filter.key,
            values: new Set( currentState[filter.key] )
        } ) );

    return rows.filter( d => {
        if ( checkYears && ( d.year < firstYear || d.year > lastYear ) ) {
            return false;
        }
        if ( checkAges && ( d.age < youngest || d.age > oldest ) ) {
            return false;
        }
        return allowed.every( filter => filter.values.has( d[filter.key] ) );
    } );
}

/**
 * Devolve o local selecionado: a região, se existir; senão o país; senão `null` (Europa).
 *
 * @param {Object} currentState - Estado partilhado.
 * @returns {string|null} Código do local.
 */
export function selectedPlace( currentState ) {
    return currentState.region ?? currentState.country;
}

/**
 * Separa as linhas de um local em estudantes enviados (origem no local) e recebidos (destino no local), com cache.
 *
 * Os códigos NUTS começam pelo código do país ("PT170" começa por "PT"), por isso o mesmo teste
 * (`startsWith`) serve para países e regiões. Sem local (`null`), os dois conjuntos são todas as linhas:
 * na Europa, cada estudante enviado por um país é recebido por outro.
 *
 * @param {Object[]} rows - Linhas já filtradas (de `applyFilters`).
 * @param {string|null} place - Código do país ou da região, ou `null`.
 * @returns {{ sent: Object[], received: Object[] }} Linhas dos enviados e dos recebidos.
 */
export function rowsOfPlace( rows, place ) {
    if ( place === null ) {
        return { sent: rows, received: rows };
    }

    if ( !memory.byPlace.has( rows ) ) {
        memory.byPlace.set( rows, new Map() );
    }
    let places = memory.byPlace.get( rows );

    if ( !places.has( place ) ) {
        places.set( place, {
            sent: rows.filter( d => d.orig.startsWith( place ) ),
            received: rows.filter( d => d.dest.startsWith( place ) )
        } );
    }
    return places.get( place );
}
