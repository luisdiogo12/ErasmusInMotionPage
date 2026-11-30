/**
 * @file Séries de estudantes (nome e cor) para os gráficos de linhas.
 *
 * O componente lineChart.js é genérico; este módulo define as séries usadas em todo o site:
 * - sem local selecionado: uma série "Students" a cinzento (na Europa, enviados = recebidos);
 * - com um país ou região selecionado: "Sent" a vermelho e "Received" a azul.
 */

import { COLORS } from "./colors.js";

/**
 * Constrói as séries de estudantes de um local.
 *
 * @param {string|null} place - Código do país ou região selecionado, ou `null` para a Europa.
 * @param {number[]} sentValues - Estudantes enviados em cada ponto do eixo (ver `valuesAt` em query/aggregate.js).
 * @param {number[]} receivedValues - Estudantes recebidos em cada ponto do eixo.
 * @returns {{ name: string, color: string, values: number[] }[]} Séries no formato de lineChart.js.
 */
export function studentSeries( place, sentValues, receivedValues ) {
    if ( place === null ) {
        return [ { name: "Students", color: COLORS.all, values: sentValues } ];
    }
    return [
        { name: "Sent", color: COLORS.sent, values: sentValues },
        { name: "Received", color: COLORS.received, values: receivedValues }
    ];
}
