/**
 * @file Vista: gráficos estáticos da página Introdução.
 *
 * - `drawFacts`: valores inseridos no texto (elementos `<span data-fact>`);
 * - `drawNumbers`: números principais em cartões;
 * - `drawTopCountries`: países que mais enviam (vermelho) e recebem (azul);
 * - `drawYearsStory`: estudantes por ano, com o ano da COVID-19 destacado;
 * - `drawUkStory`: estudantes enviados e recebidos pelo Reino Unido, com o período pós-Brexit destacado;
 * - `drawSeasonStory`: proporção de estudantes por mês de início.
 * Usa os mesmos componentes e cores da página Explorar.
 */

import { drawBand } from "../../components/bands.js";
import { drawBarList } from "../../components/barList.js";
import { drawChartFrame } from "../../components/chartFrame.js";
import { drawLineChart } from "../../components/lineChart.js";
import { drawNumberCards } from "../../components/numberCards.js";
import { MONTHS, MONTH_NAMES, MONTH_SHORT, YEARS } from "../../domain/options.js";
import { COLORS } from "../../encoding/colors.js";
import { formatNumber, formatPercent } from "../../encoding/format.js";
import { studentSeries } from "../../encoding/series.js";
import { sharesOf, valuesAt } from "../../query/aggregate.js";
import { rowsOfPlace } from "../../query/filtering.js";

/**
 * Preenche cada `<span data-fact="nome">` com o valor de `facts[nome]`.
 *
 * @param {d3.Selection} spans - Os elementos `<span data-fact>` da página.
 * @param {Object<string, string>} facts - Valores formatados por nome, ex.: `{ worstDrop: "47%" }`.
 */
export function drawFacts( spans, facts ) {
    spans.text( ( d, i, nodes ) => facts[nodes[i].dataset.fact] );
}

/**
 * Desenha os números principais em cartões (components/numberCards.js).
 *
 * @param {d3.Selection} container - Contentor dos cartões.
 * @param {{ value: string, label: string }[]} numbers - Valores formatados e descrições.
 */
export function drawNumbers( container, numbers ) {
    drawNumberCards( container, numbers );
}

/**
 * Desenha duas listas de barras: países que mais enviam e países que mais recebem.
 *
 * @param {d3.Selection} container - Contentor das listas.
 * @param {Array<[string, number]>} senders - `[ nome, total ]`, por ordem decrescente.
 * @param {Array<[string, number]>} receivers - `[ nome, total ]`, por ordem decrescente.
 */
export function drawTopCountries( container, senders, receivers ) {
    drawCountryList( container, "Send the most", senders, COLORS.sent );
    drawCountryList( container, "Receive the most", receivers, COLORS.received );
}

/**
 * Desenha uma lista de barras com título (components/barList.js).
 *
 * @param {d3.Selection} container - Contentor.
 * @param {string} title - Título da lista.
 * @param {Array<[string, number]>} entries - `[ nome, total ]`.
 * @param {string} color - Cor das barras.
 */
function drawCountryList( container, title, entries, color ) {
    let box = container.append( "div" )
        .attr( "class", "intro_bars" );

    box.append( "h3" )
        .attr( "class", "chart_title" )
        .text( title );

    let bars = entries.map( ( [ name, value ] ) => ( {
        label: name,
        value,
        text: formatNumber( value ),
        color
    } ) );

    drawBarList( box, bars, { labelWidth: "6.5rem", valueWidth: "4rem" } );
}

/**
 * Desenha os estudantes por ano, com o ano da COVID-19 destacado.
 *
 * @param {d3.Selection} container - Contentor do gráfico.
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {number} covidYear - Ano a destacar (ex.: 2020).
 */
export function drawYearsStory( container, rows, covidYear ) {
    let { svg } = drawChartFrame( container, "Students per year" );
    let perYear = valuesAt( rows, d => d.year, YEARS );

    let chart = drawLineChart( svg, {
        keys: YEARS,
        tickLabel: year => year,
        pointLabel: year => year,
        series: studentSeries( null, perYear, perYear )
    } );

    drawBand( chart, covidYear, covidYear, "COVID-19" );
}

/**
 * Desenha os estudantes enviados e recebidos pelo Reino Unido por ano,
 * com os anos posteriores à saída do programa (2021–2027) destacados.
 *
 * @param {d3.Selection} container - Contentor do gráfico.
 * @param {Object[]} rows - Linhas de mobilidade.
 */
export function drawUkStory( container, rows ) {
    let { svg } = drawChartFrame( container, "Students sent and received by the United Kingdom" );
    let { sent, received } = rowsOfPlace( rows, "UK" );
    let yearOf = d => d.year;

    let chart = drawLineChart( svg, {
        keys: YEARS,
        tickLabel: year => year,
        pointLabel: year => year,
        series: studentSeries( "UK", valuesAt( sent, yearOf, YEARS ), valuesAt( received, yearOf, YEARS ) )
    } );

    drawBand( chart, 2021, YEARS[YEARS.length - 1], "Outside Erasmus+ 2021–2027" );
}

/**
 * Desenha a proporção de estudantes por mês de início, somando todos os anos
 * (como a sazonalidade do Explorar; a tooltip mostra também o número de estudantes).
 *
 * @param {d3.Selection} container - Contentor do gráfico.
 * @param {Object[]} rows - Linhas de mobilidade.
 */
export function drawSeasonStory( container, rows ) {
    let { svg } = drawChartFrame( container, `Share of students by start month, ${YEARS[0]}–${YEARS[YEARS.length - 1]}` );
    let perMonth = valuesAt( rows, d => d.month, MONTHS );
    let shares = sharesOf( perMonth );

    drawLineChart( svg, {
        keys: MONTHS,
        tickLabel: month => MONTH_SHORT[month],
        series: studentSeries( null, shares, shares ),
        format: formatPercent,
        pointTitle: d => {
            let count = perMonth[MONTHS.indexOf( d.key )];
            return `${MONTH_NAMES[d.key]}: ${formatPercent( d.value )} of the year (${formatNumber( count )} students)`;
        }
    } );
}
