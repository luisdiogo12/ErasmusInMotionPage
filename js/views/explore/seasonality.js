/**
 * @file Vista: sazonalidade (proporção de estudantes por mês de início).
 *
 * Soma os anos selecionados no filtro e calcula, para cada mês, a proporção dos estudantes do ano
 * que começaram nesse mês. Usa proporções e não contagens para que enviados e recebidos sejam comparáveis
 * mesmo com totais muito diferentes; a contagem aparece na tooltip.
 * - Sem local selecionado: uma série com todos os estudantes (cinzento).
 * - Com um país ou região selecionado: enviados (vermelho) e recebidos (azul).
 * A vista não tem interação própria.
 */

import { drawChartFrame } from "../../components/chartFrame.js";
import { drawLineChart } from "../../components/lineChart.js";
import { MONTHS, MONTH_NAMES, MONTH_SHORT } from "../../domain/options.js";
import { formatNumber, formatPercent } from "../../encoding/format.js";
import { studentSeries } from "../../encoding/series.js";
import { sharesOf, valuesAt } from "../../query/aggregate.js";
import { applyFilters, rowsOfPlace, selectedPlace } from "../../query/filtering.js";
import { state } from "../../state/store.js";

// Referências guardadas em drawSeasonality e usadas em updateSeasonality:
// moldura ({ title, svg }), linhas de mobilidade e nomes dos locais
let frame;
let seasonRows;
let placeNames;

/**
 * Cria a moldura e desenha o gráfico pela primeira vez.
 *
 * @param {d3.Selection} container - Contentor do gráfico (ex.: `d3.select( "#seasonality" )`).
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Map<string, string>} names - Nome de cada país e região (ex.: "PT" → "Portugal").
 */
export function drawSeasonality( container, rows, names ) {
    seasonRows = rows;
    placeNames = names;
    frame = drawChartFrame( container );
    updateSeasonality( state );
}

/**
 * Redesenha o gráfico a partir do estado.
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 */
export function updateSeasonality( currentState ) {
    let rows = applyFilters( seasonRows, currentState );
    let place = selectedPlace( currentState );
    let { sent, received } = rowsOfPlace( rows, place );
    let monthOf = d => d.month;

    // Anos no título: "2021" para um só ano, "2019–2023" para um intervalo
    let [ firstYear, lastYear ] = currentState.years;
    let years = firstYear === lastYear ? `${firstYear}` : `${firstYear}–${lastYear}`;
    let placeText = place === null ? "" : ` · ${placeNames.get( place ) ?? place}`;
    frame.title.text( `Share of students by start month, ${years}${placeText}` );

    // Contagens por mês e respetivas proporções (0 a 1); as contagens ficam em cada série para a tooltip
    let sentCounts = valuesAt( sent, monthOf, MONTHS );
    let receivedCounts = valuesAt( received, monthOf, MONTHS );
    let series = studentSeries( place, sharesOf( sentCounts ), sharesOf( receivedCounts ) );
    let counts = [ sentCounts, receivedCounts ];
    series.forEach( ( s, i ) => {
        s.counts = counts[i];
    } );

    drawLineChart( frame.svg, {
        keys: MONTHS,
        tickLabel: month => MONTH_SHORT[month],
        series: series,
        format: formatPercent,
        pointTitle: d => {
            let count = d.series.counts[MONTHS.indexOf( d.key )];
            return `${d.series.name}, ${MONTH_NAMES[d.key]}: ${formatPercent( d.value )} of the year (${formatNumber( count )} students)`;
        }
    } );
}
