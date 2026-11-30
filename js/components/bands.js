/**
 * @file Componente: faixas sombreadas sobre um gráfico de linhas.
 *
 * Uma faixa destaca um intervalo do eixo horizontal (ex.: anos excluídos pelo filtro, ou o ano da COVID-19)
 * com um retângulo cinzento e, opcionalmente, uma etiqueta no topo.
 * Usa o objeto devolvido por `drawLineChart` (lineChart.js): `{ x, back, top, bottom }`.
 */

/**
 * Calcula os limites horizontais de uma faixa: de meio passo antes do primeiro ponto
 * a meio passo depois do último, limitados à área do gráfico.
 *
 * @param {Object} chart - Objeto devolvido por `drawLineChart`.
 * @param {*} firstKey - Primeiro ponto do eixo incluído na faixa.
 * @param {*} lastKey - Último ponto do eixo incluído na faixa.
 * @returns {{ start: number, end: number }} Início e fim da faixa, em píxeis.
 */
export function bandOf( chart, firstKey, lastKey ) {
    let half = chart.x.step() / 2;
    let [ left, right ] = chart.x.range();
    return {
        start: Math.max( chart.x( firstKey ) - half, left ),
        end: Math.min( chart.x( lastKey ) + half, right )
    };
}

/**
 * Desenha uma faixa na camada de fundo do gráfico (por baixo das linhas).
 *
 * @param {Object} chart - Objeto devolvido por `drawLineChart`.
 * @param {*} firstKey - Primeiro ponto do eixo incluído na faixa.
 * @param {*} lastKey - Último ponto do eixo incluído na faixa.
 * @param {string|null} [label=null] - Etiqueta escrita no topo da faixa.
 */
export function drawBand( chart, firstKey, lastKey, label = null ) {
    let { start, end } = bandOf( chart, firstKey, lastKey );

    chart.back.append( "rect" )
        .attr( "class", "band" )
        .attr( "x", start )
        .attr( "width", end - start )
        .attr( "y", chart.top )
        .attr( "height", chart.bottom - chart.top );

    if ( label ) {
        chart.back.append( "text" )
            .attr( "class", "band_label" )
            .attr( "x", ( start + end ) / 2 )
            .attr( "y", chart.top + 12 )
            .attr( "text-anchor", "middle" )
            .text( label );
    }
}
