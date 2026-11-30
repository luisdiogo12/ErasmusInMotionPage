/**
 * @file Vista: cartões da página Conclusões (pergunta → resposta).
 */

/**
 * Desenha os grupos de perguntas (Where, When, Who), cada um com o título e os seus cartões.
 * Cada cartão mostra a pergunta, a resposta curta, a explicação e a ligação "Explore this →"
 * (endereço já calculado em pages/conclusions.js).
 *
 * @param {d3.Selection} container - Contentor dos grupos (ex.: `d3.select( "#conclusions_groups" )`).
 * @param {{ title: string, cards: { question: string, answer: string, detail: string, href: string }[] }[]} groups
 *     Grupos e respetivos cartões.
 */
export function drawConclusionCards( container, groups ) {
    let sections = container.selectAll( "section" )
        .data( groups )
        .join( "section" )
            .attr( "class", "conclusions_group" );

    sections.append( "h2" )
        .text( group => group.title );

    let cards = sections.append( "div" )
        .attr( "class", "conclusions_cards" )
        .selectAll( "article" )
        .data( group => group.cards )
        .join( "article" )
            .attr( "class", "conclusions_card" );

    cards.append( "h3" )
        .text( card => card.question );

    cards.append( "p" )
        .attr( "class", "conclusions_answer" )
        .text( card => card.answer );

    cards.append( "p" )
        .attr( "class", "conclusions_detail" )
        .text( card => card.detail );

    cards.append( "a" )
        .attr( "class", "conclusions_link" )
        .attr( "href", card => card.href )
        .text( "Explore this →" );
}
