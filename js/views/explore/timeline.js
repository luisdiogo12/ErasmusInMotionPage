/**
 * @file Vista: evolução temporal (estudantes por trimestre de início, 2019–2023).
 *
 * - Sem local selecionado: uma série com todos os estudantes.
 * - Com um país ou região selecionado: enviados (vermelho) e recebidos (azul).
 * Mostra sempre os cinco anos, ignorando o filtro de anos; os anos excluídos pelo filtro ficam sombreados.
 * Os restantes filtros aplicam-se normalmente.
 * Clicar num ano (por baixo do eixo) seleciona apenas esse ano; clicar de novo repõe todos os anos.
 */

import { bandOf, drawBand } from "../../components/bands.js";
import { drawChartFrame } from "../../components/chartFrame.js";
import { drawLineChart } from "../../components/lineChart.js";
import { QUARTERS, YEARS, quarterOf } from "../../domain/options.js";
import { studentSeries } from "../../encoding/series.js";
import { valuesAt } from "../../query/aggregate.js";
import { applyFilters, rowsOfPlace, selectedPlace } from "../../query/filtering.js";
import { toggleOnlyYear } from "../../state/actions.js";
import { state } from "../../state/store.js";

/** Pontos do eixo horizontal: um por trimestre de cada ano ("2019 Q1", …, "2023 Q4"). */
const KEYS = YEARS.flatMap( year => QUARTERS.map( quarter => `${year} Q${quarter}` ) );

// Referências guardadas em drawTimeline e usadas em updateTimeline:
// moldura ({ title, svg }), linhas de mobilidade e nomes dos locais
let frame;
let timelineRows;
let placeNames;

/**
 * Cria a moldura e desenha o gráfico pela primeira vez.
 *
 * @param {d3.Selection} container - Contentor do gráfico (ex.: `d3.select( "#timeline" )`).
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Map<string, string>} names - Nome de cada país e região (ex.: "PT" → "Portugal").
 */
export function drawTimeline( container, rows, names ) {
    timelineRows = rows;
    placeNames = names;
    frame = drawChartFrame( container );
    updateTimeline( state );
}

/**
 * Redesenha o gráfico a partir do estado.
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 */
export function updateTimeline( currentState ) {
    // Todos os filtros exceto o dos anos
    let rows = applyFilters( timelineRows, currentState, "years" );
    let place = selectedPlace( currentState );
    let { sent, received } = rowsOfPlace( rows, place );
    // O trimestre deriva do mês de início
    let keyOf = d => `${d.year} Q${quarterOf( d.month )}`;

    frame.title.text( place === null
        ? "Students per quarter"
        : `Students per quarter · ${placeNames.get( place ) ?? place}` );

    let chart = drawLineChart( frame.svg, {
        keys: KEYS,
        tickLabel: key => key.slice( 5 ),   // apenas "Q1"…"Q4"; o ano é escrito numa linha própria (drawYears)
        pointLabel: key => key,
        series: studentSeries( place, valuesAt( sent, keyOf, KEYS ), valuesAt( received, keyOf, KEYS ) )
    } );

    drawYears( chart, currentState.years );
}

/**
 * Sombreia os anos excluídos pelo filtro e escreve cada ano, clicável, por baixo dos seus quatro trimestres.
 *
 * @param {Object} chart - Objeto devolvido por `drawLineChart`.
 * @param {number[]} years - Intervalo de anos do filtro, ex.: `[ 2020, 2021 ]`.
 */
function drawYears( chart, years ) {
    let [ firstYear, lastYear ] = years;

    YEARS
        .filter( year => year < firstYear || year > lastYear )
        .forEach( year => drawBand( chart, `${year} Q1`, `${year} Q4` ) );

    // Centro horizontal dos quatro trimestres de um ano
    let middleOf = year => {
        let { start, end } = bandOf( chart, `${year} Q1`, `${year} Q4` );
        return ( start + end ) / 2;
    };

    // Clique: seleciona apenas esse ano, ou repõe todos se já era o único selecionado
    frame.svg.append( "g" )
        .attr( "class", "timeline_years" )
        .selectAll( "text" )
        .data( YEARS )
        .join( "text" )
            .attr( "x", middleOf )
            .attr( "y", chart.bottom + 30 )
            .attr( "text-anchor", "middle" )
            .classed( "timeline_year_active", year => year >= firstYear && year <= lastYear )
            .text( year => year )
            .on( "click", ( event, year ) => toggleOnlyYear( year ) )
        .append( "title" )
            .text( "Click to show only this year (click again to show all years)" );
}
