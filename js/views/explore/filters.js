/**
 * @file Vista: barra lateral dos filtros.
 *
 * Controlos, de cima para baixo: métrica do mapa, intervalo de anos, intervalo de idades (barra com duas pegas),
 * botões "Select all" / "Clear all" e um grupo de caixas de seleção por filtro (área, nível, género,
 * menos oportunidades). Os controlos apenas chamam ações (state/actions.js); as vistas redesenham-se
 * ao receber o evento "change".
 *
 * Nas caixas de seleção, selecionado significa sempre incluído (inicialmente está tudo selecionado).
 * Atalhos: "Select all" / "Clear all" atuam sobre todos os filtros de caixas; "All" / "None", junto ao título
 * de cada grupo, atuam só nesse filtro. Os atalhos não alteram o país selecionado, os anos nem as idades.
 * Um filtro sem opções selecionadas exclui todos os estudantes: o grupo fica assinalado e o painel de detalhes
 * indica a causa.
 */

import { AGE_RANGE, FILTERS, METRICS, YEARS, ageLabel, emptyFilters } from "../../domain/options.js";
import {
    clearAllFilters,
    clearOptions,
    selectAllFilters,
    selectAllOptions,
    setAges,
    setFilter,
    setMetric,
    setYears
} from "../../state/actions.js";
import { state } from "../../state/store.js";

// Referências guardadas em drawFilters e usadas em updateFilters
let filtersContainer;
let selectAllButton;
let clearAllButton;
let yearFrom;
let yearTo;
let ageRange;

/**
 * Desenha a barra de filtros.
 *
 * @param {d3.Selection} container - Contentor da barra (ex.: `d3.select( "#filters" )`).
 */
export function drawFilters( container ) {
    filtersContainer = container;

    drawMetric( container );
    drawYears( container );
    drawAges( container );
    drawBulkButtons( container );
    FILTERS.forEach( filter => drawCheckboxGroup( container, filter ) );

    updateFilters( state );
}

/**
 * Cria um grupo de controlos com título (`fieldset` + `legend`).
 *
 * @param {d3.Selection} container - Contentor.
 * @param {string} title - Título do grupo.
 * @returns {d3.Selection} O `fieldset` criado.
 */
function drawGroup( container, title ) {
    let group = container.append( "fieldset" )
        .attr( "class", "filters_group" );

    group.append( "legend" )
        .text( title );

    return group;
}

/**
 * Desenha a escolha da métrica do mapa (botões de opção).
 *
 * @param {d3.Selection} container - Contentor.
 */
function drawMetric( container ) {
    let group = drawGroup( container, "Map shows" );

    let labels = group.selectAll( "label" )
        .data( METRICS )
        .join( "label" )
            .attr( "class", "filters_option" );

    labels.append( "input" )
        .attr( "type", "radio" )
        .attr( "name", "metric" )
        .on( "change", ( event, d ) => {
            setMetric( d.value );
        } );

    labels.append( "span" )
        .text( d => d.label );
}

/**
 * Desenha a escolha do intervalo de anos (duas listas, "From" e "To").
 *
 * @param {d3.Selection} container - Contentor.
 */
function drawYears( container ) {
    let group = drawGroup( container, "Years" );

    let row = group.append( "div" )
        .attr( "class", "filters_years" );

    yearFrom = drawYearSelect( row, "From" );
    yearTo = drawYearSelect( row, "To" );
}

/**
 * Cria uma lista de anos com etiqueta.
 *
 * @param {d3.Selection} parent - Contentor.
 * @param {string} label - Etiqueta da lista.
 * @returns {d3.Selection} O elemento `select`.
 */
function drawYearSelect( parent, label ) {
    let wrapper = parent.append( "label" )
        .attr( "class", "filters_year" );

    wrapper.append( "span" )
        .text( label );

    let select = wrapper.append( "select" )
        .on( "change", onYearsChange );

    select.selectAll( "option" )
        .data( YEARS )
        .join( "option" )
            .attr( "value", d => d )
            .text( d => d );

    return select;
}

/**
 * Aplica o intervalo de anos escolhido (a ação ordena os limites, ex.: 2023–2020 passa a 2020–2023).
 */
function onYearsChange() {
    let from = Number( yearFrom.property( "value" ) );
    let to = Number( yearTo.property( "value" ) );
    setYears( from, to );
}

/**
 * Desenha a escolha do intervalo de idades (18 a 60+): uma barra com duas pegas e o intervalo em texto.
 *
 * O HTML não tem um controlo de intervalo com duas pegas, por isso são sobrepostos dois `input type="range"`
 * com fundo transparente, em que só as pegas recebem o rato (filters.css); por baixo, uma calha com o troço
 * entre as pegas preenchido.
 * - Durante o arrasto ("input"), atualizam-se apenas o texto e o troço preenchido, e as pegas não se cruzam.
 * - Ao largar ("change"), o intervalo é aplicado ao estado, para as vistas se redesenharem uma só vez.
 *
 * @param {d3.Selection} container - Contentor.
 */
function drawAges( container ) {
    let group = drawGroup( container, "Age" );

    let slider = group.append( "div" )
        .attr( "class", "filters_range" );

    let track = slider.append( "div" )
        .attr( "class", "filters_range_track" );

    let fill = track.append( "div" )
        .attr( "class", "filters_range_fill" );

    let from = drawAgeInput( slider, "Youngest age" );
    let to = drawAgeInput( slider, "Oldest age" );

    let text = group.append( "p" )
        .attr( "class", "filters_range_text" );

    ageRange = { from, to, fill, text };

    from.on( "input", () => {
        from.property( "value", Math.min( Number( from.property( "value" ) ), Number( to.property( "value" ) ) ) );
        showAges();
    } );
    to.on( "input", () => {
        to.property( "value", Math.max( Number( to.property( "value" ) ), Number( from.property( "value" ) ) ) );
        showAges();
    } );

    let commit = () => {
        setAges( Number( from.property( "value" ) ), Number( to.property( "value" ) ) );
    };
    from.on( "change", commit );
    to.on( "change", commit );
}

/**
 * Cria uma das pegas da barra de idades (`input type="range"` de 18 a 60, passo 1).
 *
 * @param {d3.Selection} slider - Contentor da barra.
 * @param {string} label - Nome acessível ("Youngest age" ou "Oldest age").
 * @returns {d3.Selection} O `input` criado.
 */
function drawAgeInput( slider, label ) {
    return slider.append( "input" )
        .attr( "type", "range" )
        .attr( "min", AGE_RANGE[0] )
        .attr( "max", AGE_RANGE[1] )
        .attr( "step", 1 )
        .attr( "aria-label", label );
}

/**
 * Atualiza o texto do intervalo (ex.: "20 – 25", "18 – 60+" ou "21") e o troço preenchido da calha,
 * a partir da posição das pegas.
 */
function showAges() {
    let from = Number( ageRange.from.property( "value" ) );
    let to = Number( ageRange.to.property( "value" ) );
    let percent = age => ( age - AGE_RANGE[0] ) / ( AGE_RANGE[1] - AGE_RANGE[0] ) * 100;

    ageRange.text
        .text( from === to ? ageLabel( from ) : `${ageLabel( from )} – ${ageLabel( to )}` );

    ageRange.fill
        .style( "left", `${percent( from )}%` )
        .style( "width", `${percent( to ) - percent( from )}%` );

    // Com as pegas sobrepostas, fica por cima a que ainda se pode mover: na metade direita da barra
    // é a pega inicial (só pode ir para a esquerda)
    let middle = ( AGE_RANGE[0] + AGE_RANGE[1] ) / 2;
    ageRange.from.classed( "filters_range_on_top", from === to && from > middle );
}

/**
 * Desenha os botões "Select all" e "Clear all", imediatamente acima dos grupos de caixas de seleção
 * (a posição indica que atuam apenas sobre esses grupos).
 *
 * @param {d3.Selection} container - Contentor.
 */
function drawBulkButtons( container ) {
    let row = container.append( "div" )
        .attr( "class", "filters_bulk" );

    selectAllButton = row.append( "button" )
        .attr( "class", "button" )
        .attr( "type", "button" )
        .text( "Select all" )
        .on( "click", () => {
            selectAllFilters();
        } );

    clearAllButton = row.append( "button" )
        .attr( "class", "button" )
        .attr( "type", "button" )
        .text( "Clear all" )
        .on( "click", () => {
            clearAllFilters();
        } );
}

/**
 * Desenha o grupo de caixas de seleção de um filtro, com a contagem de opções selecionadas
 * e os atalhos "All" e "None" junto ao título. Cada alteração aplica a lista de opções selecionadas.
 *
 * @param {d3.Selection} container - Contentor.
 * @param {{ key: string, title: string, options: Object[], note: string }} filter - Filtro de domain/options.js.
 */
function drawCheckboxGroup( container, filter ) {
    let group = drawGroup( container, filter.title )
        .attr( "data-filter", filter.key );

    let legend = group.select( "legend" )
        .attr( "class", "filters_legend" );

    legend.append( "span" )
        .attr( "class", "filters_count" );

    let links = legend.append( "span" )
        .attr( "class", "filters_links" );

    links.append( "button" )
        .attr( "class", "filters_link filters_all" )
        .attr( "type", "button" )
        .attr( "title", `Tick every ${filter.title.toLowerCase()} option` )
        .text( "All" )
        .on( "click", () => {
            selectAllOptions( filter.key );
        } );

    links.append( "button" )
        .attr( "class", "filters_link filters_none" )
        .attr( "type", "button" )
        .attr( "title", `Untick every ${filter.title.toLowerCase()} option` )
        .text( "None" )
        .on( "click", () => {
            clearOptions( filter.key );
        } );

    if ( filter.note ) {
        group.append( "p" )
            .attr( "class", "filters_note" )
            .text( filter.note );
    }

    // Cada opção leva a key do filtro, usada por updateFilters
    let labels = group.selectAll( "label" )
        .data( filter.options.map( option => ( { ...option, key: filter.key } ) ) )
        .join( "label" )
            .attr( "class", "filters_option" );

    labels.append( "input" )
        .attr( "type", "checkbox" )
        .on( "change", () => {
            let checked = labels.select( "input" )
                .filter( ( d, i, nodes ) => nodes[i].checked )
                .data();
            setFilter( filter.key, checked.map( option => option.value ) );
        } );

    labels.append( "span" )
        .text( d => d.label );
}

/**
 * Sincroniza os controlos com o estado (que também pode mudar por outras vistas, ex.: clique numa barra do perfil):
 * valores dos controlos, contagem de cada filtro e estado ativo/inativo dos atalhos.
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 */
export function updateFilters( currentState ) {
    filtersContainer.selectAll( "input[type=radio]" )
        .property( "checked", d => d.value === currentState.metric );

    filtersContainer.selectAll( "input[type=checkbox]" )
        .property( "checked", d => currentState[d.key].includes( d.value ) );

    yearFrom.property( "value", currentState.years[0] );
    yearTo.property( "value", currentState.years[1] );

    ageRange.from.property( "value", currentState.ages[0] );
    ageRange.to.property( "value", currentState.ages[1] );
    showAges();

    // Por filtro: contagem; "All" inativo com tudo selecionado; "None" inativo sem nada selecionado
    let empty = emptyFilters( currentState );
    FILTERS.forEach( filter => {
        let ticked = currentState[filter.key].length;
        let total = filter.options.length;
        let group = filtersContainer.select( `[data-filter="${filter.key}"]` )
            .classed( "filters_group_empty", ticked === 0 );

        group.select( ".filters_count" )
            .text( countText( ticked, total ) );

        group.select( ".filters_all" )
            .property( "disabled", ticked === total );

        group.select( ".filters_none" )
            .property( "disabled", ticked === 0 );
    } );

    // "Select all" inativo com todos os filtros completos; "Clear all" inativo com todos os filtros vazios
    let allTicked = FILTERS.every( filter => currentState[filter.key].length === filter.options.length );
    selectAllButton.property( "disabled", allTicked );
    clearAllButton.property( "disabled", empty.length === FILTERS.length );
}

/**
 * Devolve a contagem mostrada junto ao título de um filtro.
 *
 * @param {number} ticked - Opções selecionadas.
 * @param {number} total - Total de opções.
 * @returns {string} "" com todas selecionadas, "none selected" sem nenhuma, ou "2 of 10".
 */
function countText( ticked, total ) {
    if ( ticked === total ) {
        return "";
    }
    if ( ticked === 0 ) {
        return "none selected";
    }
    return `${ticked} of ${total}`;
}
