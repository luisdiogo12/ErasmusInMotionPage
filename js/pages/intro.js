/**
 * @file Ponto de entrada da página Introdução.
 *
 * A página apresenta os números principais e quatro histórias, cada uma com um gráfico
 * (países que mais enviam e recebem, COVID-19, Brexit, sazonalidade). O texto está em index.html;
 * este módulo calcula os valores que o texto apresenta e delega o desenho em views/intro/stories.js,
 * seguindo o pipeline carregar → preparar → desenhar. A página não tem interação.
 */

import { YEARS, quarterOf } from "../domain/options.js";
import { formatNumber, formatPercent } from "../encoding/format.js";
import { sumParticipants, topBy, totalsBy } from "../query/aggregate.js";
import { rowsOfPlace } from "../query/filtering.js";
import { countryNamesOf, loadExploreData, loadMobilityRows } from "../query/load.js";
import {
    drawFacts, drawNumbers, drawSeasonStory, drawTopCountries, drawUkStory, drawYearsStory
} from "../views/intro/stories.js";

/** Número de países nas listas dos que mais enviam e mais recebem. */
const TOP_N = 5;

/**
 * Calcula os valores apresentados na página.
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Map<string, string>} countryNames - Nome de cada país (ex.: "PT" → "Portugal").
 * @returns {{ facts: Object, numbers: Object[], senders: Array, receivers: Array, worstYear: number }}
 *     - `facts`: valores já formatados, com o nome do respetivo atributo `data-fact` no HTML;
 *     - `numbers`: cartões dos números principais;
 *     - `senders`, `receivers`: países que mais enviam e recebem, `[ [ nome, total ], … ]`;
 *     - `worstYear`: ano com a maior queda face ao anterior.
 */
function prepareStory( rows, countryNames ) {
    let countryOf = code => code.slice( 0, 2 );
    let nameOf = code => countryNames.get( code ) ?? code;

    let topCountries = keyOf => topBy( rows, keyOf, TOP_N )
        .map( ( [ code, value ] ) => [ nameOf( code ), value ] );
    let senders = topCountries( d => countryOf( d.orig ) );
    let receivers = topCountries( d => countryOf( d.dest ) );

    // Variação anual de estudantes (ex.: −0.468 = queda de 46.8%) e ano com a maior queda
    let byYear = totalsBy( rows, d => d.year );
    let changes = YEARS.slice( 1 ).map( year => ( {
        year,
        change: byYear.get( year ) / byYear.get( year - 1 ) - 1
    } ) );
    let worst = d3.least( changes, c => c.change );
    let firstYear = YEARS[0];
    let lastYear = YEARS[YEARS.length - 1];

    let ukSent = totalsBy( rowsOfPlace( rows, "UK" ).sent, d => d.year );

    // Proporção de estudantes que começam no 3.º trimestre (julho a setembro)
    let total = sumParticipants( rows );
    let q3 = sumParticipants( rows.filter( d => quarterOf( d.month ) === 3 ) );

    // Regiões e países distintos (como origem ou destino)
    let regions = new Set();
    rows.forEach( d => {
        regions.add( d.orig );
        regions.add( d.dest );
    } );
    let countries = new Set( [ ...regions ].map( countryOf ) );

    return {
        facts: {
            firstYear,
            lastYear,
            topSender: senders[0][0],
            topSenderValue: formatNumber( senders[0][1] ),
            topReceiver: receivers[0][0],
            topReceiverValue: formatNumber( receivers[0][1] ),
            worstYear: worst.year,
            worstDrop: formatPercent( -worst.change ),
            recovery: formatPercent( byYear.get( lastYear ) / byYear.get( firstYear ) ),
            ukSentFirst: formatNumber( ukSent.get( firstYear ) ?? 0 ),
            ukSentLast: formatNumber( ukSent.get( lastYear ) ?? 0 ),
            q3Share: formatPercent( q3 / total )
        },
        numbers: [
            { value: formatNumber( total ), label: "students" },
            { value: countries.size, label: "countries" },
            { value: formatNumber( regions.size ), label: "regions (NUTS 3)" },
            { value: `${firstYear}–${lastYear}`, label: "years" }
        ],
        senders,
        receivers,
        worstYear: worst.year
    };
}

// 1. Carregamento, em paralelo: fronteiras dos países (apenas para os nomes) e mobilidades
Promise.all( [ loadExploreData(), loadMobilityRows() ] )
    .then( ( [ topology, rows ] ) => {
        // 2. Preparação
        let story = prepareStory( rows, countryNamesOf( topology ) );

        // 3. Desenho: valores no texto, cartões e gráfico de cada história
        drawFacts( d3.selectAll( "[data-fact]" ), story.facts );
        drawNumbers( d3.select( "#intro_numbers" ), story.numbers );
        drawTopCountries( d3.select( "#story_countries" ), story.senders, story.receivers );
        drawYearsStory( d3.select( "#story_years" ), rows, story.worstYear );
        drawUkStory( d3.select( "#story_uk" ), rows );
        drawSeasonStory( d3.select( "#story_season" ), rows );
    } )
    .catch( err => {
        console.log( err );
    } );
