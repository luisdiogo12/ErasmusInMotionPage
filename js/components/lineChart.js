/**
 * @file Componente: gráfico de linhas.
 *
 * Desenha uma ou mais séries (nome, cor e um valor por ponto do eixo horizontal), com eixos,
 * um ponto por valor (com tooltip) e a legenda das séries no canto superior direito.
 * É genérico: o significado das séries é definido por quem o usa.
 * Usado pela evolução temporal e pela sazonalidade (Explorar) e pelas histórias da Introdução.
 */

import { formatNumber } from "../encoding/format.js";
import { measure } from "./measure.js";

/** Margens à volta da área do gráfico, em píxeis (espaço para os eixos). */
const MARGIN = { top: 24, right: 16, bottom: 36, left: 48 };

/**
 * Desenha o gráfico no SVG, substituindo o conteúdo anterior.
 *
 * @param {d3.Selection} svg - SVG onde desenhar (ex.: o criado por chartFrame.js).
 * @param {Object} settings - Configuração do gráfico:
 * @param {Array} settings.keys - Pontos do eixo horizontal, por ordem (ex.: `[ 1, 2, 3, 4 ]`).
 * @param {Function} settings.tickLabel - Texto de cada ponto no eixo (ex.: `key => \`Q${key}\``).
 * @param {Function} settings.pointLabel - Nome completo de cada ponto, usado na tooltip (ex.: "2020 Q2").
 * @param {{ name: string, color: string, values: number[] }[]} settings.series - Séries a desenhar
 *     (ex.: de encoding/series.js); podem ter outras propriedades, que chegam a `pointTitle`.
 * @param {Function} [settings.format] - Formato dos valores no eixo vertical e na tooltip (ex.: `d3.format( ".0%" )`).
 *     Por omissão os valores são contagens de estudantes: eixo abreviado ("20k"), só com marcas inteiras.
 * @param {Function} [settings.pointTitle] - Texto da tooltip de cada ponto; recebe `{ series, key, value }`.
 *     Por omissão: "série, ponto: valor".
 * @returns {{ x: Function, y: Function, back: d3.Selection, top: number, bottom: number }}
 *     As escalas, a camada de fundo (para faixas ou zonas clicáveis) e os limites verticais da área do gráfico.
 */
export function drawLineChart( svg, settings ) {
    let { width, height } = measure( svg );
    let top = MARGIN.top;
    let bottom = height - MARGIN.bottom;

    svg.attr( "viewBox", [ 0, 0, width, height ] );
    svg.selectAll( "*" ).remove();

    // Eixo horizontal: pontos igualmente espaçados
    let x = d3.scalePoint()
        .domain( settings.keys )
        .range( [ MARGIN.left, width - MARGIN.right ] )
        .padding( 0.3 );

    // Eixo vertical: de 0 ao maior valor de todas as séries, arredondado com nice()
    let largest = d3.max( settings.series, s => d3.max( s.values ) ) || 1;
    let y = d3.scaleLinear()
        .domain( [ 0, largest ] )
        .nice()
        .range( [ bottom, top ] );

    // Camada de fundo, por baixo dos eixos e das linhas
    let back = svg.append( "g" )
        .attr( "class", "chart_back" );

    svg.append( "g" )
        .attr( "class", "chart_axis" )
        .attr( "transform", `translate(0, ${bottom})` )
        .call( d3.axisBottom( x ).tickFormat( settings.tickLabel ).tickSizeOuter( 0 ) );

    // Eixo vertical com linhas de grelha. Para contagens só se usam marcas inteiras:
    // com valores muito pequenos, o d3 escolheria marcas como 0.2, formatadas como "200m"
    let axisFormat = settings.format ?? d3.format( "~s" );
    let yTicks = settings.format ? y.ticks( 4 ) : y.ticks( 4 ).filter( Number.isInteger );
    svg.append( "g" )
        .attr( "class", "chart_axis chart_grid" )
        .attr( "transform", `translate(${MARGIN.left}, 0)` )
        .call( d3.axisLeft( y ).tickValues( yTicks ).tickFormat( axisFormat ).tickSize( -( width - MARGIN.left - MARGIN.right ) ) )
        .call( g => g.select( ".domain" ).remove() );

    let line = d3.line()
        .x( ( value, i ) => x( settings.keys[i] ) )
        .y( value => y( value ) );

    // Um grupo por série, com a linha e os pontos
    let seriesGroups = svg.selectAll( "g.chart_series" )
        .data( settings.series )
        .join( "g" )
            .attr( "class", "chart_series" );

    seriesGroups.append( "path" )
        .attr( "class", "chart_line" )
        .attr( "stroke", s => s.color )
        .attr( "d", s => line( s.values ) );

    seriesGroups.selectAll( "circle" )
        .data( s => s.values.map( ( value, i ) => ( { series: s, key: settings.keys[i], value } ) ) )
        .join( "circle" )
            .attr( "class", "chart_point" )
            .attr( "cx", d => x( d.key ) )
            .attr( "cy", d => y( d.value ) )
            .attr( "r", 3 )
            .attr( "fill", d => d.series.color )
        .append( "title" )
            .text( d => settings.pointTitle
                ? settings.pointTitle( d )
                : `${d.series.name}, ${settings.pointLabel( d.key )}: ${( settings.format ?? formatNumber )( d.value )}` );

    drawSeriesNames( svg, settings.series, width );

    return { x, y, back, top, bottom };
}

/**
 * Desenha a legenda das séries (traço da cor e nome) no canto superior direito, lado a lado.
 *
 * @param {d3.Selection} svg - SVG do gráfico.
 * @param {{ name: string, color: string }[]} series - Séries do gráfico.
 * @param {number} width - Largura do SVG, em píxeis.
 */
function drawSeriesNames( svg, series, width ) {
    let names = svg.append( "g" )
        .attr( "class", "chart_series_names" )
        .attr( "transform", `translate(${width - MARGIN.right}, 10)` );

    // Cada entrada ocupa 80 píxeis, alinhadas a partir da direita
    let items = names.selectAll( "g" )
        .data( series )
        .join( "g" )
            .attr( "transform", ( s, i ) => `translate(${( i - series.length ) * 80}, 0)` );

    items.append( "line" )
        .attr( "x1", 0 )
        .attr( "x2", 14 )
        .attr( "stroke", s => s.color )
        .attr( "stroke-width", 2 );

    items.append( "text" )
        .attr( "x", 18 )
        .attr( "dy", "0.32em" )
        .text( s => s.name );
}
