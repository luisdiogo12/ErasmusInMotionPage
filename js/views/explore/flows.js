/**
 * @file Vista: matriz de fluxos entre países.
 *
 * Cada linha é um país e cada coluna um parceiro; a célula é colorida segundo a métrica do mapa:
 * - `sent`: estudantes enviados pela linha à coluna (vermelhos);
 * - `received`: estudantes recebidos pela linha vindos da coluna (azuis);
 * - `balance`: recebidos − enviados entre os dois (azul: a linha recebe mais; vermelho: envia mais).
 *   A matriz é antissimétrica: a célula (Spain, France) é a célula (France, Spain) com o sinal trocado.
 * A diagonal fica vazia (não há mobilidades dentro do próprio país).
 *
 * Mostra os 15 países com mais estudantes (enviados + recebidos) com os filtros atuais, pela mesma ordem
 * nas três métricas. O país selecionado é sempre incluído e a sua linha e coluna ficam contornadas.
 * Clicar no nome de um país seleciona-o.
 */

import { drawChartFrame } from "../../components/chartFrame.js";
import { drawColorLegend } from "../../components/colorLegend.js";
import { measure } from "../../components/measure.js";
import { colorScaleFor } from "../../encoding/colors.js";
import { formatNumber, formatSigned } from "../../encoding/format.js";
import { countPairs } from "../../query/aggregate.js";
import { applyFilters } from "../../query/filtering.js";
import { selectCountry } from "../../state/actions.js";
import { state } from "../../state/store.js";

/** Número de países da matriz. */
const TOP_N = 15;

/** Margens, em píxeis: à esquerda para os nomes das linhas, em cima para os nomes das colunas (oblíquos). */
const MARGIN = { top: 90, right: 8, bottom: 8, left: 110 };

/** Cor das células sem estudantes. */
const EMPTY_COLOR = "#f3f4f6";

/**
 * Textos dependentes da métrica:
 * - `axes`: significado das linhas (↓) e das colunas (→), no canto superior esquerdo;
 * - `legend`: título da legenda de cor;
 * - `tooltip( row, column, cell )`: tooltip de uma célula, com os nomes da linha e da coluna.
 */
const METRIC_TEXT = {
    sent: {
        axes: "From ↓   To →",
        legend: "Students sent by the row country to the column country",
        tooltip: ( row, column, cell ) => `${row} → ${column}: ${formatNumber( cell.value )} students sent`
    },
    received: {
        axes: "To ↓   From →",
        legend: "Students received by the row country from the column country",
        tooltip: ( row, column, cell ) => `${row} ← ${column}: ${formatNumber( cell.value )} students received`
    },
    balance: {
        axes: "Country ↓   Partner →",
        legend: "Balance of the row country with the column country (received − sent)",
        tooltip: ( row, column, cell ) => `${row} with ${column}: received ${formatNumber( cell.received )}, `
            + `sent ${formatNumber( cell.sent )}, balance ${formatSigned( cell.value )}`
    }
};

// Referências guardadas em drawFlows e usadas em updateFlows
let svg;
let legendBox;
let flowRows;
let countryNames;

/**
 * Cria a moldura e a caixa da legenda e desenha a matriz pela primeira vez.
 *
 * @param {d3.Selection} container - Contentor do gráfico (ex.: `d3.select( "#flows" )`).
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Map<string, string>} names - Nome de cada país (ex.: "PT" → "Portugal").
 */
export function drawFlows( container, rows, names ) {
    flowRows = rows;
    countryNames = names;

    svg = drawChartFrame( container, `Flows between the ${TOP_N} countries that exchange the most students` ).svg;

    legendBox = container.append( "div" )
        .attr( "class", "flows_legend" );

    updateFlows( state );
}

/**
 * Escolhe os países da matriz: os `TOP_N` com mais estudantes (enviados + recebidos), por ordem decrescente,
 * mais o país selecionado se não estiver entre eles.
 *
 * @param {Map<string, Map<string, number>>} pairs - Estudantes por par origem → destino (de `countPairs`).
 * @param {string|null} selected - País selecionado.
 * @returns {string[]} Códigos dos países.
 */
function pickCountries( pairs, selected ) {
    let totals = new Map();
    for ( let [ origin, destinations ] of pairs ) {
        for ( let [ destination, value ] of destinations ) {
            totals.set( origin, ( totals.get( origin ) ?? 0 ) + value );
            totals.set( destination, ( totals.get( destination ) ?? 0 ) + value );
        }
    }

    let countries = [ ...totals ]
        .sort( ( a, b ) => b[1] - a[1] )
        .slice( 0, TOP_N )
        .map( ( [ code ] ) => code );

    if ( selected !== null && !countries.includes( selected ) ) {
        countries.push( selected );
    }
    return countries;
}

/**
 * Seleciona o país clicado (ou anula a seleção); as regras estão na ação `selectCountry`.
 *
 * @param {Event} event - Evento de clique.
 * @param {string} code - Código do país.
 */
function onCountryClick( event, code ) {
    selectCountry( code );
}

/**
 * Redesenha a matriz a partir do estado.
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 */
export function updateFlows( currentState ) {
    let pairs = countPairs( applyFilters( flowRows, currentState ) );
    let countries = pickCountries( pairs, currentState.country );
    let valueOf = ( origin, destination ) => pairs.get( origin )?.get( destination ) ?? 0;
    let nameOf = code => countryNames.get( code ) ?? code;

    let { width, height } = measure( svg );
    svg.attr( "viewBox", [ 0, 0, width, height ] );
    svg.selectAll( "*" ).remove();

    // Células quadradas: o maior lado que cabe na largura e na altura disponíveis
    let side = Math.min(
        ( width - MARGIN.left - MARGIN.right ) / countries.length,
        ( height - MARGIN.top - MARGIN.bottom ) / countries.length
    );

    // x: coluna de cada parceiro; y: linha de cada país
    let x = d3.scaleBand()
        .domain( countries )
        .range( [ MARGIN.left, MARGIN.left + side * countries.length ] );
    let y = d3.scaleBand()
        .domain( countries )
        .range( [ MARGIN.top, MARGIN.top + side * countries.length ] );

    // Células de todos os pares país × parceiro, exceto a diagonal; value é o valor da métrica
    let metric = currentState.metric;
    let cells = countries.flatMap( row => countries
        .filter( column => column !== row )
        .map( column => {
            let sent = valueOf( row, column );
            let received = valueOf( column, row );
            let value = { sent, received, balance: received - sent }[metric];
            return { row, column, sent, received, value };
        } ) );

    // Mesma escala de cor do mapa (encoding/colors.js)
    let colorScale = colorScaleFor( metric, cells.map( d => d.value ) );

    // Célula vazia: valor 0 (enviados, recebidos) ou nenhum estudante em nenhum dos sentidos (saldo)
    let isEmpty = d => metric === "balance" ? d.sent + d.received === 0 : d.value === 0;

    svg.append( "g" )
        .attr( "class", "flows_cells" )
        .selectAll( "rect" )
        .data( cells )
        .join( "rect" )
            .attr( "x", d => x( d.column ) )
            .attr( "y", d => y( d.row ) )
            .attr( "width", side - 1 )
            .attr( "height", side - 1 )
            .attr( "fill", d => isEmpty( d ) ? EMPTY_COLOR : colorScale( d.value ) )
        .append( "title" )
            .text( d => METRIC_TEXT[metric].tooltip( nameOf( d.row ), nameOf( d.column ), d ) );

    // Nomes das linhas
    svg.append( "g" )
        .attr( "class", "flows_labels" )
        .selectAll( "text" )
        .data( countries )
        .join( "text" )
            .attr( "x", MARGIN.left - 6 )
            .attr( "y", code => y( code ) + side / 2 )
            .attr( "dy", "0.32em" )
            .attr( "text-anchor", "end" )
            .classed( "flows_label_selected", code => code === currentState.country )
            .text( nameOf )
            .on( "click", onCountryClick );

    // Nomes das colunas, oblíquos para caberem
    svg.append( "g" )
        .attr( "class", "flows_labels" )
        .selectAll( "text" )
        .data( countries )
        .join( "text" )
            .attr( "transform", code => `translate(${x( code ) + side / 2}, ${MARGIN.top - 6}) rotate(-50)` )
            .attr( "dy", "0.32em" )
            .classed( "flows_label_selected", code => code === currentState.country )
            .text( nameOf )
            .on( "click", onCountryClick );

    // Significado das linhas e das colunas
    svg.append( "text" )
        .attr( "class", "flows_axis_name" )
        .attr( "x", 4 )
        .attr( "y", MARGIN.top - 6 )
        .text( METRIC_TEXT[metric].axes );

    drawSelection( currentState.country, x, y, side, countries.length );

    drawColorLegend( legendBox, colorScale, {
        title: METRIC_TEXT[metric].legend,
        diverging: metric === "balance",
        endLabels: metric === "balance" ? [ "← Row sends more", "Row receives more →" ] : null,
        swatches: [ { fill: EMPTY_COLOR, label: "No students" } ]
    } );
}

/**
 * Contorna a linha e a coluna do país selecionado (se existir).
 *
 * @param {string|null} selected - País selecionado.
 * @param {Function} x - Escala das colunas.
 * @param {Function} y - Escala das linhas.
 * @param {number} side - Lado de uma célula, em píxeis.
 * @param {number} count - Número de países da matriz.
 */
function drawSelection( selected, x, y, side, count ) {
    if ( selected === null ) {
        return;
    }

    let outline = svg.append( "g" )
        .attr( "class", "flows_selection" );

    // Linha do país selecionado
    outline.append( "rect" )
        .attr( "x", x.range()[0] )
        .attr( "y", y( selected ) )
        .attr( "width", side * count )
        .attr( "height", side );

    // Coluna do país selecionado
    outline.append( "rect" )
        .attr( "x", x( selected ) )
        .attr( "y", y.range()[0] )
        .attr( "width", side )
        .attr( "height", side * count );
}
