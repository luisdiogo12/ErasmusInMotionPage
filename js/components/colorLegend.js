/**
 * @file Componente: legenda de uma escala de cor contínua.
 *
 * Desenha uma barra com o degradê da escala e um eixo por baixo com os valores correspondentes.
 * Opcionalmente, acrescenta etiquetas nas pontas da barra e amostras de cores fora da escala
 * (ex.: "sem dados"). É independente do gráfico: recebe apenas a escala de cor e as etiquetas.
 */

/** Comprimento da barra de cor, em píxeis. */
const BAR_WIDTH = 240;
/** Altura da barra de cor (e lado das amostras), em píxeis. */
const BAR_HEIGHT = 10;
/** Margem à esquerda, para os valores das pontas não ficarem cortados. */
const MARGIN_LEFT = 12;
/** Margem à direita, para os valores das pontas não ficarem cortados. */
const MARGIN_RIGHT = 16;
/** Altura reservada para o eixo por baixo da barra. */
const AXIS_HEIGHT = 20;
/** Altura de cada linha adicional (etiquetas das pontas, amostras). */
const ROW_HEIGHT = 16;
/** Número aproximado de marcas no eixo. */
const TICK_COUNT = 4;

/** Número de cores amostradas da escala para o degradê (o browser interpola entre elas). */
const GRADIENT_STOPS = 20;

/** Contador de legendas desenhadas, para gerar ids únicos para os degradês. */
let gradientCount = 0;

/**
 * Devolve o formato dos valores do eixo: abreviado ("12k") e, numa escala divergente,
 * com sinal ("+12k", "−12k"), exceto o zero.
 *
 * @param {boolean} diverging - Se a escala é divergente (centrada em 0).
 * @returns {Function} Função de formatação.
 */
function tickFormatFor( diverging ) {
    let short = d3.format( "~s" );
    let signed = d3.format( "+~s" );
    if ( !diverging ) {
        return short;
    }
    return v => v === 0 ? "0" : signed( v );
}

/**
 * Desenha a legenda no contentor, substituindo a anterior.
 *
 * @param {d3.Selection} container - Contentor da legenda (ex.: a caixa `.map_legend` do mapa).
 * @param {Function} colorScale - Escala `d3.scaleSequential*` ou `d3.scaleDiverging*`, já com o domínio definido.
 * @param {Object} settings - Configuração da legenda:
 * @param {string} settings.title - Título por cima da barra.
 * @param {boolean} settings.diverging - Se a escala é divergente (os valores levam sinal).
 * @param {string[]} [settings.endLabels] - Etiquetas das duas pontas, ex.: `[ "← Sends more", "Receives more →" ]`.
 * @param {{ fill: string, label: string }[]} [settings.swatches] - Amostras por baixo da barra, uma por linha;
 *     `fill` pode ser uma cor ou um padrão SVG (ex.: `"url(#map_hatch)"`).
 */
export function drawColorLegend( container, colorScale, settings ) {
    container.html( "" );

    container.append( "p" )
        .attr( "class", "legend_title" )
        .text( settings.title );

    let swatches = settings.swatches ?? [];
    let extraRows = ( settings.endLabels ? 1 : 0 ) + swatches.length;
    let height = BAR_HEIGHT + AXIS_HEIGHT + extraRows * ROW_HEIGHT;

    let svg = container.append( "svg" )
        .attr( "class", "legend" )
        .attr( "width", MARGIN_LEFT + BAR_WIDTH + MARGIN_RIGHT )
        .attr( "height", height );

    // Degradê: cores do interpolador da escala amostradas a intervalos regulares de [0, 1]
    let gradientId = `legend_gradient_${++gradientCount}`;
    let colorAt = colorScale.interpolator();

    svg.append( "defs" )
        .append( "linearGradient" )
            .attr( "id", gradientId )
        .selectAll( "stop" )
        .data( d3.range( GRADIENT_STOPS + 1 ).map( i => i / GRADIENT_STOPS ) )
        .join( "stop" )
            .attr( "offset", t => t )
            .attr( "stop-color", t => colorAt( t ) );

    svg.append( "rect" )
        .attr( "x", MARGIN_LEFT )
        .attr( "width", BAR_WIDTH )
        .attr( "height", BAR_HEIGHT )
        .attr( "fill", `url(#${gradientId})` );

    // Eixo: cópia da escala de cor com um interpolador de posições em vez de cores, para que cada valor
    // fique por baixo da sua cor (mantendo a transformação da escala, ex.: raiz quadrada). Só marcas inteiras
    let position = colorScale.copy()
        .interpolator( t => MARGIN_LEFT + t * BAR_WIDTH );

    let axis = d3.axisBottom( position )
        .tickValues( position.ticks( TICK_COUNT ).filter( Number.isInteger ) )
        .tickFormat( tickFormatFor( settings.diverging ) )
        .tickSize( 4 );

    svg.append( "g" )
        .attr( "class", "legend_axis" )
        .attr( "transform", `translate(0, ${BAR_HEIGHT})` )
        .call( axis )
        .call( g => g.select( ".domain" ).remove() );

    let rowY = BAR_HEIGHT + AXIS_HEIGHT;

    if ( settings.endLabels ) {
        let ends = svg.append( "g" )
            .attr( "class", "legend_ends" )
            .attr( "transform", `translate(0, ${rowY + 10})` );

        ends.append( "text" )
            .attr( "x", MARGIN_LEFT )
            .text( settings.endLabels[0] );

        ends.append( "text" )
            .attr( "x", MARGIN_LEFT + BAR_WIDTH )
            .attr( "text-anchor", "end" )
            .text( settings.endLabels[1] );

        rowY += ROW_HEIGHT;
    }

    let rows = svg.selectAll( ".legend_swatch" )
        .data( swatches )
        .join( "g" )
            .attr( "class", "legend_swatch" )
            .attr( "transform", ( d, i ) => `translate(${MARGIN_LEFT}, ${rowY + i * ROW_HEIGHT + 2})` );

    rows.append( "rect" )
        .attr( "width", BAR_HEIGHT )
        .attr( "height", BAR_HEIGHT )
        .attr( "fill", d => d.fill );

    rows.append( "text" )
        .attr( "x", BAR_HEIGHT + 6 )
        .attr( "y", BAR_HEIGHT - 1 )
        .text( d => d.label );
}
