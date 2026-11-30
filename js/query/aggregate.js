/**
 * @file Agregações sobre as linhas de mobilidade: somas, agrupamentos, rankings e saldos.
 *
 * As funções recebem linhas já filtradas (query/filtering.js) e devolvem valores; não desenham nada.
 * Como cada linha pode representar vários estudantes, as agregações somam o campo `participants`.
 */

/**
 * Soma os participantes de um conjunto de linhas.
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @returns {number} Número total de estudantes.
 */
export function sumParticipants( rows ) {
    return d3.sum( rows, d => d.participants );
}

/**
 * Soma os participantes por grupo.
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Function} keyOf - Devolve o grupo de uma linha (ex.: `d => d.year`).
 * @returns {Map<*, number>} Grupo → total.
 */
export function totalsBy( rows, keyOf ) {
    return d3.rollup( rows, sumParticipants, keyOf );
}

/**
 * Devolve os n grupos com mais participantes, por ordem decrescente.
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Function} keyOf - Devolve o grupo de uma linha.
 * @param {number} n - Número de grupos a devolver.
 * @returns {Array<[*, number]>} Pares `[ grupo, total ]`.
 */
export function topBy( rows, keyOf, n ) {
    return d3.rollups( rows, sumParticipants, keyOf )
        .sort( ( a, b ) => b[1] - a[1] )
        .slice( 0, n );
}

/**
 * Calcula o saldo (recebidos − enviados) de cada grupo presente em pelo menos um dos lados.
 *
 * @param {Map<*, number>} sent - Enviados por grupo (ex.: de `totalsBy`).
 * @param {Map<*, number>} received - Recebidos por grupo.
 * @returns {Map<*, number>} Grupo → saldo.
 */
export function balanceOf( sent, received ) {
    let balance = new Map();
    for ( let key of new Set( [ ...sent.keys(), ...received.keys() ] ) ) {
        balance.set( key, ( received.get( key ) ?? 0 ) - ( sent.get( key ) ?? 0 ) );
    }
    return balance;
}

/**
 * Converte valores na sua proporção do total (0 a 1). Se o total for 0, todas as proporções são 0.
 *
 * @param {number[]} values - Valores (ex.: estudantes por mês, de `valuesAt`).
 * @returns {number[]} Proporções, pela mesma ordem.
 */
export function sharesOf( values ) {
    let total = d3.sum( values );
    return values.map( value => total === 0 ? 0 : value / total );
}

/**
 * Devolve os totais pela ordem de uma lista de grupos, com 0 nos grupos sem linhas.
 * Usado pelos gráficos de linhas, que precisam de um valor por ponto do eixo.
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Function} keyOf - Devolve o grupo de uma linha.
 * @param {Array} keys - Grupos, por ordem (ex.: `[ 2019, 2020, … ]`).
 * @returns {number[]} Um total por grupo.
 */
export function valuesAt( rows, keyOf, keys ) {
    let totals = totalsBy( rows, keyOf );
    return keys.map( key => totals.get( key ) ?? 0 );
}

/**
 * Calcula o valor de uma métrica por local (país ou região).
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {"sent"|"received"|"balance"} metric - Métrica.
 * @param {Function} placeOf - Converte um código NUTS3 no código do local
 *     (ex.: `code => code.slice( 0, 2 )` para o país, `code => code` para a região).
 * @returns {Map<string, number>} Local → valor, ex.: "PT" → 38630.
 */
export function valuesByPlace( rows, metric, placeOf ) {
    let sent = totalsBy( rows, d => placeOf( d.orig ) );
    let received = totalsBy( rows, d => placeOf( d.dest ) );

    if ( metric === "sent" ) {
        return sent;
    }
    if ( metric === "received" ) {
        return received;
    }
    return balanceOf( sent, received );
}

/**
 * Conta os estudantes entre cada par de países (origem → destino).
 *
 * @param {Object[]} rows - Linhas de mobilidade.
 * @returns {Map<string, Map<string, number>>} `countPairs( rows ).get( "FR" ).get( "ES" )` = estudantes de França para Espanha.
 */
export function countPairs( rows ) {
    return d3.rollup( rows, sumParticipants, d => d.orig.slice( 0, 2 ), d => d.dest.slice( 0, 2 ) );
}

/**
 * Constrói uma tabela de trocas: para cada chave, os estudantes enviados, recebidos, o saldo e a proporção.
 *
 * Serve dois tipos de tabela, consoante as funções de chave:
 * - locais, cada um com os seus totais (ex.: países da Europa): `sentKeyOf` = local de origem,
 *   `receivedKeyOf` = local de destino;
 * - parceiros de um local (ex.: países com que Portugal trocou estudantes): os enviados contam para o destino
 *   (`sentKeyOf` = local de destino) e os recebidos para a origem (`receivedKeyOf` = local de origem).
 *
 * @param {Object[]} sentRows - Linhas dos estudantes enviados (ex.: de `rowsOfPlace`, em filtering.js).
 * @param {Function} sentKeyOf - Chave de uma linha enviada (ex.: `d => d.orig.slice( 0, 2 )`).
 * @param {Object[]} receivedRows - Linhas dos estudantes recebidos.
 * @param {Function} receivedKeyOf - Chave de uma linha recebida.
 * @returns {{ key: string, sent: number, received: number, balance: number, share: number }[]}
 *     Uma entrada por chave, sem ordem definida; `balance` = recebidos − enviados;
 *     `share` = (enviados + recebidos) da chave / (enviados + recebidos) de todas as chaves, de 0 a 1.
 */
export function exchangeTable( sentRows, sentKeyOf, receivedRows, receivedKeyOf ) {
    let sent = totalsBy( sentRows, sentKeyOf );
    let received = totalsBy( receivedRows, receivedKeyOf );
    let total = d3.sum( sent.values() ) + d3.sum( received.values() );

    return [ ...new Set( [ ...sent.keys(), ...received.keys() ] ) ].map( key => {
        let sentValue = sent.get( key ) ?? 0;
        let receivedValue = received.get( key ) ?? 0;
        return {
            key,
            sent: sentValue,
            received: receivedValue,
            balance: receivedValue - sentValue,
            share: total === 0 ? 0 : ( sentValue + receivedValue ) / total
        };
    } );
}

/**
 * Devolve a posição de uma chave numa tabela de `exchangeTable`, por ordem decrescente de uma coluna
 * (1 = maior valor; empates partilham a posição).
 *
 * @param {Object[]} table - Tabela de `exchangeTable`.
 * @param {string} key - Chave (ex.: "PT").
 * @param {"sent"|"received"|"balance"} field - Coluna.
 * @returns {number|null} A posição, ou `null` se a chave não estiver na tabela.
 */
export function rankOf( table, key, field ) {
    let entry = table.find( d => d.key === key );
    if ( entry === undefined ) {
        return null;
    }
    return table.filter( d => d[field] > entry[field] ).length + 1;
}
