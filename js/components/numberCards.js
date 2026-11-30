/**
 * @file Componente: cartões de números (valor em destaque e descrição por baixo).
 *
 * Os cartões ficam lado a lado numa grelha que passa para a linha seguinte quando não há espaço
 * (css/components/numberCards.css).
 * Usado na Introdução, na página Dados e no painel de detalhes do Explorar.
 */

/**
 * Desenha um conjunto de cartões.
 *
 * @param {d3.Selection} container - Caixa onde os cartões são criados.
 * @param {Object[]} cards - Um objeto por cartão:
 * @param {string} cards[].value - Valor já formatado (ex.: "1,200,116").
 * @param {string} cards[].label - Descrição do valor.
 * @param {string} [cards[].note] - Texto secundário por baixo da descrição; "\n" separa linhas
 *     (ex.: "#3 of 33\n9.1% of all").
 * @param {string} [cards[].title] - Texto da tooltip do cartão.
 * @returns {d3.Selection} A caixa que contém os cartões.
 */
export function drawNumberCards( container, cards ) {
    let box = container.append( "div" )
        .attr( "class", "number_cards" );

    let items = box.selectAll( "div" )
        .data( cards )
        .join( "div" )
            .attr( "class", "number_card" )
            .attr( "title", card => card.title ?? null );

    items.append( "span" )
        .attr( "class", "number_card_value" )
        .text( card => card.value );

    items.append( "span" )
        .attr( "class", "number_card_label" )
        .text( card => card.label );

    items.filter( card => card.note )
        .append( "span" )
            .attr( "class", "number_card_note" )
            .text( card => card.note );

    return box;
}
