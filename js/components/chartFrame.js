/**
 * @file Componente: moldura de um gráfico (título + SVG).
 *
 * A caixa recebe a classe `chart_frame` (css/components/chartFrame.css), que a organiza em coluna:
 * o título ocupa a altura necessária e o SVG ocupa o espaço restante.
 */

/**
 * Cria a moldura de um gráfico.
 *
 * @param {d3.Selection} container - Caixa onde o gráfico é criado (ex.: `d3.select( "#timeline" )`).
 * @param {string} [title=""] - Texto do título; pode ser alterado depois com `frame.title.text( … )`.
 * @returns {{ title: d3.Selection, svg: d3.Selection }} O título e o SVG criados.
 */
export function drawChartFrame( container, title = "" ) {
    container.classed( "chart_frame", true );

    let titleText = container.append( "h3" )
        .attr( "class", "chart_title" )
        .text( title );

    let svg = container.append( "svg" )
        .attr( "class", "chart" );

    return { title: titleText, svg };
}
