/**
 * @file Formatos numéricos comuns a todas as páginas.
 */

/** Número com separador de milhares, ex.: 187271 → "187,271". */
export let formatNumber = d3.format( "," );

/** Número com sinal e separador de milhares, ex.: 24242 → "+24,242", -18160 → "−18,160". */
export let formatSigned = d3.format( "+," );

/** Percentagem sem casas decimais, ex.: 0.468 → "47%". */
export let formatPercent = d3.format( ".0%" );
