/**
 * @file Componente: pirâmide (barras horizontais que crescem do centro para os dois lados).
 *
 * Cada linha tem uma etiqueta na coluna central, uma barra para a esquerda e uma barra para a direita
 * (no perfil: idades ao centro, mulheres à esquerda, homens à direita). Os dois lados partilham a mesma escala.
 * Como as linhas são finas, os valores não são escritos junto às barras: cada lado tem um eixo por baixo
 * e o valor exato aparece na tooltip.
 * Cada barra pode ter um segmento final mais escuro (surplus), que representa o excesso em relação ao lado oposto.
 * O SVG ocupa a largura do contentor e a altura necessária para as linhas.
 */

import { measure } from "./measure.js";

/** Margens, em píxeis: em cima para os títulos dos lados, em baixo para os eixos. */
const MARGIN = { top: 18, right: 12, bottom: 22, left: 12 };

/** Largura da coluna central das etiquetas, em píxeis. */
const LABEL_WIDTH = 32;

/** Altura de cada linha por omissão, em píxeis. */
const ROW_HEIGHT = 6;

/**
 * Desenha a pirâmide.
 *
 * Cada lado de uma linha (`left`, `right`) é um objeto `{ value, color, title, surplus, surplusColor }`:
 * - `value`: valor que define o comprimento (pode ter sinal; usa-se o valor absoluto);
 * - `color`: cor da barra; `title`: texto da tooltip;
 * - `surplus`, `surplusColor` (opcionais): comprimento do segmento final, nas mesmas unidades de `value`, e a sua cor.
 *
 * @param {d3.Selection} container - Contentor da pirâmide.
 * @param {{ label: string, left: Object, right: Object }[]} rows - Linhas, de cima para baixo.
 * @param {Object} settings - Configuração:
 * @param {string} settings.leftTitle - Título do lado esquerdo.
 * @param {string} settings.rightTitle - Título do lado direito.
 * @param {Function} settings.showLabel - Recebe uma linha e indica se a sua etiqueta é escrita (ex.: só de 5 em 5).
 * @param {Function} settings.format - Formato dos valores dos eixos (ex.: `d3.format( "~s" )`).
 * @param {number} [settings.rowHeight] - Altura de cada linha, em píxeis.
 * @returns {d3.Selection} O SVG criado.
 */
export function drawPyramid( container, rows, settings ) {
    let rowHeight = settings.rowHeight ?? ROW_HEIGHT;
    let height = MARGIN.top + rows.length * rowHeight + MARGIN.bottom;

    let svg = container.append( "svg" )
        .attr( "class", "chart pyramid" )
        .style( "height", `${height}px` );

    let { width } = measure( svg );
    svg.attr( "viewBox", [ 0, 0, width, height ] );

    // Posições horizontais: o lado esquerdo termina em leftEnd (as barras crescem para a esquerda),
    // segue-se a coluna das etiquetas, e o lado direito começa em rightStart
    let half = ( width - MARGIN.left - MARGIN.right - LABEL_WIDTH ) / 2;
    let leftEnd = MARGIN.left + half;
    let rightStart = leftEnd + LABEL_WIDTH;
    let bottom = MARGIN.top + rows.length * rowHeight;

    // Escala comum aos dois lados: de 0 ao maior valor absoluto
    let largest = d3.max( rows, row => Math.max( Math.abs( row.left.value ), Math.abs( row.right.value ) ) ) || 1;
    let length = d3.scaleLinear()
        .domain( [ 0, largest ] )
        .nice()
        .range( [ 0, half ] );

    let y = d3.scaleBand()
        .domain( d3.range( rows.length ) )
        .range( [ MARGIN.top, bottom ] )
        .paddingInner( 0.15 );

    svg.append( "text" )
        .attr( "class", "pyramid_side_title" )
        .attr( "x", leftEnd - 4 )
        .attr( "y", 12 )
        .attr( "text-anchor", "end" )
        .text( settings.leftTitle );

    svg.append( "text" )
        .attr( "class", "pyramid_side_title" )
        .attr( "x", rightStart + 4 )
        .attr( "y", 12 )
        .text( settings.rightTitle );

    let lines = svg.selectAll( "g.pyramid_line" )
        .data( rows )
        .join( "g" )
            .attr( "class", "pyramid_line" )
            .attr( "transform", ( row, i ) => `translate(0, ${y( i )})` );

    drawSide( lines, row => row.left, side => leftEnd - length( Math.abs( side.value ) ), length, y.bandwidth(), "left" );
    drawSide( lines, row => row.right, () => rightStart, length, y.bandwidth(), "right" );

    lines.filter( row => settings.showLabel( row ) )
        .append( "text" )
            .attr( "class", "pyramid_label" )
            .attr( "x", leftEnd + LABEL_WIDTH / 2 )
            .attr( "y", y.bandwidth() / 2 )
            .attr( "dy", "0.32em" )
            .attr( "text-anchor", "middle" )
            .text( row => row.label );

    // Eixos por baixo de cada lado (o esquerdo cresce para a esquerda a partir do centro), só com marcas inteiras
    let ticks = length.ticks( 3 ).filter( Number.isInteger );
    let leftScale = length.copy().range( [ leftEnd, leftEnd - half ] );
    let rightScale = length.copy().range( [ rightStart, rightStart + half ] );

    svg.append( "g" )
        .attr( "class", "chart_axis" )
        .attr( "transform", `translate(0, ${bottom})` )
        .call( d3.axisBottom( leftScale ).tickValues( ticks ).tickFormat( settings.format ).tickSizeOuter( 0 ) );

    svg.append( "g" )
        .attr( "class", "chart_axis" )
        .attr( "transform", `translate(0, ${bottom})` )
        .call( d3.axisBottom( rightScale ).tickValues( ticks ).tickFormat( settings.format ).tickSizeOuter( 0 ) );

    return svg;
}

/**
 * Desenha um lado de todas as linhas: a barra, o segmento de surplus (se existir) e a tooltip.
 *
 * @param {d3.Selection} lines - Grupos das linhas.
 * @param {Function} sideOf - Devolve o lado de uma linha (ex.: `row => row.left`).
 * @param {Function} xOf - Devolve a posição inicial da barra de um lado.
 * @param {Function} length - Escala dos comprimentos.
 * @param {number} height - Altura das barras.
 * @param {"left"|"right"} which - Lado a desenhar.
 */
function drawSide( lines, sideOf, xOf, length, height, which ) {
    let groups = lines.append( "g" )
        .attr( "class", `pyramid_side pyramid_${which}` );

    groups.append( "rect" )
        .attr( "x", row => xOf( sideOf( row ) ) )
        .attr( "width", row => length( Math.abs( sideOf( row ).value ) ) )
        .attr( "height", height )
        .attr( "fill", row => sideOf( row ).color );

    // O surplus fica na extremidade exterior da barra
    groups.filter( row => sideOf( row ).surplus > 0 )
        .append( "rect" )
            .attr( "x", row => {
                let side = sideOf( row );
                let start = xOf( side );
                return which === "left" ? start : start + length( Math.abs( side.value ) ) - length( side.surplus );
            } )
            .attr( "width", row => length( sideOf( row ).surplus ) )
            .attr( "height", height )
            .attr( "fill", row => sideOf( row ).surplusColor );

    groups.append( "title" )
        .text( row => sideOf( row ).title );
}
