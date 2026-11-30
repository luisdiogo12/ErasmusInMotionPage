/**
 * @file Componente: lista de barras horizontais.
 *
 * Cada linha tem três colunas: etiqueta, calha com a barra e valor. A barra do maior valor ocupa a calha toda
 * e as restantes são proporcionais. É construída em HTML (larguras em %), para que as etiquetas longas
 * sejam cortadas com reticências e a lista se ajuste à largura do contentor.
 * Usada pelo perfil (Explorar), pela Introdução e pela página Dados.
 */

/**
 * Desenha uma lista de barras.
 *
 * @param {d3.Selection} container - Contentor da lista.
 * @param {Object[]} entries - Uma entrada por linha:
 * @param {string} entries[].label - Etiqueta.
 * @param {string} [entries[].sublabel] - Texto secundário por baixo da etiqueta.
 * @param {number} entries[].value - Valor que define o comprimento da barra (usa-se o valor absoluto).
 * @param {string} entries[].text - Valor escrito à direita.
 * @param {string} [entries[].subtext] - Texto secundário por baixo do valor.
 * @param {string} entries[].color - Cor da barra.
 * @param {boolean} [entries[].inactive] - Se a linha aparece esbatida (ex.: categoria excluída pelos filtros).
 * @param {string} [entries[].title] - Texto da tooltip.
 * @param {Object} [settings] - Opções:
 * @param {Function} [settings.onClick] - Chamada com a entrada quando se clica numa linha.
 * @param {string} [settings.labelWidth] - Largura da coluna das etiquetas (ex.: "7rem").
 * @param {string} [settings.valueWidth] - Largura da coluna dos valores.
 * @param {number} [settings.largest] - Valor que corresponde à calha cheia (por omissão, o maior da lista).
 * @returns {d3.Selection} O elemento da lista.
 */
export function drawBarList( container, entries, settings = {} ) {
    let largest = settings.largest ?? ( d3.max( entries, entry => Math.abs( entry.value ) ) || 1 );

    // As larguras das colunas são passadas ao CSS pelas variáveis --label-width e --value-width (barList.css)
    let list = container.append( "div" )
        .attr( "class", "bar_list" )
        .classed( "bar_list_clickable", Boolean( settings.onClick ) )
        .style( "--label-width", settings.labelWidth ?? null )
        .style( "--value-width", settings.valueWidth ?? null );

    let lines = list.selectAll( "div" )
        .data( entries )
        .join( "div" )
            .attr( "class", "bar_list_line" )
            .classed( "bar_list_inactive", entry => entry.inactive === true )
            .attr( "title", entry => entry.title ?? null );

    if ( settings.onClick ) {
        lines.on( "click", ( event, entry ) => settings.onClick( entry ) );
    }

    let labels = lines.append( "span" )
        .attr( "class", "bar_list_label" );
    labels.append( "span" )
        .text( entry => entry.label );
    labels.filter( entry => entry.sublabel )
        .append( "span" )
            .attr( "class", "bar_list_sub" )
            .text( entry => entry.sublabel );

    lines.append( "div" )
        .attr( "class", "bar_list_track" )
        .append( "div" )
            .attr( "class", "bar_list_bar" )
            .style( "width", entry => `${Math.abs( entry.value ) / largest * 100}%` )
            .style( "background", entry => entry.color );

    let values = lines.append( "span" )
        .attr( "class", "bar_list_value" );
    values.append( "span" )
        .text( entry => entry.text );
    values.filter( entry => entry.subtext )
        .append( "span" )
            .attr( "class", "bar_list_sub" )
            .text( entry => entry.subtext );

    return list;
}
