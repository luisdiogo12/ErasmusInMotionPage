/**
 * @file Medição do tamanho de um SVG na página.
 *
 * Os gráficos usam um `viewBox` igual ao tamanho real do SVG (1 unidade = 1 píxel),
 * para que o texto mantenha o mesmo tamanho independentemente do tamanho da caixa.
 */

/** Tamanho usado quando o SVG não pode ser medido (ex.: ainda não está visível). */
const FALLBACK_SIZE = { width: 600, height: 200 };

/**
 * Mede um SVG.
 *
 * @param {d3.Selection} svg - Seleção d3 do SVG.
 * @returns {{ width: number, height: number }} Largura e altura em píxeis.
 */
export function measure( svg ) {
    let box = svg.node().getBoundingClientRect();
    return {
        width: box.width || FALLBACK_SIZE.width,
        height: box.height || FALLBACK_SIZE.height
    };
}
