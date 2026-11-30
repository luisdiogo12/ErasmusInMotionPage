/**
 * @file Representação do estado partilhado no endereço da página (query string).
 *
 * Permite abrir o explorador com escolhas pré-definidas, ex.: `explore.html?country=UK&metric=sent`.
 * - `exploreLink`: constrói o endereço a partir de escolhas (usado pela página Conclusões);
 * - `stateFromUrl`: lê as escolhas do endereço (usado pela página Explorar ao abrir).
 *
 * Parâmetros suportados (todos opcionais):
 * - `country`, `focus`, `region`: códigos NUTS (ex.: `country=PT`, `focus=PT`, `region=PT170`);
 * - `metric`: `sent`, `received` ou `balance`;
 * - `flows`: `1` para abrir com o mapa de fluxos do país selecionado;
 * - `years`: primeiro e último ano, ex.: `years=2020-2021`;
 * - `ages`: idade mínima e máxima, ex.: `ages=18-23` (60 = "60 ou mais");
 * - `field`, `educationLevel`, `gender`, `fewerOpportunities`: opções selecionadas, separadas por vírgulas,
 *   com `NA` para valor desconhecido (ex.: `field=6,7`, `gender=F,M,NA`).
 */

import { AGES, FILTERS, METRICS, YEARS } from "../domain/options.js";

/**
 * Converte o valor de uma opção em texto para o endereço (`null` → "NA").
 *
 * @param {*} value - Valor da opção.
 * @returns {string} O valor em texto.
 */
function valueToText( value ) {
    return value === null ? "NA" : String( value );
}

/**
 * Constrói o endereço do explorador com as escolhas indicadas.
 *
 * @param {Object} changes - Escolhas, com os nomes dos campos do estado (ex.: `{ country: "UK", years: [ 2019, 2020 ] }`).
 * @returns {string} O endereço, ex.: "explore.html?country=UK&years=2019-2020".
 */
export function exploreLink( changes ) {
    let params = new URLSearchParams();

    [ "country", "focus", "region", "metric" ].forEach( key => {
        if ( changes[key] ) {
            params.set( key, changes[key] );
        }
    } );

    if ( changes.flows ) {
        params.set( "flows", "1" );
    }

    if ( changes.years ) {
        params.set( "years", changes.years.join( "-" ) );
    }

    if ( changes.ages ) {
        params.set( "ages", changes.ages.join( "-" ) );
    }

    FILTERS.forEach( filter => {
        if ( changes[filter.key] ) {
            params.set( filter.key, changes[filter.key].map( valueToText ).join( "," ) );
        }
    } );

    let query = params.toString();
    return query === "" ? "explore.html" : `explore.html?${query}`;
}

/**
 * Lê as escolhas do endereço. Valores inválidos (país inexistente, ano fora de 2019–2023,
 * opção desconhecida, etc.) são ignorados.
 *
 * @param {string} search - Query string (`window.location.search`).
 * @param {Map<string, string>} countryNames - Países existentes (código → nome).
 * @returns {Object} Os campos do estado definidos no endereço.
 */
export function stateFromUrl( search, countryNames ) {
    let params = new URLSearchParams( search );
    let changes = {};

    // focus implica country = focus; a região só é aceite se pertencer a esse país
    let focus = params.get( "focus" );
    let country = params.get( "country" );
    let region = params.get( "region" );
    if ( countryNames.has( focus ) ) {
        changes.focus = focus;
        changes.country = focus;
        if ( region && region.length === 5 && region.startsWith( focus ) ) {
            changes.region = region;
        }
    } else if ( countryNames.has( country ) ) {
        changes.country = country;
    }

    let metric = params.get( "metric" );
    if ( METRICS.some( m => m.value === metric ) ) {
        changes.metric = metric;
    }

    if ( params.get( "flows" ) === "1" ) {
        changes.flows = true;
    }

    // Intervalos de anos e de idades, ordenados do menor para o maior
    let years = ( params.get( "years" ) ?? "" ).split( "-" ).map( Number );
    if ( years.length === 2 && years.every( year => YEARS.includes( year ) ) ) {
        changes.years = [ Math.min( ...years ), Math.max( ...years ) ];
    }

    let ages = ( params.get( "ages" ) ?? "" ).split( "-" ).map( Number );
    if ( ages.length === 2 && ages.every( age => AGES.includes( age ) ) ) {
        changes.ages = [ Math.min( ...ages ), Math.max( ...ages ) ];
    }

    // Filtros de caixas de seleção: apenas opções existentes em domain/options.js
    FILTERS.forEach( filter => {
        let text = params.get( filter.key );
        if ( text === null ) {
            return;
        }
        let values = filter.options
            .filter( option => text.split( "," ).includes( valueToText( option.value ) ) )
            .map( option => option.value );
        if ( values.length > 0 ) {
            changes[filter.key] = values;
        }
    } );

    return changes;
}
