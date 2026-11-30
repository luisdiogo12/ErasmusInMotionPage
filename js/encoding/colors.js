/**
 * @file Codificação de cor partilhada por todos os gráficos.
 *
 * Convenção do site: vermelho representa estudantes enviados (saída) e azul representa estudantes recebidos (entrada).
 * Define as cores fixas (`COLORS`) e as escalas de cor dos valores (`colorScaleFor`), usadas pelo mapa e pela matriz de fluxos.
 */

/**
 * Cria a escala de cor de uma métrica.
 *
 * - `sent`: sequencial, de quase branco (0) a vermelho-escuro (máximo);
 * - `received`: sequencial, de quase branco (0) a azul-escuro (máximo);
 * - `balance`: divergente e simétrica em torno de 0, de vermelho (envia mais) a azul (recebe mais).
 *
 * As escalas usam raiz quadrada, porque os valores variam em várias ordens de grandeza
 * (a França envia cerca de 70 vezes mais estudantes do que a Eslovénia).
 * O domínio vai até ao maior valor presente (em valor absoluto, no saldo).
 *
 * @param {"sent"|"received"|"balance"} metric - Métrica a representar.
 * @param {Iterable<number>} numbers - Valores que vão ser coloridos (lista ou `Map.values()`).
 * @returns {Function} Escala d3 que converte um valor numa cor.
 */
export function colorScaleFor( metric, numbers ) {
    if ( metric === "balance" ) {
        let largest = d3.max( numbers, v => Math.abs( v ) ) || 1;
        return d3.scaleDivergingSqrt( d3.interpolateRdBu )
            .domain( [ -largest, 0, largest ] );
    }
    let colors = metric === "sent" ? d3.interpolateReds : d3.interpolateBlues;
    return d3.scaleSequentialSqrt( colors )
        .domain( [ 0, d3.max( numbers ) || 1 ] );
}

/**
 * Cores fixas.
 *
 * @property {string} sent - Estudantes enviados (vermelho da mesma família da escala do mapa).
 * @property {string} received - Estudantes recebidos (azul da mesma família da escala do mapa).
 * @property {string} all - Todos os estudantes, sem direção (cinzento-escuro).
 * @property {string} inactive - Categorias excluídas pelos filtros (cinzento-claro).
 */
export const COLORS = {
    sent: d3.interpolateReds( 0.75 ),
    received: d3.interpolateBlues( 0.75 ),
    all: "#4b5563",
    inactive: "#d1d5db"
};
