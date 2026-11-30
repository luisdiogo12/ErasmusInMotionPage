/**
 * @file Estado partilhado da página Explorar.
 *
 * Guarda as escolhas do utilizador (país, região, métrica, filtros) e notifica as vistas quando mudam,
 * através de um `d3.dispatch`. As vistas leem `state` e redesenham-se ao receber o evento "change";
 * não comunicam diretamente entre si.
 * As alterações são feitas apenas através das ações de state/actions.js, que concentram as regras de cada mudança.
 */

import { DEBUG } from "../config/mode.js";
import { initialFilters } from "../domain/options.js";

/**
 * O estado partilhado.
 *
 * @property {string|null} country - País selecionado (ex.: "PT"), ou `null`.
 * @property {string|null} focus - País cujo mapa de regiões está a ser mostrado, ou `null` (mapa da Europa).
 *     Quando definido, `country` é igual a `focus`.
 * @property {string|null} region - Região NUTS3 selecionada dentro de `focus` (ex.: "PT170"), ou `null`.
 * @property {"sent"|"received"|"balance"} metric - Métrica representada no mapa.
 * @property {boolean} flows - Se o mapa mostra os fluxos do país selecionado. Só tem efeito no mapa da Europa
 *     com um país selecionado; noutros casos o valor é mantido mas ignorado.
 * @property {number[]} years - Primeiro e último ano, ex.: `[ 2019, 2023 ]`.
 * @property {number[]} ages - Idade mínima e máxima, ex.: `[ 20, 25 ]` (60 = "60 ou mais").
 * @property {Array} field - Áreas de estudo selecionadas.
 * @property {Array} educationLevel - Níveis de ensino selecionados.
 * @property {Array} gender - Géneros selecionados.
 * @property {Array} fewerOpportunities - Opções de "menos oportunidades" selecionadas.
 */
export let state = {
    country: null,
    focus: null,
    region: null,
    metric: "sent",
    flows: false,
    ...initialFilters()
};

/**
 * Eventos do estado:
 * - "change": o estado mudou; as vistas subscrevem com `events.on( "change.nomeDaVista", callback )`;
 * - "highlight": pedido de destaque temporário de um local no mapa (ex.: rato sobre uma linha da tabela
 *   do painel de detalhes). Não altera o estado, para que as vistas não se redesenhem a cada movimento do rato.
 */
export let events = d3.dispatch( "change", "highlight" );

/**
 * Altera o estado e emite "change". Em modo debug escreve o estado na consola.
 *
 * @param {Object} changes - Campos a alterar (ex.: `{ country: "PT" }`); os restantes mantêm-se.
 */
export function setState( changes ) {
    Object.assign( state, changes );
    events.call( "change", null, state );

    if ( DEBUG ) {
        console.log( state );
    }
}

/**
 * Emite "highlight", sem alterar o estado.
 *
 * @param {string|null} code - Código do país ou região a destacar (ex.: "ES" ou "PT170"), ou `null` para nenhum.
 */
export function announceHighlight( code ) {
    events.call( "highlight", null, code );
}
