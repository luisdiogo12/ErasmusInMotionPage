/**
 * @file Vista: perfil dos estudantes (idade, género, área de estudo, nível de ensino, menos oportunidades).
 *
 * - Pirâmide etária: uma linha por idade (18 a 60+, as mais novas em baixo), mulheres à esquerda e homens
 *   à direita. O segmento escuro de cada barra é o surplus (estudantes a mais do que o outro género na mesma idade).
 *   Mostra sempre todas as idades; as que estão fora do filtro de idades ficam a cinzento.
 * - Barras: uma por área de estudo, por nível de ensino e por opção de "menos oportunidades".
 *
 * Os estudantes contados seguem a métrica do mapa:
 * - `sent`: estudantes que saem do local selecionado (vermelho);
 * - `received`: estudantes que chegam ao local selecionado (azul);
 * - `balance`: recebidos − enviados por categoria (azul se positivo, vermelho se negativo). Sem local selecionado
 *   o saldo é sempre 0, por isso são mostrados todos os estudantes (cinzento; modo "all").
 *
 * Clicar numa barra seleciona apenas essa categoria no filtro; clicar de novo repõe todas.
 * Para isso, cada grupo de barras ignora o seu próprio filtro e mostra as categorias excluídas esbatidas.
 */

import { drawBarList } from "../../components/barList.js";
import { drawPyramid } from "../../components/pyramid.js";
import { AGES, FILTERS, ageLabel } from "../../domain/options.js";
import { COLORS } from "../../encoding/colors.js";
import { formatNumber, formatSigned } from "../../encoding/format.js";
import { balanceOf, totalsBy } from "../../query/aggregate.js";
import { applyFilters, rowsOfPlace, selectedPlace } from "../../query/filtering.js";
import { toggleOnlyOption } from "../../state/actions.js";
import { state } from "../../state/store.js";

/** Grupos de barras, por ordem (chaves de `FILTERS`, em domain/options.js). */
const BAR_GROUPS = [ "field", "educationLevel", "fewerOpportunities" ];

/**
 * Altura de cada linha da pirâmide, em píxeis (43 linhas, cerca de 430 píxeis no total;
 * a altura mínima da secção do perfil em explore.css tem isto em conta).
 */
const PYRAMID_ROW_HEIGHT = 9;

/** Lados da pirâmide (esquerdo, direito). */
const GENDERS = [
    { value: "F", label: "Female" },
    { value: "M", label: "Male" }
];

// Referências guardadas em drawProfile e usadas em updateProfile
let audienceText;
let pyramidBox;
let barsBox;
let profileRows;
let placeNames;

/**
 * Prepara o perfil e desenha-o pela primeira vez.
 *
 * @param {d3.Selection} container - Contentor do perfil (ex.: `d3.select( "#profile" )`),
 *     que já contém `#pyramid` e `#profile_bars`.
 * @param {Object[]} rows - Linhas de mobilidade.
 * @param {Map<string, string>} names - Nome de cada país e região (ex.: "PT" → "Portugal").
 */
export function drawProfile( container, rows, names ) {
    profileRows = rows;
    placeNames = names;

    // Frase que identifica os estudantes representados
    audienceText = container.insert( "p", ":first-child" )
        .attr( "class", "profile_audience" );

    pyramidBox = container.select( "#pyramid" );
    barsBox = container.select( "#profile_bars" );

    updateProfile( state );
}

/**
 * Determina o modo do perfil (valores e cores a usar).
 *
 * @param {Object} currentState - Estado partilhado.
 * @returns {"sent"|"received"|"balance"|"all"} A métrica, ou "all" (saldo sem local selecionado: todos os estudantes).
 */
function profileMode( currentState ) {
    if ( currentState.metric === "balance" && selectedPlace( currentState ) === null ) {
        return "all";
    }
    return currentState.metric;
}

/**
 * Descreve os estudantes representados.
 *
 * @param {Object} currentState - Estado partilhado.
 * @param {string} mode - Modo do perfil (ver `profileMode`).
 * @returns {string} A descrição.
 */
function describeAudience( currentState, mode ) {
    let place = selectedPlace( currentState );
    let name = placeNames.get( place ) ?? place;
    if ( mode === "all" ) {
        return "All students · select a country to see its balance by category";
    }
    if ( mode === "balance" ) {
        return `Balance of ${name} (received − sent) by category`;
    }
    if ( place === null ) {
        return mode === "sent" ? "Students sent (all countries)" : "Students received (all countries)";
    }
    return mode === "sent" ? `Students sent by ${name}` : `Students received by ${name}`;
}

/**
 * Calcula o valor de cada categoria segundo o modo.
 *
 * @param {Object[]} rows - Linhas já filtradas.
 * @param {Object} currentState - Estado partilhado.
 * @param {string} mode - Modo do perfil.
 * @param {Function} keyOf - Categoria de uma linha (ex.: `d => d.field`).
 * @returns {Map<*, number>} Categoria → valor.
 */
function valuesBy( rows, currentState, mode, keyOf ) {
    let { sent, received } = rowsOfPlace( rows, selectedPlace( currentState ) );
    let sentBy = totalsBy( sent, keyOf );
    if ( mode === "sent" || mode === "all" ) {
        return sentBy;
    }

    let receivedBy = totalsBy( received, keyOf );
    if ( mode === "received" ) {
        return receivedBy;
    }
    return balanceOf( sentBy, receivedBy );
}

/**
 * Devolve a cor de uma barra: a cor do modo ou, no saldo, vermelho para valores negativos e azul para positivos.
 *
 * @param {string} mode - Modo do perfil.
 * @param {number} value - Valor da barra.
 * @returns {string} A cor.
 */
function colorFor( mode, value ) {
    if ( mode === "balance" ) {
        return value < 0 ? COLORS.sent : COLORS.received;
    }
    return COLORS[mode];
}

/**
 * Formata o valor de uma barra (com sinal no saldo).
 *
 * @param {string} mode - Modo do perfil.
 * @param {number} value - Valor.
 * @returns {string} O valor formatado.
 */
function formatFor( mode, value ) {
    return mode === "balance" ? formatSigned( value ) : formatNumber( value );
}

/**
 * Redesenha o perfil a partir do estado.
 *
 * @param {Object} currentState - Estado partilhado (state/store.js).
 */
export function updateProfile( currentState ) {
    let mode = profileMode( currentState );
    audienceText.text( describeAudience( currentState, mode ) );
    drawAgePyramid( currentState, mode );
    drawBars( currentState, mode );
}

/**
 * Desenha a pirâmide etária (components/pyramid.js), uma linha por idade, com as idades mais novas em baixo
 * (`AGES` é invertido, porque a pirâmide desenha de cima para baixo). No saldo, o comprimento é o valor absoluto
 * e o sinal é dado pela cor. Ignora o filtro de idades: as idades fora do intervalo ficam a cinzento e sem surplus.
 * Os estudantes sem género indicado são apresentados numa nota por baixo.
 *
 * @param {Object} currentState - Estado partilhado.
 * @param {string} mode - Modo do perfil.
 */
function drawAgePyramid( currentState, mode ) {
    let rows = applyFilters( profileRows, currentState, "ages" );
    let values = valuesBy( rows, currentState, mode, d => `${d.age}|${d.gender}` );
    let ages = [ ...AGES ].reverse();
    let [ youngest, oldest ] = currentState.ages;
    let inRange = age => age >= youngest && age <= oldest;

    // Um lado de uma linha: valor, cor (cinzenta fora do intervalo de idades) e tooltip
    let sideOf = ( age, gender ) => {
        let value = values.get( `${age}|${gender.value}` ) ?? 0;
        return {
            value,
            color: inRange( age ) ? colorFor( mode, value ) : COLORS.inactive,
            title: `${gender.label}, ${ageLabel( age )}: ${formatFor( mode, value )}`
        };
    };

    // Uma linha por idade
    let pyramidRows = ages.map( age => {
        let row = {
            age,
            label: ageLabel( age ),
            left: sideOf( age, GENDERS[0] ),
            right: sideOf( age, GENDERS[1] )
        };
        return mode === "balance" || !inRange( age ) ? row : withSurplus( row );
    } );

    pyramidBox.html( "" );

    pyramidBox.append( "h3" )
        .attr( "class", "chart_title" )
        .text( "Age and gender" );

    // Só as idades múltiplas de 5 têm etiqueta (20, 25, …, 60+)
    drawPyramid( pyramidBox, pyramidRows, {
        leftTitle: GENDERS[0].label,
        rightTitle: GENDERS[1].label,
        showLabel: row => row.age % 5 === 0,
        format: d3.format( "~s" ),
        rowHeight: PYRAMID_ROW_HEIGHT
    } );

    // Legenda do surplus (exceto no saldo, que não tem surplus)
    if ( mode !== "balance" ) {
        let legend = pyramidBox.append( "p" )
            .attr( "class", "profile_legend" );

        legend.append( "span" )
            .attr( "class", "profile_swatch" )
            .style( "background", surplusColorOf( colorFor( mode, 0 ) ) );

        legend.append( "span" )
            .text( "Surplus" );
    }

    // Estudantes sem género indicado, apenas nas idades dentro do intervalo do filtro
    let unknown = d3.sum( ages.filter( inRange ), age => values.get( `${age}|null` ) ?? 0 );
    pyramidBox.append( "p" )
        .attr( "class", "profile_note" )
        .text( `Gender not specified (not shown): ${formatFor( mode, unknown )}` );
}

/**
 * Devolve a cor do surplus: a cor da barra escurecida (usada na pirâmide e na legenda).
 *
 * @param {string} color - Cor da barra.
 * @returns {string} Cor em hexadecimal.
 */
function surplusColorOf( color ) {
    return d3.color( color ).darker( 1 ).formatHex();
}

/**
 * Acrescenta o surplus a uma linha da pirâmide: o lado com mais estudantes recebe um segmento escuro
 * igual à diferença para o outro lado, indicado também na tooltip.
 * Não é usado no saldo, em que os valores já são diferenças e podem ter sinais opostos.
 *
 * @param {{ age: number, label: string, left: Object, right: Object }} row - Linha da pirâmide.
 * @returns {Object} Nova linha com o surplus.
 */
function withSurplus( row ) {
    let difference = row.left.value - row.right.value;
    let addSurplus = ( side, surplus, other ) => {
        if ( surplus <= 0 ) {
            return side;
        }
        return {
            ...side,
            surplus: surplus,
            surplusColor: surplusColorOf( side.color ),
            title: `${side.title}\nSurplus over ${other}: ${formatNumber( surplus )}`
        };
    };

    return {
        age: row.age,
        label: row.label,
        left: addSurplus( row.left, difference, GENDERS[1].label.toLowerCase() ),
        right: addSurplus( row.right, -difference, GENDERS[0].label.toLowerCase() )
    };
}

/**
 * Desenha as barras da área de estudo, do nível de ensino e de "menos oportunidades" (components/barList.js).
 * Cada grupo ignora o seu próprio filtro e mostra as categorias excluídas a cinzento.
 * Clicar numa barra aplica `toggleOnlyOption` a essa categoria.
 *
 * @param {Object} currentState - Estado partilhado.
 * @param {string} mode - Modo do perfil.
 */
function drawBars( currentState, mode ) {
    barsBox.html( "" );

    BAR_GROUPS.forEach( key => {
        let filter = FILTERS.find( f => f.key === key );
        let rows = applyFilters( profileRows, currentState, key );
        let values = valuesBy( rows, currentState, mode, d => d[key] );

        let bars = filter.options.map( option => {
            let value = values.get( option.value ) ?? 0;
            let active = currentState[key].includes( option.value );
            return {
                option,
                label: option.short ?? option.label,
                value,
                text: formatFor( mode, value ),
                color: active ? colorFor( mode, value ) : COLORS.inactive,
                inactive: !active,
                title: `${option.label}: ${formatFor( mode, value )}\nClick to show only this (click again to show all)`
            };
        } );

        let group = barsBox.append( "section" )
            .attr( "class", "profile_group" );

        group.append( "h3" )
            .attr( "class", "chart_title" )
            .text( filter.title );

        drawBarList( group, bars, {
            labelWidth: "7.5rem",
            valueWidth: "3.5rem",
            onClick: bar => toggleOnlyOption( key, bar.option.value )
        } );
    } );
}
